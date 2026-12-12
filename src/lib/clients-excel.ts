import ExcelJS from "exceljs";
import type { ClientType, Currency } from "@prisma/client";
import { clientInputSchema } from "@/lib/validations";

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMPORT_ROWS = 2000;

export type ImportFieldKey =
  | "type"
  | "name"
  | "companyName"
  | "billingAddress"
  | "email"
  | "phone"
  | "whatsapp"
  | "telegram"
  | "instagram"
  | "facebook"
  | "language"
  | "tags"
  | "notes"
  | "shootTitle"
  | "shootDate"
  | "shootPrice"
  | "shootCurrency";

export interface ClientExportRow {
  type: ClientType;
  name: string;
  companyName: string | null;
  billingAddress: string | null;
  email: string | null;
  phone: string | null;
  whatsapp?: string | null;
  telegram: string | null;
  instagram: string | null;
  facebook?: string | null;
  language?: string | null;
  tags?: string[];
  notes: string | null;
  shootsCount?: number;
  ltvSummary?: string;
}

export interface ParsedClientImportRow {
  rowNumber: number;
  type: ClientType;
  name: string;
  companyName: string | null;
  billingAddress: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  telegram: string | null;
  instagram: string | null;
  facebook: string | null;
  language: string | null;
  tags: string[];
  notes: string | null;
  shootTitle: string | null;
  shootDate: string | null;
  shootPrice: number | null;
  shootCurrency: Currency;
}

export interface ImportRowError {
  rowNumber: number;
  error: string;
}

export interface ParsedClientsSheetResult {
  totalRows: number;
  validRows: ParsedClientImportRow[];
  errors: ImportRowError[];
}

