export interface ParsedVCardContact {
  uid: string;
  name: string;
  companyName: string | null;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  telegram: string | null;
  notes: string | null;
}

function unfoldVCardLines(raw: string): string[] {
  // Handle soft line breaks in Quoted-Printable ("=\r\n") and standard vCard line folding (CRLF + space/tab)
  const normalized = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rawLines = normalized.split("\n");
  const out: string[] = [];

  for (let i = 0; i < rawLines.length; i += 1) {
    let line = rawLines[i];
    if (!line) continue;

    while (i + 1 < rawLines.length) {
      const next = rawLines[i + 1];
      if (next.startsWith(" ") || next.startsWith("\t")) {
        line += next.slice(1);
        i += 1;
      } else if (
        line.endsWith("=") &&
        /ENCODING=QUOTED-PRINTABLE/i.test(line.split(":")[0] || "")
      ) {
        line = line.slice(0, -1) + next;
        i += 1;
      } else {
        break;
      }
    }
    out.push(line);
  }
  return out;
}

function decodeQuotedPrintableUtf8(value: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < value.length; i += 1) {
    if (value[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(value.slice(i + 1, i + 3))) {
      bytes.push(Number.parseInt(value.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const encoded = new TextEncoder().encode(value[i]);
      for (const b of encoded) bytes.push(b);
    }
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(bytes));
}

function unescapeVCardValue(value: string): string {
  return value
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .trim();
}

export function parseVCardFileText(rawText: string, maxContacts = 2000): ParsedVCardContact[] {
  const lines = unfoldVCardLines(rawText);
  const contacts: ParsedVCardContact[] = [];

  let inCard = false;
  let fn = "";
  let structuredName = "";
  let companyName: string | null = null;
  let phone: string | null = null;
  let email: string | null = null;
  let instagram: string | null = null;
  let telegram: string | null = null;
  const noteParts: string[] = [];

  const flush = () => {
    const resolvedName = (fn || structuredName).trim();
    if (!resolvedName) return;
    contacts.push({
      uid: `vcf-${contacts.length + 1}`,
      name: resolvedName,
      companyName: companyName || null,
      phone: phone || null,
      email: email || null,
      instagram: instagram || null,
      telegram: telegram || null,
      notes: noteParts.length > 0 ? noteParts.join("\n").trim() : null,
    });
  };

  for (const line of lines) {
    const upper = line.toUpperCase();
    if (upper === "BEGIN:VCARD") {
      inCard = true;
      fn = "";
      structuredName = "";
      companyName = null;
      phone = null;
      email = null;
      instagram = null;
      telegram = null;
      noteParts.length = 0;
      continue;
    }
    if (upper === "END:VCARD") {
      if (inCard) {
        flush();
        inCard = false;
        if (contacts.length >= maxContacts) break;
      }
      continue;
    }
    if (!inCard) continue;

    const colonIndex = line.indexOf(":");
    if (colonIndex === -1) continue;

    const rawProp = line.slice(0, colonIndex);
    const rawVal = line.slice(colonIndex + 1);
    const [propNameRaw, ...params] = rawProp.split(";");
    const propName = propNameRaw.replace(/^item\d+\./i, "").toUpperCase();
    const isQp = params.some((p) => p.toUpperCase().includes("QUOTED-PRINTABLE"));

    const decoded = unescapeVCardValue(
      isQp ? decodeQuotedPrintableUtf8(rawVal) : rawVal
    );
    if (!decoded) continue;

    if (propName === "FN") {
      fn = decoded;
    } else if (propName === "N" && !structuredName) {
      // N:Last;First;Middle;Prefix;Suffix
      const parts = decoded.split(";").map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        structuredName = `${parts[1]} ${parts[0]}`.trim();
      } else if (parts[0]) {
        structuredName = parts[0];
      }
    } else if (propName === "TEL" && !phone) {
      phone = decoded;
    } else if (propName === "EMAIL" && !email) {
      email = decoded;
    } else if (propName === "ORG" && !companyName) {
      companyName = decoded.split(";")[0]?.trim() || null;
    } else if (propName === "NOTE") {
      noteParts.push(decoded);
    } else if (propName === "URL" || propName === "X-SOCIALPROFILE") {
      if (/instagram\.com\/([A-Za-z0-9_.]+)/i.test(decoded) && !instagram) {
        const m = decoded.match(/instagram\.com\/([A-Za-z0-9_.]+)/i);
        if (m) instagram = `@${m[1]}`;
      } else if (/(?:t\.me|telegram\.me)\/([A-Za-z0-9_]+)/i.test(decoded) && !telegram) {
        const m = decoded.match(/(?:t\.me|telegram\.me)\/([A-Za-z0-9_]+)/i);
        if (m) telegram = `@${m[1]}`;
      }
    }
  }

  return contacts;
}
