export interface DedupCandidateClient {
  id: string;
  name: string;
  companyName?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  telegram?: string | null;
  instagram?: string | null;
  shootsCount?: number;
}

export interface DuplicateClientPair {
  primary: DedupCandidateClient;
  secondary: DedupCandidateClient;
  reasons: string[];
}

export function normalizePhoneDigits(value: string | null | undefined): string {
  if (!value) return "";
  const digits = value.replace(/[^\d]/g, "");
  return digits.length >= 7 ? digits.slice(-9) : "";
}

export function normalizeEmailKey(value: string | null | undefined): string {
  if (!value) return "";
  const clean = value.trim().toLowerCase();
  return clean.includes("@") ? clean : "";
}

export function normalizeSocialHandle(
  value: string | null | undefined
): string {
  if (!value) return "";
  const clean = value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?(instagram\.com|t\.me|telegram\.me)\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "");
  return clean.length >= 2 ? clean : "";
}

export function normalizeNameKey(value: string | null | undefined): string {
  if (!value) return "";
  const clean = value.trim().toLowerCase().replace(/\s+/g, " ");
  if (!clean || clean === "новий клієнт") return "";
  return clean.length >= 4 ? clean : "";
}

export function findPotentialClientDuplicates<T extends DedupCandidateClient>(
  clients: T[]
): Array<{ primary: T; secondary: T; reasons: string[] }> {
  const pairMap = new Map<
    string,
    { a: T; b: T; reasons: Set<string> }
  >();

  const registerBucket = (
    keyBuilder: (c: T) => string[],
    reasonLabel: string
  ) => {
    const buckets = new Map<string, T[]>();
    for (const c of clients) {
      for (const key of keyBuilder(c)) {
        if (!key) continue;
        const list = buckets.get(key);
        if (list) list.push(c);
        else buckets.set(key, [c]);
      }
    }
    for (const group of buckets.values()) {
      if (group.length < 2) continue;
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const left = group[i];
          const right = group[j];
          const pairKey =
            left.id < right.id
              ? `${left.id}::${right.id}`
              : `${right.id}::${left.id}`;
          const existing = pairMap.get(pairKey);
          if (existing) {
            existing.reasons.add(reasonLabel);
          } else {
            pairMap.set(pairKey, {
              a: left,
              b: right,
              reasons: new Set([reasonLabel]),
            });
          }
        }
      }
    }
  };

  registerBucket(
    (c) =>
      Array.from(
        new Set(
          [normalizePhoneDigits(c.phone), normalizePhoneDigits(c.whatsapp)].filter(
            Boolean
          )
        )
      ),
    "Однаковий телефон"
  );
  registerBucket((c) => [normalizeEmailKey(c.email)], "Однаковий email");
  registerBucket(
    (c) => [normalizeSocialHandle(c.instagram)],
    "Однаковий Instagram"
  );
  registerBucket(
    (c) => [normalizeSocialHandle(c.telegram)],
    "Однаковий Telegram"
  );
  registerBucket((c) => [normalizeNameKey(c.name)], "Однакове імʼя");

  const results: Array<{ primary: T; secondary: T; reasons: string[] }> = [];
  for (const { a, b, reasons } of pairMap.values()) {
    const aScore = (a.shootsCount ?? 0) * 10 + (a.phone ? 2 : 0) + (a.email ? 1 : 0);
    const bScore = (b.shootsCount ?? 0) * 10 + (b.phone ? 2 : 0) + (b.email ? 1 : 0);
    const primary = aScore >= bScore ? a : b;
    const secondary = primary === a ? b : a;
    results.push({
      primary,
      secondary,
      reasons: Array.from(reasons),
    });
  }

  return results;
}