function sanitizeSpreadsheetCell(value: string | null | undefined): string {
  if (!value) return "";
  if (/^[=+\-@]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

function cellToString(cellValue: ExcelJS.CellValue): string {
  if (cellValue === null || cellValue === undefined) return "";
  if (typeof cellValue === "string") return cellValue.trim();
  if (typeof cellValue === "number" || typeof cellValue === "boolean") {
    return String(cellValue).trim();
  }
  if (cellValue instanceof Date) {
    return cellValue.toISOString().slice(0, 10);
  }
  if (typeof cellValue === "object") {
    if ("text" in cellValue && typeof cellValue.text === "string") {
      return cellValue.text.trim();
    }
    if ("richText" in cellValue && Array.isArray(cellValue.richText)) {
      return cellValue.richText.map((part) => part.text).join("").trim();
    }
    if ("result" in cellValue && cellValue.result !== undefined) {
      return String(cellValue.result).trim();
    }
  }
  return "";
}

function normalizeHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

const HEADER_ALIASES: Record<ImportFieldKey, string[]> = {
  type: ["тип", "тип (b2c/b2b)", "тип клієнта", "type", "client type"],
  name: ["ім'я", "імя", "ім’я", "ім'я / контактна особа", "ім’я / контактна особа", "назва / ім’я", "name", "client", "клієнт", "піб"],
  companyName: ["компанія", "назва компанії", "company", "companyname", "company name", "організація"],
  billingAddress: ["адреса", "юридична адреса", "платіжна адреса", "юридична / платіжна адреса", "address", "billing address", "billingaddress"],
  email: ["email", "e-mail", "пошта", "електронна пошта"],
  phone: ["телефон", "тел", "phone", "mobile", "номер телефону"],
  whatsapp: ["whatsapp", "wa", "вотсап"],
  telegram: ["telegram", "tg", "телеграм"],
  instagram: ["instagram", "ig", "інстаграм", "інста"],
  facebook: ["facebook", "fb", "фб", "фейсбук"],
  language: ["мова", "мова спілкування", "language", "lang"],
  tags: ["теги", "tags", "мітки", "категорія"],
  notes: ["нотатки", "примітки", "коментар", "notes"],
  shootTitle: ["назва зйомки", "зйомка", "послуга", "shoot", "shoot title"],
  shootDate: ["дата зйомки", "дата", "shoot date", "date"],
  shootPrice: ["сума", "чек", "ціна", "вартість", "price", "amount", "ltv"],
  shootCurrency: ["валюта", "currency"],
};

export function autoMapHeaders(headers: string[]): Record<number, ImportFieldKey | "ignore"> {
  const result: Record<number, ImportFieldKey | "ignore"> = {};
  const used = new Set<ImportFieldKey>();

  headers.forEach((rawHeader, idx) => {
    const norm = normalizeHeader(rawHeader);
    let matched: ImportFieldKey | null = null;
    for (const [field, aliases] of Object.entries(HEADER_ALIASES) as [
      ImportFieldKey,
      string[],
    ][]) {
      if (aliases.includes(norm)) {
        matched = field;
        break;
      }
    }
    if (matched && !used.has(matched)) {
      used.add(matched);
      result[idx] = matched;
    } else {
      result[idx] = "ignore";
    }
  });

  return result;
}

function parseClientType(raw: string): ClientType {
  const v = raw.trim().toLowerCase();
  if (
    v === "company" ||
    v === "b2b" ||
    v.includes("компан") ||
    v.includes("юр")
  ) {
    return "COMPANY";
  }
  return "INDIVIDUAL";
}

export async function buildClientsWorkbookBuffer(
  rows: ClientExportRow[],
  options?: { includeStats?: boolean }
): Promise<Buffer> {
  const includeStats = options?.includeStats ?? true;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "PhotoFlow";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Клієнти");

  const columns: Partial<ExcelJS.Column>[] = [
    { header: "Тип (B2C/B2B)", key: "type", width: 16 },
    { header: "Ім'я", key: "name", width: 26 },
    { header: "Компанія", key: "companyName", width: 26 },
    { header: "Адреса", key: "billingAddress", width: 32 },
    { header: "Email", key: "email", width: 26 },
    { header: "Телефон", key: "phone", width: 20 },
    { header: "Telegram", key: "telegram", width: 18 },
    { header: "Instagram", key: "instagram", width: 18 },
    { header: "Нотатки", key: "notes", width: 34 },
  ];

  if (includeStats) {
    columns.push(
      { header: "Зйомок", key: "shootsCount", width: 12 },
      { header: "LTV", key: "ltvSummary", width: 20 }
    );
  }

  sheet.columns = columns;

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF18181B" },
  };
  headerRow.alignment = { vertical: "middle" };
  headerRow.height = 24;

  for (const row of rows) {
    const record: Record<string, string | number> = {
      type: row.type === "COMPANY" ? "B2B" : "B2C",
      name: sanitizeSpreadsheetCell(row.name),
      companyName: sanitizeSpreadsheetCell(row.companyName),
      billingAddress: sanitizeSpreadsheetCell(row.billingAddress),
      email: sanitizeSpreadsheetCell(row.email),
      phone: sanitizeSpreadsheetCell(row.phone),
      telegram: sanitizeSpreadsheetCell(row.telegram),
      instagram: sanitizeSpreadsheetCell(row.instagram),
      notes: sanitizeSpreadsheetCell(row.notes),
    };

    if (includeStats) {
      record.shootsCount = row.shootsCount ?? 0;
      record.ltvSummary = sanitizeSpreadsheetCell(row.ltvSummary ?? "0 €");
    }

    sheet.addRow(record);
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

function parseCsvMatrix(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.split(/\r?\n/)[0] || "";
  const delimiter = firstLine.includes("\t") ? "\t" : null;
  const rows: string[][] = [];
  let row: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (
      (delimiter === "\t" && ch === "\t") ||
      (delimiter === null && (ch === "," || ch === ";"))
    ) {
      row.push(current.trim());
      current = "";
    } else if (ch === "\r") {
      if (clean[i + 1] === "\n") i++;
      row.push(current.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      current = "";
    } else if (ch === "\n") {
      row.push(current.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      current = "";
    } else {
      current += ch;
    }
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current.trim());
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }
  return rows;
}

export function parseDelimitedTextMatrix(text: string): string[][] {
  return parseCsvMatrix(text);
}

export async function extractSpreadsheetMatrix(
  buffer: Buffer,
  filename: string
): Promise<{ matrix: string[][]; error?: string }> {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".csv") || lower.endsWith(".tsv") || lower.endsWith(".txt")) {
    return { matrix: parseCsvMatrix(buffer.toString("utf8")) };
  }
  if (lower.endsWith(".xlsx")) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
    const sheet = workbook.worksheets[0];
    if (!sheet) {
      return { matrix: [], error: "Файл не містить жодного аркуша" };
    }
    const matrix: string[][] = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const values: string[] = [];
      const maxCol = row.cellCount;
      for (let col = 1; col <= maxCol; col++) {
        values.push(cellToString(row.getCell(col).value));
      }
      if (values.some((v) => v.length > 0)) {
        matrix.push(values);
      }
    });
    return { matrix };
  }
  return {
    matrix: [],
    error: "Непідтримуваний формат. Завантажте .xlsx, .csv або .tsv",
  };
}

