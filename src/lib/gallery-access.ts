import { cookies } from "next/headers";
import { getAdminSession } from "@/lib/server-auth";

const GALLERY_UNLOCK_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days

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

async function getHmacKey(): Promise<CryptoKey> {
  const explicitSecret = process.env.SESSION_SECRET?.trim();
  const secretBytes =
    explicitSecret && explicitSecret.length >= 16
      ? new TextEncoder().encode(explicitSecret)
      : new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(
              `photoflow-fallback:${process.env.ADMIN_PASSWORD ?? ""}`
            )
          )
        );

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

async function sha256Base64Url(input: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(input)
  );
  return toBase64Url(new Uint8Array(digest));
}

export function getGalleryUnlockCookieName(clientToken: string): string {
  const clean = clientToken.replace(/[^a-zA-Z0-9]/g, "").slice(0, 16);
  return `photoflow_gal_${clean}`;
}

export function constantTimeEqualText(a: string, b: string): boolean {
  const aBytes = new TextEncoder().encode(a);
  const bBytes = new TextEncoder().encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

export async function createGalleryUnlockToken(
  clientToken: string,
  galleryPassword: string
): Promise<string> {
  const pwHash = await sha256Base64Url(galleryPassword.trim());
  const exp = Math.floor(Date.now() / 1000) + GALLERY_UNLOCK_TTL_SECONDS;
  const payloadStr = `${pwHash}.${exp}`;
  const key = await getHmacKey();
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`gal:${clientToken}:${payloadStr}`)
  );
  return `${payloadStr}.${toBase64Url(new Uint8Array(sigBuf))}`;
}

export async function verifyGalleryUnlockToken(
  clientToken: string,
  galleryPassword: string | null | undefined,
  cookieValue: string | null | undefined
): Promise<boolean> {
  const expectedPassword = galleryPassword?.trim();
  if (!expectedPassword) return true;
  if (!cookieValue) return false;

  const parts = cookieValue.split(".");
  if (parts.length !== 3) return false;
  const [pwHash, expStr, sigB64] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expectedPwHash = await sha256Base64Url(expectedPassword);
  if (!constantTimeEqualText(pwHash, expectedPwHash)) {
    return false;
  }

  const sigBytes = fromBase64Url(sigB64);
  if (!sigBytes) return false;
  const sigBuffer = new ArrayBuffer(sigBytes.byteLength);
  new Uint8Array(sigBuffer).set(sigBytes);

  const key = await getHmacKey();
  return crypto.subtle.verify(
    "HMAC",
    key,
    sigBuffer,
    new TextEncoder().encode(`gal:${clientToken}:${pwHash}.${expStr}`)
  );
}

export async function hasGalleryAccess(
  clientToken: string,
  galleryPassword: string | null | undefined,
  studioId?: string
): Promise<boolean> {
  if (!galleryPassword?.trim()) return true;

  const cookieStore = await cookies();
  const cookieVal = cookieStore.get(getGalleryUnlockCookieName(clientToken))?.value;
  if (await verifyGalleryUnlockToken(clientToken, galleryPassword, cookieVal)) {
    return true;
  }

  if (studioId) {
    const admin = await getAdminSession();
    if (admin && admin.studioId === studioId) {
      return true;
    }
  }

  return false;
}
