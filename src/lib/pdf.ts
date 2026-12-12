import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import QRCode from "qrcode";
import type { Currency } from "@prisma/client";
import { formatDateUk } from "@/lib/utils";

function formatDateDe(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

function formatMoneyDe(
  amount: number | string,
  currency: Currency = "EUR"
): string {
  const numeric = typeof amount === "string" ? Number(amount) : amount;
  const safe = Number.isFinite(numeric) ? numeric : 0;
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

const SHOOT_TYPE_DE: Record<string, string> = {
  Portrait: "Portraitfotografie",
  Wedding: "Hochzeitsfotografie",
  Reportage: "Event- & Reportagefotografie",
  Business: "Business- & Markenfotografie",
  Family: "Familienfotografie",
  Graduation: "Abschlussalbum / Schulfotografie",
  Other: "Fotoproduktion",
};

let cachedRegularFont: Uint8Array | null = null;
let cachedBoldFont: Uint8Array | null = null;

async function loadFixelFonts(): Promise<{
  regular: Uint8Array;
  bold: Uint8Array;
}> {
  if (!cachedRegularFont) {
    const regularPath = path.join(
      process.cwd(),
      "public",
      "fonts",
      "FixelText-Regular.ttf"
    );
    cachedRegularFont = new Uint8Array(await readFile(regularPath));
  }
  if (!cachedBoldFont) {
    const boldPath = path.join(
      process.cwd(),
      "public",
      "fonts",
      "FixelText-Bold.ttf"
    );
    cachedBoldFont = new Uint8Array(await readFile(boldPath));
  }
  return { regular: cachedRegularFont, bold: cachedBoldFont };
}

function buildEpcQrPayload(params: {
  bic?: string | null;
  beneficiary: string;
  iban: string;
  amountEur: number;
  reference: string;
}): string {
  const cleanIban = params.iban.replace(/\s+/g, "").toUpperCase();
  const cleanBic = (params.bic ?? "").replace(/\s+/g, "").toUpperCase();
  const beneficiary = params.beneficiary.slice(0, 70);
  const amountStr = `EUR${params.amountEur.toFixed(2)}`;
  const ref = params.reference.slice(0, 140);

  return [
    "BCD",
    "002",
    "1",
    "SCT",
    cleanBic,
    beneficiary,
    cleanIban,
    amountStr,
    "",
    "",
    ref,
  ].join("\n");
}

export interface InvoicePdfInput {
  invoiceNumber: string;
  issueDate: Date;
  paymentDueDate?: Date | null;
  shoot: {
    title: string;
    shootType: string | null;
    startTime: Date;
    price: number;
    deposit: number;
    isDepositPaid: boolean;
    isFullyPaid: boolean;
    currency: Currency;
  };
  client: {
    name: string;
    companyName: string | null;
    billingAddress: string | null;
    email: string | null;
  };
  studio: {
    businessName: string;
    ownerName: string | null;
    address: string | null;
    taxId: string | null;
    iban: string | null;
    bic: string | null;
    email: string | null;
    phone: string | null;
    isKleinunternehmer: boolean;
    logoUrl?: string | null;
    brandColor?: string | null;
  };
}

function hexToPdfRgb(hex?: string | null) {
  if (!hex || hex === "#18181b" || !/^#[0-9a-fA-F]{6}$/.test(hex)) {
    // BrandBook art-orange (#FF6600)
    return rgb(1, 0.4, 0);
  }
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  return rgb(r, g, b);
}

export async function generateInvoicePdf(
  input: InvoicePdfInput
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const { regular, bold } = await loadFixelFonts();
  const fontRegular = await pdfDoc.embedFont(regular);
  const fontBold = await pdfDoc.embedFont(bold);

  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { height } = page.getSize();
  // BrandBook ink (#1F1A17), ink-muted (#6B625B), line (#E6E0D9)
  const dark = rgb(0.122, 0.102, 0.09);
  const accent = hexToPdfRgb(input.studio.brandColor);
  const muted = rgb(0.42, 0.384, 0.357);
  const line = rgb(0.902, 0.878, 0.851);

  // Top brand accent strip
  page.drawRectangle({
    x: 0,
    y: height - 6,
    width: 595.28,
    height: 6,
    color: accent,
  });

  let y = height - 52;

  // Embedded logo (custom DataURL or default BARTOSH Photography PNG)
  try {
    let logoBytes: Buffer | null = null;
    let isPng = true;

    if (input.studio.logoUrl?.startsWith("data:image/")) {
      const [meta, b64] = input.studio.logoUrl.split(",");
      if (b64) {
        logoBytes = Buffer.from(b64, "base64");
        isPng = meta.includes("png");
      }
    } else {
      const fallbackPath = path.join(
        process.cwd(),
        "public",
        "brand",
        "bartosh-logo_light-bg.png"
      );
      logoBytes = Buffer.from(await readFile(fallbackPath));
      isPng = true;
    }

    if (logoBytes) {
      const img = isPng
        ? await pdfDoc.embedPng(logoBytes)
        : await pdfDoc.embedJpg(logoBytes);
      const scaled = img.scaleToFit(140, 38);
      page.drawImage(img, {
        x: 50,
        y: y - scaled.height + 16,
        width: scaled.width,
        height: scaled.height,
      });
      y -= Math.max(26, scaled.height + 8);
    }
  } catch {
    // ignore invalid or missing logo
  }

  // Header
  page.drawText("RECHNUNG", {
    x: 50,
    y,
    size: 20,
    font: fontBold,
    color: dark,
  });
  page.drawText(`Rechnungs-Nr.: ${input.invoiceNumber}`, {
    x: 375,
    y: y + 4,
    size: 11,
    font: fontBold,
    color: dark,
  });
  y -= 16;
  page.drawText(`Rechnungsdatum: ${formatDateDe(input.issueDate)}`, {
    x: 375,
    y,
    size: 9.5,
    font: fontRegular,
    color: muted,
  });
  const dueDate =
    input.paymentDueDate ?? new Date(input.issueDate.getTime() + 14 * 86_400_000);
  y -= 13;
  page.drawText(`Zahlbar bis: ${formatDateDe(dueDate)}`, {
    x: 375,
    y,
    size: 9.5,
    font: fontRegular,
    color: muted,
  });

  // Studio block
  y -= 16;
  page.drawText(input.studio.businessName, {
    x: 50,
    y,
    size: 12,
    font: fontBold,
    color: dark,
  });
  const studioLines = [
    input.studio.ownerName,
    input.studio.address,
    input.studio.taxId ? `Steuernummer: ${input.studio.taxId}` : null,
    input.studio.email,
    input.studio.phone,
  ].filter(Boolean) as string[];

  for (const text of studioLines) {
    y -= 14;
    page.drawText(text, { x: 50, y, size: 9.5, font: fontRegular, color: muted });
  }

  // Client block
  y -= 28;
  page.drawText("Rechnungsempfänger:", {
    x: 50,
    y,
    size: 10,
    font: fontBold,
    color: dark,
  });
  const clientLines = [
    input.client.companyName ?? input.client.name,
    input.client.companyName ? `z. Hd. ${input.client.name}` : null,
    input.client.billingAddress,
    input.client.email,
  ].filter(Boolean) as string[];

  for (const text of clientLines) {
    y -= 14;
    page.drawText(text, { x: 50, y, size: 10, font: fontRegular, color: dark });
  }

  // Table Header
  y -= 32;
  page.drawLine({
    start: { x: 50, y: y + 14 },
    end: { x: 545, y: y + 14 },
    thickness: 1,
    color: line,
  });
  page.drawText("Leistung / Beschreibung", {
    x: 50,
    y,
    size: 10,
    font: fontBold,
    color: dark,
  });
  page.drawText("Betrag", {
    x: 465,
    y,
    size: 10,
    font: fontBold,
    color: dark,
  });
  page.drawLine({
    start: { x: 50, y: y - 8 },
    end: { x: 545, y: y - 8 },
    thickness: 1,
    color: line,
  });

  // Line Item
  y -= 28;
  page.drawText(input.shoot.title, {
    x: 50,
    y,
    size: 11,
    font: fontBold,
    color: dark,
  });
  page.drawText(
    formatMoneyDe(input.shoot.price, input.shoot.currency),
    { x: 465, y, size: 11, font: fontBold, color: dark }
  );
  y -= 15;
  const shootTypeLabel = input.shoot.shootType
    ? (SHOOT_TYPE_DE[input.shoot.shootType] ?? input.shoot.shootType)
    : null;
  page.drawText(
    `Leistungsdatum: ${formatDateDe(input.shoot.startTime)}${
      shootTypeLabel ? ` • ${shootTypeLabel}` : ""
    }`,
    { x: 50, y, size: 9.5, font: fontRegular, color: muted }
  );

  // Totals
  y -= 34;
  page.drawLine({
    start: { x: 300, y: y + 12 },
    end: { x: 545, y: y + 12 },
    thickness: 0.75,
    color: line,
  });

  const paidDeposit = input.shoot.isDepositPaid ? input.shoot.deposit : 0;
  const amountDue = input.shoot.isFullyPaid
    ? 0
    : Math.max(0, input.shoot.price - paidDeposit);

  if (paidDeposit > 0) {
    page.drawText("Bereits geleistete Anzahlung:", {
      x: 300,
      y,
      size: 10,
      font: fontRegular,
      color: muted,
    });
    page.drawText(
      `- ${formatMoneyDe(paidDeposit, input.shoot.currency)}`,
      { x: 465, y, size: 10, font: fontRegular, color: muted }
    );
    y -= 18;
  }

  page.drawText("Gesamtbetrag:", {
    x: 300,
    y,
    size: 12,
    font: fontBold,
    color: dark,
  });
  page.drawText(formatMoneyDe(amountDue, input.shoot.currency), {
    x: 465,
    y,
    size: 12,
    font: fontBold,
    color: dark,
  });

  if (input.shoot.isFullyPaid) {
    y -= 18;
    page.drawText("Bereits vollständig beglichen. Vielen Dank!", {
      x: 300,
      y,
      size: 9.5,
      font: fontBold,
      color: accent,
    });
  }

  if (input.studio.isKleinunternehmer) {
    y -= 30;
    page.drawText(
      "Gemäß § 19 UStG wird keine Umsatzsteuer berechnet (Kleinunternehmerregelung).",
      { x: 50, y, size: 9, font: fontRegular, color: muted }
    );
  }

  // Bank & SEPA QR
  if (input.studio.iban) {
    y -= 36;
    page.drawText("Bankverbindung:", {
      x: 50,
      y,
      size: 10,
      font: fontBold,
      color: dark,
    });
    y -= 15;
    page.drawText(
      `Kontoinhaber: ${input.studio.ownerName || input.studio.businessName}`,
      { x: 50, y, size: 9.5, font: fontRegular, color: dark }
    );
    y -= 14;
    page.drawText(`IBAN: ${input.studio.iban}`, {
      x: 50,
      y,
      size: 9.5,
      font: fontRegular,
      color: dark,
    });
    if (input.studio.bic) {
      y -= 14;
      page.drawText(`BIC: ${input.studio.bic}`, {
        x: 50,
        y,
        size: 9.5,
        font: fontRegular,
        color: dark,
      });
    }
    y -= 14;
    page.drawText(`Verwendungszweck: ${input.invoiceNumber}`, {
      x: 50,
      y,
      size: 9.5,
      font: fontRegular,
      color: muted,
    });

    if (input.shoot.currency === "EUR" && amountDue > 0) {
      const payload = buildEpcQrPayload({
        bic: input.studio.bic,
        beneficiary: input.studio.ownerName || input.studio.businessName,
        iban: input.studio.iban,
        amountEur: amountDue,
        reference: `Rechnung ${input.invoiceNumber}`,
      });
      const qrPng = await QRCode.toBuffer(payload, {
        type: "png",
        width: 140,
        margin: 1,
      });
      const qrImage = await pdfDoc.embedPng(qrPng);
      page.drawImage(qrImage, {
        x: 425,
        y: y - 40,
        width: 110,
        height: 110,
      });
      page.drawText("GiroCode (SEPA-QR)", {
        x: 432,
        y: y - 53,
        size: 8.5,
        font: fontRegular,
        color: muted,
      });
    }
  }

  y -= 68;
  page.drawText(
    "Vielen Dank für Ihr Vertrauen und die angenehme Zusammenarbeit!",
    { x: 50, y: Math.max(50, y), size: 9.5, font: fontRegular, color: muted }
  );

  return pdfDoc.save();
}

export interface ModelReleasePdfInput {
  shootTitle: string;
  shootDate: Date;
  locationName: string | null;
  studioName: string;
  ownerName: string | null;
  signerName: string;
  signerDocument: string | null;
  signatureDataUrl: string;
  signedAt: Date;
}

export async function generateModelReleasePdf(
  input: ModelReleasePdfInput
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const { regular, bold } = await loadFixelFonts();
  const fontRegular = await pdfDoc.embedFont(regular);
  const fontBold = await pdfDoc.embedFont(bold);

  const page = pdfDoc.addPage([595.28, 841.89]);
  const { height } = page.getSize();
  const dark = rgb(0.09, 0.09, 0.11);
  const muted = rgb(0.42, 0.44, 0.49);

  let y = height - 56;

  page.drawText("MODEL RELEASE / ЗГОДА МОДЕЛІ", {
    x: 50,
    y,
    size: 18,
    font: fontBold,
    color: dark,
  });

  y -= 28;
  const metaLines = [
    `Фотограф / Студія: ${input.ownerName ? `${input.ownerName} (${input.studioName})` : input.studioName}`,
    `Зйомка: ${input.shootTitle}`,
    `Дата зйомки: ${formatDateUk(input.shootDate)}${input.locationName ? ` • ${input.locationName}` : ""}`,
    `Модель / Підписант: ${input.signerName}`,
    input.signerDocument ? `Документ: ${input.signerDocument}` : null,
  ].filter(Boolean) as string[];

  for (const line of metaLines) {
    page.drawText(line, { x: 50, y, size: 10.5, font: fontRegular, color: dark });
    y -= 16;
  }

  y -= 12;
  const clauses = [
    "1. Я (Модель / Підписант) добровільно надаю Фотографу право на проведення фото- та/або",
    "відеозйомки із моєю участю в межах зазначеної вище сесії.",
    "",
    "2. Я надаю Фотографу невиключне право обробляти, ретушувати та публікувати отримані",
    "зображення у власному портфоліо, соціальних мережах, на вебсайті та на виставках без",
    "обмеження строку та території.",
    "",
    "3. Фотограф зобов’язується не використовувати зображення у спосіб, що принижує честь,",
    "гідність або ділову репутацію Моделі, та не передавати матеріали третім особам для",
    "незаконної чи комерційної реклами без окремої згоди.",
    "",
    "4. Модель підтверджує, що досягла повноліття або підписує цей документ як законний",
    "представник особи, яка бере участь у зйомці.",
  ];

  for (const text of clauses) {
    if (text.length > 0) {
      page.drawText(text, { x: 50, y, size: 10, font: fontRegular, color: dark });
    }
    y -= 15;
  }

  y -= 24;
  page.drawText(`Підписано: ${formatDateUk(input.signedAt)}`, {
    x: 50,
    y,
    size: 10,
    font: fontBold,
    color: dark,
  });

  const base64Part = input.signatureDataUrl.replace(
    /^data:image\/png;base64,/,
    ""
  );
  const sigBytes = Buffer.from(base64Part, "base64");
  const sigImage = await pdfDoc.embedPng(sigBytes);
  const sigDims = sigImage.scaleToFit(220, 90);

  y -= sigDims.height + 14;
  page.drawImage(sigImage, {
    x: 50,
    y,
    width: sigDims.width,
    height: sigDims.height,
  });

  page.drawText(input.signerName, {
    x: 50,
    y: y - 14,
    size: 9.5,
    font: fontRegular,
    color: muted,
  });

  return pdfDoc.save();
}
