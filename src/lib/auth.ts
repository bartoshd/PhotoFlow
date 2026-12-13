export const SESSION_COOKIE_NAME = "photoflow_session";
export const ACTIVE_STUDIO_COOKIE_NAME = "photoflow_active_studio";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type SessionRole = "SUPER_ADMIN" | "STUDIO_OWNER";

export interface SessionPayload {
  userId: string;
  studioId: string;
  role: SessionRole;
  email: string;
  name: string;
  iat: number;
  exp: number;
}

interface LegacySessionPayload {
  role: "admin";
  iat: number;
  exp: number;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array | null {
  try {
    const padded =
      value.replace(/-/g, "+").replace(/_/g, "/") +
      "===".slice((value.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function getSigningSecretBytes(): Promise<Uint8Array> {
  const explicitSecret = process.env.SESSION_SECRET?.trim();
  if (explicitSecret && explicitSecret.length >= 16) {
    return new TextEncoder().encode(explicitSecret);
  }
  const adminPassword = process.env.ADMIN_PASSWORD ?? "";
  const raw = new TextEncoder().encode(`photoflow-fallback:${adminPassword}`);
  const digest = await crypto.subtle.digest("SHA-256", raw);
  return new Uint8Array(digest);
}

async function getHmacKey(): Promise<CryptoKey> {
  const secretBytes = await getSigningSecretBytes();
  const buffer = new ArrayBuffer(secretBytes.byteLength);
  new Uint8Array(buffer).set(secretBytes);
  return crypto.subtle.importKey(
    "raw",
    buffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function hashPassword(password: string): Promise<string> {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const iterations = 100_000;
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );
  return `pbkdf2$${iterations}$${toBase64Url(saltBytes)}$${toBase64Url(
    new Uint8Array(derived)
  )}`;
}

export async function verifyPasswordHash(
  password: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number.parseInt(parts[1], 10);
  if (!Number.isInteger(iterations) || iterations < 10_000) return false;

  const saltBytes = fromBase64Url(parts[2]);
  const expectedBytes = fromBase64Url(parts[3]);
  if (!saltBytes || !expectedBytes) return false;

  const saltBuffer = new ArrayBuffer(saltBytes.byteLength);
  new Uint8Array(saltBuffer).set(saltBytes);

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derived = new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: saltBuffer,
        iterations,
        hash: "SHA-256",
      },
      keyMaterial,
      expectedBytes.length * 8
    )
  );

  if (derived.length !== expectedBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < derived.length; i++) {
    diff |= derived[i] ^ expectedBytes[i];
  }
  return diff === 0;
}

export async function verifyAdminPassword(inputPassword: string): Promise<boolean> {
  const expectedPassword = process.env.ADMIN_PASSWORD;
  if (!expectedPassword) {
    return false;
  }

  const encoder = new TextEncoder();
  const [inputHash, expectedHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(inputPassword)),
    crypto.subtle.digest("SHA-256", encoder.encode(expectedPassword)),
  ]);

  const a = new Uint8Array(inputHash);
  const b = new Uint8Array(expectedHash);
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function createSessionToken(
  input?: Partial<Omit<SessionPayload, "iat" | "exp">>
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    userId: input?.userId || "env-superadmin",
    studioId: input?.studioId || "default",
    role: input?.role || "SUPER_ADMIN",
    email: input?.email || "superadmin@photoflow.local",
    name: input?.name || "SuperAdmin",
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
  const payloadB64 = toBase64Url(payloadBytes);

  const key = await getHmacKey();
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payloadB64)
  );
  const sigB64 = toBase64Url(new Uint8Array(signature));
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionTokenPayload(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  const sigBytes = fromBase64Url(sigB64);
  const payloadBytes = fromBase64Url(payloadB64);
  if (!sigBytes || !payloadBytes) return null;

  try {
    const key = await getHmacKey();
    const sigBuffer = new ArrayBuffer(sigBytes.byteLength);
    new Uint8Array(sigBuffer).set(sigBytes);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBuffer,
      new TextEncoder().encode(payloadB64)
    );
    if (!valid) return null;

    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as
      | SessionPayload
      | LegacySessionPayload;
    const now = Math.floor(Date.now() / 1000);
    if (typeof parsed.exp !== "number" || parsed.exp <= now) return null;

    if ((parsed as LegacySessionPayload).role === "admin") {
      return {
        userId: "env-superadmin",
        studioId: "default",
        role: "SUPER_ADMIN",
        email: "superadmin@photoflow.local",
        name: "SuperAdmin",
        iat: parsed.iat,
        exp: parsed.exp,
      };
    }

    const modern = parsed as SessionPayload;
    if (
      (modern.role !== "SUPER_ADMIN" && modern.role !== "STUDIO_OWNER") ||
      !modern.studioId ||
      !modern.userId
    ) {
      return null;
    }
    return modern;
  } catch {
    return null;
  }
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<boolean> {
  const payload = await verifySessionTokenPayload(token);
  return payload !== null;
}

export function getSessionCookieOptions() {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure: process.env.COOKIE_SECURE === "true",
  };
}

export async function getCalendarFeedToken(): Promise<string> {
  const explicit = process.env.CALENDAR_TOKEN?.trim();
  if (explicit && explicit.length >= 16) {
    return explicit;
  }
  const key = await getHmacKey();
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode("photoflow-ical-feed-v1")
  );
  return toBase64Url(new Uint8Array(sig)).slice(0, 32);
}

export async function verifyCalendarFeedToken(candidate: string): Promise<boolean> {
  const expected = await getCalendarFeedToken();
  if (candidate.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= candidate.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}