function parseShootCurrency(raw: string): Currency {
  const v = raw.trim().toLowerCase();
  if (v === "uah" || v.includes("грн") || v.includes("₴")) return "UAH";
  if (v === "usd" || v.includes("$")) return "USD";
  return "EUR";
}

function normalizeImportDate(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const dot = v.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (dot) {
    return `${dot[3]}-${dot[2].padStart(2, "0")}-${dot[1].padStart(2, "0")}`;
  }
  return null;
}

export function mapMatrixToClientImportResult(
  matrix: string[][],
  customMapping?: Record<number, ImportFieldKey | "ignore">
): ParsedClientsSheetResult {
  if (matrix.length < 2) {
    return {
      totalRows: 0,
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          error: "Таблиця порожня або містить лише рядок заголовків",
        },
      ],
    };
  }

  const headerRow = matrix[0];
  const mapping = customMapping || autoMapHeaders(headerRow);
  const colToField = new Map<number, ImportFieldKey>();
  Object.entries(mapping).forEach(([idxStr, field]) => {
    if (field && field !== "ignore") {
      colToField.set(Number(idxStr), field);
    }
  });

  if (!Array.from(colToField.values()).includes("name")) {
    return {
      totalRows: 0,
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          error: "Вкажіть колонку для імені клієнта («Ім’я» або «Name»).",
        },
      ],
    };
  }

  const dataRows = matrix.slice(1);
  if (dataRows.length > MAX_IMPORT_ROWS) {
    return {
      totalRows: dataRows.length,
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          error: `Перевищено ліміт рядків (${dataRows.length} > ${MAX_IMPORT_ROWS})`,
        },
      ],
    };
  }

  const validRows: ParsedClientImportRow[] = [];
  const errors: ImportRowError[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const rowNumber = i + 2;
    const rawCells = dataRows[i];
    const record: Record<ImportFieldKey, string> = {
      type: "INDIVIDUAL",
      name: "",
      companyName: "",
      billingAddress: "",
      email: "",
      phone: "",
      whatsapp: "",
      telegram: "",
      instagram: "",
      facebook: "",
      language: "",
      tags: "",
      notes: "",
      shootTitle: "",
      shootDate: "",
      shootPrice: "",
      shootCurrency: "EUR",
    };

    colToField.forEach((field, colIdx) => {
      const val = (rawCells[colIdx] ?? "").trim();
      if (field === "type") {
        record.type = parseClientType(val);
      } else {
        record[field] = val;
      }
    });

    const parsed = clientInputSchema.safeParse(record);
    if (!parsed.success) {
      errors.push({
        rowNumber,
        error: parsed.error.issues.map((issue) => issue.message).join("; "),
      });
      continue;
    }

    const priceNum = record.shootPrice
      ? Number.parseFloat(record.shootPrice.replace(/[^\d.,]/g, "").replace(",", "."))
      : NaN;
    const shootPrice = Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : null;
    const shootDate = normalizeImportDate(record.shootDate);
    const shootTitle =
      record.shootTitle.trim() ||
      (shootPrice !== null || shootDate !== null ? `Зйомка — ${parsed.data.name}` : null);

    validRows.push({
      rowNumber,
      ...parsed.data,
      whatsapp: record.whatsapp.trim() || parsed.data.phone || null,
      tags: record.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      shootTitle,
      shootDate,
      shootPrice,
      shootCurrency: parseShootCurrency(record.shootCurrency),
    });
  }

  return {
    totalRows: dataRows.length,
    validRows,
    errors,
  };
}

export async function parseClientsImportBuffer(
  buffer: Buffer,
  filename: string
): Promise<ParsedClientsSheetResult> {
  const extracted = await extractSpreadsheetMatrix(buffer, filename);
  if (extracted.error) {
    return {
      totalRows: 0,
      validRows: [],
      errors: [{ rowNumber: 1, error: extracted.error }],
    };
  }
  return mapMatrixToClientImportResult(extracted.matrix);
}
