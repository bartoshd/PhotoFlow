import type { Currency } from "@prisma/client";

export interface ParsedScatteredCrmEntry {
  name: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  instagram: string | null;
  telegram: string | null;
  facebook: string | null;
  language: string | null;
  tags: string[];
  notes: string | null;
  shootTitle: string | null;
  shootDate: string | null; // YYYY-MM-DD
  shootPrice: number | null;
  shootCurrency: Currency;
}

function deterministicParseLine(rawLine: string): ParsedScatteredCrmEntry | null {
  let text = rawLine.trim();
  if (!text) return null;

  let email: string | null = null;
  let phone: string | null = null;
  let instagram: string | null = null;
  let telegram: string | null = null;
  let facebook: string | null = null;
  let language: string | null = null;
  let shootPrice: number | null = null;
  let shootCurrency: Currency = "EUR";
  let shootDate: string | null = null;
  const tags: string[] = [];

  // 1. Email
  const emailMatch = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (emailMatch) {
    email = emailMatch[0].toLowerCase();
    text = text.replace(emailMatch[0], " ");
  }

  // 2. Social URLs & explicit IG/TG/FB tags
  const fbUrl = text.match(/(?:https?:\/\/)?(?:www\.|m\.)?(?:facebook\.com|fb\.com)\/[^\s,;]+/i);
  if (fbUrl) {
    facebook = fbUrl[0].startsWith("http") ? fbUrl[0] : `https://${fbUrl[0]}`;
    text = text.replace(fbUrl[0], " ");
  }

  const fbPrefixed = text.match(/(?:^|\s)(?:fb|фб|facebook)\s*[:\-]\s*([^\s,;]+)/i);
  if (fbPrefixed && !facebook) {
    const val = fbPrefixed[1].trim();
    facebook = val.startsWith("http") ? val : `https://www.facebook.com/${val.replace(/^@/, "")}`;
    text = text.replace(fbPrefixed[0], " ");
  }

  const igUrl = text.match(/(?:https?:\/\/)?(?:www\.)?instagram\.com\/([A-Za-z0-9_.]+)/i);
  if (igUrl) {
    instagram = `@${igUrl[1]}`;
    text = text.replace(igUrl[0], " ");
  }

  const tgUrl = text.match(/(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_]+)/i);
  if (tgUrl) {
    telegram = `@${tgUrl[1]}`;
    text = text.replace(tgUrl[0], " ");
  }

  const igPrefixed = text.match(/(?:ig|інста|insta|instagram)\s*[:\-]?\s*@?([A-Za-z0-9_.]{2,})/i);
  if (igPrefixed && !instagram) {
    instagram = `@${igPrefixed[1]}`;
    text = text.replace(igPrefixed[0], " ");
  }

  const tgPrefixed = text.match(/(?:tg|тг|telegram|телеграм)\s*[:\-]?\s*@?([A-Za-z0-9_]{3,})/i);
  if (tgPrefixed && !telegram) {
    telegram = `@${tgPrefixed[1]}`;
    text = text.replace(tgPrefixed[0], " ");
  }

  // Any remaining @handle -> assume Instagram if instagram empty, else Telegram
  const bareHandle = text.match(/(?:^|\s)@([A-Za-z0-9_.]{2,})(?=\s|,|;|$)/);
  if (bareHandle) {
    if (!instagram) {
      instagram = `@${bareHandle[1]}`;
    } else if (!telegram && !bareHandle[1].includes(".")) {
      telegram = `@${bareHandle[1]}`;
    }
    text = text.replace(bareHandle[0], " ");
  }

  // 3. Phone (+380..., +49..., 050-...)
  const phoneMatch = text.match(/(?:\+?\d[\d\s()-]{7,17}\d)/);
  if (phoneMatch) {
    const digits = phoneMatch[0].replace(/[^\d+]/g, "");
    if (digits.length >= 8 && digits.length <= 16) {
      phone = phoneMatch[0].trim();
      text = text.replace(phoneMatch[0], " ");
    }
  }

  // 4. Date (YYYY-MM-DD or DD.MM.YYYY)
  const isoDate = text.match(/\b(20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  const dotDate = text.match(/\b(0?[1-9]|[12]\d|3[01])\.(0?[1-9]|1[0-2])\.(20\d{2})\b/);
  if (isoDate) {
    shootDate = isoDate[0];
    text = text.replace(isoDate[0], " ");
  } else if (dotDate) {
    shootDate = `${dotDate[3]}-${dotDate[2].padStart(2, "0")}-${dotDate[1].padStart(2, "0")}`;
    text = text.replace(dotDate[0], " ");
  }

  // 5. Price + Currency
  const priceMatch =
    text.match(/(?:^|\s)(\d+(?:[.,]\d{1,2})?)\s*(€|eur|євро|uah|грн|₴|usd|\$)(?=\s|,|;|$)/i) ||
    text.match(/(?:^|\s)(€|\$)\s*(\d+(?:[.,]\d{1,2})?)(?=\s|,|;|$)/i);

  if (priceMatch) {
    const numRaw = /^\d/.test(priceMatch[1]) ? priceMatch[1] : priceMatch[2];
    const curRaw = (/^\d/.test(priceMatch[1]) ? priceMatch[2] : priceMatch[1]).toLowerCase();
    shootPrice = Number.parseFloat(numRaw.replace(",", ".")) || null;
    if (curRaw === "uah" || curRaw === "грн" || curRaw === "₴") shootCurrency = "UAH";
    else if (curRaw === "usd" || curRaw === "$") shootCurrency = "USD";
    else shootCurrency = "EUR";
    text = text.replace(priceMatch[0], " ");
  }

  // 6. Hash tags (#vip #весілля)
  const tagMatches = text.match(/#[A-Za-zА-ЯІЇЄҐа-яіїєґ0-9_-]{2,}/g);
  if (tagMatches) {
    for (const tag of tagMatches) {
      tags.push(tag.slice(1));
      text = text.replace(tag, " ");
    }
  }

  const cleanedParts = text
    .split(/[,;|—–-]+/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const fallbackHandle = instagram?.replace(/^@/, "") || telegram?.replace(/^@/, "") || phone || email;
  const langMatch = text.match(
    /(?:^|\s)(?:мова|lang|language)\s*[:\-]?\s*(українська|укр|uk|ua|німецька|нім|de|deutsch|англійська|англ|en|english|польська|пол|pl|polski)(?=\s|,|;|$)/i
  );
  if (langMatch) {
    const rawL = langMatch[1].toLowerCase();
    if (rawL.startsWith("укр") || rawL === "uk" || rawL === "ua") language = "Українська";
    else if (rawL.startsWith("нім") || rawL === "de" || rawL === "deutsch") language = "Deutsch";
    else if (rawL.startsWith("англ") || rawL === "en" || rawL === "english") language = "English";
    else if (rawL.startsWith("пол") || rawL === "pl" || rawL === "polski") language = "Polski";
    text = text.replace(langMatch[0], " ");
  }

  const name = cleanedParts[0] || fallbackHandle || "Новий клієнт";
  const extraParts = cleanedParts.slice(1);
  const shootTitle =
    shootPrice !== null || shootDate !== null
      ? extraParts[0] || `Зйомка — ${name}`
      : null;
  const notes = extraParts.length > 0 ? extraParts.join(" · ") : null;

  return {
    name,
    phone,
    whatsapp: phone,
    email,
    instagram,
    telegram,
    facebook,
    language,
    tags,
    notes,
    shootTitle,
    shootDate,
    shootPrice,
    shootCurrency,
  };
}

export async function parseScatteredCrmText(
  rawText: string
): Promise<ParsedScatteredCrmEntry[]> {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey && trimmed.length <= 8000) {
    try {
      const prompt = `Extract photography studio clients and any mentioned past/planned shoots from this messy Ukrainian/English text (copied from Instagram DMs, Telegram, or personal notes).
Input:
${JSON.stringify(trimmed)}

Return a JSON array of objects, each with:
- name (string, client name or handle)
- phone (string or null)
- email (string or null)
- instagram (string like "@handle" or null)
- telegram (string like "@handle" or null)
- facebook (string URL or handle or null)
- language (string like "Українська", "Deutsch", "English", "Polski" or null)
- tags (string[] e.g. ["Весілля", "VIP"])
- notes (string or null)
- shootTitle (string or null, if a shoot is mentioned)
- shootDate ("YYYY-MM-DD" or null)
- shootPrice (number or null)
- shootCurrency ("EUR" | "UAH" | "USD")`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
          signal: AbortSignal.timeout(7000),
        }
      );

      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawJson = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawJson) {
          const parsed = JSON.parse(rawJson) as unknown;
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed
              .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
              .map((item) => ({
                name: String(item.name || "Новий клієнт").trim(),
                phone: typeof item.phone === "string" && item.phone.trim() ? item.phone.trim() : null,
                whatsapp: typeof item.phone === "string" && item.phone.trim() ? item.phone.trim() : null,
                email: typeof item.email === "string" && item.email.trim() ? item.email.trim() : null,
                instagram:
                  typeof item.instagram === "string" && item.instagram.trim()
                    ? item.instagram.trim()
                    : null,
                telegram:
                  typeof item.telegram === "string" && item.telegram.trim()
                    ? item.telegram.trim()
                    : null,
                facebook:
                  typeof item.facebook === "string" && item.facebook.trim()
                    ? item.facebook.trim()
                    : null,
                language:
                  typeof item.language === "string" && item.language.trim()
                    ? item.language.trim()
                    : null,
                tags: Array.isArray(item.tags)
                  ? item.tags.map((t) => String(t).trim()).filter(Boolean)
                  : [],
                notes: typeof item.notes === "string" && item.notes.trim() ? item.notes.trim() : null,
                shootTitle:
                  typeof item.shootTitle === "string" && item.shootTitle.trim()
                    ? item.shootTitle.trim()
                    : null,
                shootDate:
                  typeof item.shootDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.shootDate.trim())
                    ? item.shootDate.trim()
                    : null,
                shootPrice:
                  typeof item.shootPrice === "number" && Number.isFinite(item.shootPrice)
                    ? item.shootPrice
                    : null,
                shootCurrency:
                  item.shootCurrency === "UAH" || item.shootCurrency === "USD"
                    ? item.shootCurrency
                    : "EUR",
              }));
          }
        }
      }
    } catch {
      // Fall back to deterministic parser below
    }
  }

  return trimmed
    .split(/\r?\n/)
    .map((line) => deterministicParseLine(line))
    .filter((entry): entry is ParsedScatteredCrmEntry => entry !== null);
}
