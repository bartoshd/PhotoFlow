import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import QRCode from "qrcode";
import type { Currency } from "@prisma/client";
import { formatDateUk } from "@/lib/utils";

function formatDateLocale(
  date: Date | string | null | undefined,
  locale: "de" | "uk"
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "uk" ? "uk-UA" : "de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

function formatMoneyLocale(
  amount: number | string,
  currency: Currency = "EUR",
  locale: "de" | "uk" = "de"
): string {
  const numeric = typeof amount === "string" ? Number(amount) : amount;
  const safe = Number.isFinite(numeric) ? numeric : 0;
  return new Intl.NumberFormat(locale === "uk" ? "uk-UA" : "de-DE", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(safe)
    .replace(/[\u00A0\u202F]/g, " ");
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

const SHOOT_TYPE_UK: Record<string, string> = {
  Portrait: "Портретна фотозйомка",
  Wedding: "Весільна фотозйомка",
  Reportage: "Репортажна / івент-фотозйомка",
  Business: "Бізнес- та бренд-фотозйомка",
  Family: "Сімейна фотозйомка",
  Graduation: "Випускний альбом / Шкільна зйомка",
  Other: "Фотопослуги",
};

/**
 * Official National Bank of Ukraine (NBU Resolution №11, v002 UCT) QR link
 * recognized by Monobank, Privat24, Sense Bank, PUMB, Oschad24/7, etc.
 */
function buildNbuQrPayload(params: {
  beneficiary: string;
  iban: string;
  taxId?: string | null;
  amount: number;
  currency: Currency;
  reference: string;
}): string {
  const cleanIban = params.iban.replace(/\s+/g, "").toUpperCase();
  const beneficiary = params.beneficiary.slice(0, 70);
  const amountStr = `${params.currency}${params.amount.toFixed(2)}`;
  const taxCode = (params.taxId ?? "").replace(/[^\d]/g, "").slice(0, 10);
  const ref = params.reference.slice(0, 140);

  const raw = [
    "BCD",
    "002",
    "1",
    "UCT",
    "",
    beneficiary,
    cleanIban,
    amountStr,
    taxCode,
    "",
    ref,
  ].join("\n");

  return `https://bank.gov.ua/qr/${Buffer.from(raw, "utf8").toString("base64url")}`;
}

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
  locale?: "de" | "uk";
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
  extraItems?: Array<{
    title: string;
    amount: number;
    kind?: "EXTRA" | "EXPENSE";
  }>;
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
    bankName?: string | null;
    mfo?: string | null;
    fopGroupNote?: string | null;
    paymentUrl?: string | null;
    email: string | null;
    phone: string | null;
    isKleinunternehmer: boolean;
    logoUrl?: string | null;
    brandColor?: string | null;
    isDefaultStudio?: boolean;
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

  const locale: "de" | "uk" = input.locale === "uk" ? "uk" : "de";
  const isUk = locale === "uk";

  const drawRight = (
    text: string,
    yPos: number,
    font: typeof fontRegular,
    size: number,
    color: ReturnType<typeof rgb>,
    rightX = 545
  ) => {
    const w = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: rightX - w, y: yPos, size, font, color });
  };

  let y = height - 52;

  // Embedded logo (custom DataURL or default BARTOSH Photography PNG for default studio)
  try {
    let logoBytes: Buffer | null = null;
    let isPng = true;

    if (input.studio.logoUrl?.startsWith("data:image/")) {
      const [meta, b64] = input.studio.logoUrl.split(",");
      if (b64) {
        logoBytes = Buffer.from(b64, "base64");
        isPng = meta.includes("png");
      }
    } else if (
      input.studio.isDefaultStudio ||
      input.studio.businessName.toUpperCase().includes("BARTOSH")
    ) {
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
  page.drawText(isUk ? "РАХУНОК-ФАКТУРА" : "RECHNUNG", {
    x: 50,
    y,
    size: 20,
    font: fontBold,
    color: dark,
  });
  drawRight(
    isUk ? `Рахунок № ${input.invoiceNumber}` : `Rechnungs-Nr.: ${input.invoiceNumber}`,
    y + 4,
    fontBold,
    11,
    dark
  );
  y -= 16;
  drawRight(
    `${isUk ? "Дата виставлення" : "Rechnungsdatum"}: ${formatDateLocale(input.issueDate, locale)}`,
    y,
    fontRegular,
    9.5,
    muted
  );
  const dueDate =
    input.paymentDueDate ?? new Date(input.issueDate.getTime() + 14 * 86_400_000);
  y -= 13;
  drawRight(
    `${isUk ? "Оплатити до" : "Zahlbar bis"}: ${formatDateLocale(dueDate, locale)}`,
    y,
    fontRegular,
    9.5,
    muted
  );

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
    input.studio.taxId
      ? `${isUk ? "ЄДРПОУ / РНОКПП" : "Steuernummer"}: ${input.studio.taxId}`
      : null,
    input.studio.email,
    input.studio.phone,
  ].filter(Boolean) as string[];

  for (const text of studioLines) {
    y -= 14;
    page.drawText(text, { x: 50, y, size: 9.5, font: fontRegular, color: muted });
  }

  // Client block
  y -= 26;
  page.drawText(isUk ? "Платник / Замовник:" : "Rechnungsempfänger:", {
    x: 50,
    y,
    size: 10,
    font: fontBold,
    color: dark,
  });
  const clientLines = [
    input.client.companyName ?? input.client.name,
    input.client.companyName
      ? `${isUk ? "Контактна особа:" : "z. Hd."} ${input.client.name}`
      : null,
    input.client.billingAddress,
    input.client.email,
  ].filter(Boolean) as string[];

  for (const text of clientLines) {
    y -= 14;
    page.drawText(text, { x: 50, y, size: 10, font: fontRegular, color: dark });
  }

  // Table Header
  y -= 30;
  page.drawLine({
    start: { x: 50, y: y + 14 },
    end: { x: 545, y: y + 14 },
    thickness: 1,
    color: line,
  });
  page.drawText(isUk ? "Найменування послуги" : "Leistung / Beschreibung", {
    x: 50,
    y,
    size: 10,
    font: fontBold,
    color: dark,
  });
  drawRight(isUk ? "Сума" : "Betrag", y, fontBold, 10, dark);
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
  drawRight(
    formatMoneyLocale(input.shoot.price, input.shoot.currency, locale),
    y,
    fontBold,
    11,
    dark
  );
  y -= 15;
  const shootTypeLabel = input.shoot.shootType
    ? ((isUk ? SHOOT_TYPE_UK[input.shoot.shootType] : SHOOT_TYPE_DE[input.shoot.shootType]) ??
        input.shoot.shootType)
    : null;
  page.drawText(
    `${isUk ? "Дата надання послуги" : "Leistungsdatum"}: ${formatDateLocale(
      input.shoot.startTime,
      locale
    )}${shootTypeLabel ? ` • ${shootTypeLabel}` : ""}`,
    { x: 50, y, size: 9.5, font: fontRegular, color: muted }
  );

  const extraItems = (input.extraItems ?? []).filter((item) => item.amount > 0);
  let extrasTotal = 0;
  for (const item of extraItems) {
    extrasTotal += item.amount;
    y -= 20;
    const prefix =
      item.kind === "EXPENSE"
        ? isUk
          ? "Компенсація витрат: "
          : "Auslagenersatz: "
        : isUk
          ? "Додатково: "
          : "Zusatzleistung: ";
    page.drawText(`${prefix}${item.title}`, {
      x: 50,
      y,
      size: 10,
      font: fontRegular,
      color: dark,
    });
    drawRight(
      formatMoneyLocale(item.amount, input.shoot.currency, locale),
      y,
      fontRegular,
      10,
      dark
    );
  }

  // Totals
  y -= 34;
  page.drawLine({
    start: { x: 270, y: y + 12 },
    end: { x: 545, y: y + 12 },
    thickness: 0.75,
    color: line,
  });

  const grossTotal = input.shoot.price + extrasTotal;
  const paidDeposit = input.shoot.isDepositPaid ? input.shoot.deposit : 0;
  const amountDue = input.shoot.isFullyPaid
    ? 0
    : Math.max(0, grossTotal - paidDeposit);

  if (paidDeposit > 0) {
    page.drawText(isUk ? "Сплачений завдаток:" : "Bereits geleistete Anzahlung:", {
      x: 270,
      y,
      size: 10,
      font: fontRegular,
      color: muted,
    });
    drawRight(
      `- ${formatMoneyLocale(paidDeposit, input.shoot.currency, locale)}`,
      y,
      fontRegular,
      10,
      muted
    );
    y -= 18;
  }

  page.drawText(isUk ? "До сплати:" : "Gesamtbetrag:", {
    x: 270,
    y,
    size: 12,
    font: fontBold,
    color: dark,
  });
  drawRight(
    formatMoneyLocale(amountDue, input.shoot.currency, locale),
    y,
    fontBold,
    12,
    dark
  );

  if (input.shoot.isFullyPaid) {
    y -= 18;
    page.drawText(
      isUk
        ? "Рахунок повністю сплачено. Дякуємо!"
        : "Bereits vollständig beglichen. Vielen Dank!",
      {
        x: 270,
        y,
        size: 9.5,
        font: fontBold,
        color: accent,
      }
    );
  }

  // Tax status line
  if (isUk) {
    const taxNote = input.studio.fopGroupNote?.trim()
      ? input.studio.fopGroupNote.trim()
      : input.studio.isKleinunternehmer
        ? "Без ПДВ (спрощена система оподаткування / платник єдиного податку)."
        : null;
    if (taxNote) {
      y -= 28;
      page.drawText(taxNote, { x: 50, y, size: 9, font: fontRegular, color: muted });
    }
  } else if (input.studio.isKleinunternehmer) {
    y -= 30;
    page.drawText(
      "Gemäß § 19 UStG wird keine Umsatzsteuer berechnet (Kleinunternehmerregelung).",
      { x: 50, y, size: 9, font: fontRegular, color: muted }
    );
  }

  // Bank & Payment QR (SEPA GiroCode for DE/EUR or NBU QR / MonoPay QR for UK)
  const cleanIban = (input.studio.iban ?? "").replace(/\s+/g, "").toUpperCase();
  const cleanPayUrl = input.studio.paymentUrl?.trim() || "";
  const hasBankSection = Boolean(cleanIban || cleanPayUrl || input.studio.bankName);
  let qrYBottom = y;

  if (hasBankSection) {
    y -= 34;
    const sectionTopY = y;
    page.drawText(isUk ? "Реквізити для оплати:" : "Bankverbindung:", {
      x: 50,
      y,
      size: 10,
      font: fontBold,
      color: dark,
    });
    y -= 15;
    page.drawText(
      `${isUk ? "Отримувач" : "Kontoinhaber"}: ${input.studio.ownerName || input.studio.businessName}`,
      { x: 50, y, size: 9.5, font: fontRegular, color: dark }
    );
    if (isUk && input.studio.taxId) {
      y -= 14;
      page.drawText(`ЄДРПОУ / РНОКПП: ${input.studio.taxId}`, {
        x: 50,
        y,
        size: 9.5,
        font: fontRegular,
        color: dark,
      });
    }
    if (input.studio.bankName) {
      y -= 14;
      const mfoSuffix = input.studio.mfo ? ` (МФО ${input.studio.mfo})` : "";
      page.drawText(`${isUk ? "Банк" : "Bank"}: ${input.studio.bankName}${mfoSuffix}`, {
        x: 50,
        y,
        size: 9.5,
        font: fontRegular,
        color: dark,
      });
    }
    if (input.studio.iban) {
      y -= 14;
      page.drawText(`IBAN: ${input.studio.iban}`, {
        x: 50,
        y,
        size: 9.5,
        font: fontRegular,
        color: dark,
      });
    }
    if (input.studio.bic && !isUk) {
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
    page.drawText(
      isUk
        ? `Призначення: Оплата за фотопослуги за рахунком ${input.invoiceNumber}`
        : `Verwendungszweck: ${input.invoiceNumber}`,
      { x: 50, y, size: 9.5, font: fontRegular, color: muted }
    );
    if (cleanPayUrl) {
      y -= 14;
      const shortUrl = cleanPayUrl.length > 52 ? `${cleanPayUrl.slice(0, 50)}…` : cleanPayUrl;
      page.drawText(
        `${isUk ? "Швидка онлайн-оплата" : "Online-Zahlung"}: ${shortUrl}`,
        { x: 50, y, size: 8.5, font: fontRegular, color: accent }
      );
    }

    // Decide QR payload & caption
    let qrPayload: string | null = null;
    let qrLabel = "";

    if (isUk) {
      if (cleanIban.startsWith("UA") && amountDue > 0) {
        qrPayload = buildNbuQrPayload({
          beneficiary: input.studio.ownerName || input.studio.businessName,
          iban: cleanIban,
          taxId: input.studio.taxId,
          amount: amountDue,
          currency: input.shoot.currency,
          reference: `Оплата за фотопослуги згідно рахунку ${input.invoiceNumber}${
            input.studio.isKleinunternehmer || input.studio.fopGroupNote ? ", без ПДВ" : ""
          }`,
        });
        qrLabel = "НБУ QR (Monobank / Приват24)";
      } else if (cleanPayUrl && amountDue > 0) {
        qrPayload = cleanPayUrl;
        qrLabel = "Онлайн-оплата (Mono / Банка)";
      } else if (cleanIban && input.shoot.currency === "EUR" && amountDue > 0) {
        qrPayload = buildEpcQrPayload({
          bic: input.studio.bic,
          beneficiary: input.studio.ownerName || input.studio.businessName,
          iban: cleanIban,
          amountEur: amountDue,
          reference: `Рахунок ${input.invoiceNumber}`,
        });
        qrLabel = "SEPA QR (EUR)";
      }
    } else if (cleanIban && input.shoot.currency === "EUR" && amountDue > 0) {
      qrPayload = buildEpcQrPayload({
        bic: input.studio.bic,
        beneficiary: input.studio.ownerName || input.studio.businessName,
        iban: cleanIban,
        amountEur: amountDue,
        reference: `Rechnung ${input.invoiceNumber}`,
      });
      qrLabel = "GiroCode (SEPA-QR)";
    } else if (cleanPayUrl && amountDue > 0) {
      qrPayload = cleanPayUrl;
      qrLabel = "Online-Zahlung (QR)";
    }

    if (qrPayload) {
      const qrPng = await QRCode.toBuffer(qrPayload, {
        type: "png",
        width: 140,
        margin: 1,
      });
      const qrImage = await pdfDoc.embedPng(qrPng);
      const qrY = Math.max(76, Math.min(sectionTopY - 96, y - 36));
      page.drawImage(qrImage, {
        x: 430,
        y: qrY,
        width: 110,
        height: 110,
      });
      drawRight(qrLabel, qrY - 12, fontRegular, 8, muted, 540);
      qrYBottom = Math.min(y, qrY - 16);
    } else {
      qrYBottom = y;
    }
  }

  const footerY = Math.max(44, qrYBottom - 26);
  page.drawText(
    isUk
      ? "Дякуємо за довіру та приємну співпрацю!"
      : "Vielen Dank für Ihr Vertrauen und die angenehme Zusammenarbeit!",
    { x: 50, y: footerY, size: 9.5, font: fontRegular, color: muted }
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

export interface GiftCertificatePdfInput {
  code: string;
  language: "uk" | "de" | "en";
  buyerName: string;
  recipientName: string;
  serviceLabel: string;
  amount: number;
  currency: Currency;
  issuedAt: Date;
  expiresAt?: Date | null;
  notes?: string | null;
  publicUrl?: string | null;
  studio: {
    businessName: string;
    ownerName?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    logoUrl?: string | null;
    brandColor?: string | null;
    isDefaultStudio?: boolean;
  };
}

const CERT_COPY: Record<
  "uk" | "de" | "en",
  {
    kicker: string;
    title: string;
    forLabel: string;
    serviceLabel: string;
    valueLabel: string;
    fromLabel: string;
    validUntil: string;
    noExpiry: string;
    codeLabel: string;
    localeTag: string;
  }
> = {
  uk: {
    kicker: "GIFT VOUCHER · ПОДАРУНКОВИЙ СЕРТИФІКАТ",
    title: "Сертифікат на фотозйомку",
    forLabel: "Для кого",
    serviceLabel: "Послуга / Формат",
    valueLabel: "Номінал",
    fromLabel: "Від",
    validUntil: "Дійсний до",
    noExpiry: "Безстроковий",
    codeLabel: "Код сертифіката",
    localeTag: "uk-UA",
  },
  de: {
    kicker: "GESCHENKGUTSCHEIN · GIFT VOUCHER",
    title: "Gutschein für ein Fotoshooting",
    forLabel: "Für",
    serviceLabel: "Leistung / Paket",
    valueLabel: "Wert",
    fromLabel: "Von",
    validUntil: "Gültig bis",
    noExpiry: "Unbegrenzt gültig",
    codeLabel: "Gutscheincode",
    localeTag: "de-DE",
  },
  en: {
    kicker: "GIFT CERTIFICATE · PHOTOGRAPHY",
    title: "Photoshoot Gift Voucher",
    forLabel: "Presented to",
    serviceLabel: "Experience / Package",
    valueLabel: "Value",
    fromLabel: "From",
    validUntil: "Valid until",
    noExpiry: "No expiration",
    codeLabel: "Voucher Code",
    localeTag: "en-US",
  },
};

export async function generateGiftCertificatePdf(
  input: GiftCertificatePdfInput
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const { regular, bold } = await loadFixelFonts();
  const fontRegular = await pdfDoc.embedFont(regular);
  const fontBold = await pdfDoc.embedFont(bold);

  // A5 Landscape: 595 x 420
  const page = pdfDoc.addPage([595, 420]);
  const { width, height } = page.getSize();

  const paper = rgb(0.98, 0.973, 0.96); // #FAF8F5
  const sand = rgb(0.953, 0.902, 0.855); // #F3E6DA
  const cinemaDark = rgb(0.09, 0.075, 0.063); // #171310
  const lightInk = rgb(0.961, 0.945, 0.925); // #F5F1EC
  const mutedLight = rgb(0.71, 0.675, 0.643); // #B5ACA4
  const dark = rgb(0.122, 0.102, 0.09); // #1F1A17
  const muted = rgb(0.42, 0.384, 0.357); // #6B625B
  const border = rgb(0.902, 0.878, 0.851); // #E6E0D9
  const accentText = rgb(0.659, 0.263, 0); // #A84300 (WCAG AA)
  const spark = hexToPdfRgb(input.studio.brandColor || "#FF6600");

  const c = CERT_COPY[input.language];
  const fmtDate = (d?: Date | null) =>
    d
      ? new Intl.DateTimeFormat(c.localeTag, {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        }).format(d)
      : c.noExpiry;

  const formattedValue = new Intl.NumberFormat(c.localeTag, {
    style: "currency",
    currency: input.currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })
    .format(input.amount)
    .replace(/[\u00A0\u202F]/g, " ");

  const sloganMap: Record<"uk" | "de" | "en", string> = {
    uk: "Мистецтво справжніх моментів",
    de: "Die Kunst echter Momente",
    en: "The ART of real moments",
  };

  // Right Cotton Paper Background
  page.drawRectangle({
    x: 0,
    y: 0,
    width,
    height,
    color: paper,
  });

  // Left Dark Cinema Spine (0..180)
  const spineW = 180;
  page.drawRectangle({
    x: 0,
    y: 0,
    width: spineW,
    height,
    color: cinemaDark,
  });

  // 1.5pt Spark Divider Line
  page.drawRectangle({
    x: spineW,
    y: 0,
    width: 1.5,
    height,
    color: spark,
  });

  // Spine Top Brand Mark
  let drawnBrandLogo = false;
  if (
    input.studio.isDefaultStudio ||
    input.studio.businessName.toUpperCase().includes("BARTOSH")
  ) {
    try {
      const darkLogoPath = path.join(
        process.cwd(),
        "public",
        "brand",
        "bartosh-film-logo_dark-bg.png"
      );
      const logoBytes = Buffer.from(await readFile(darkLogoPath));
      const logoImg = await pdfDoc.embedPng(logoBytes);
      const scaled = logoImg.scaleToFit(128, 44);
      page.drawImage(logoImg, {
        x: 26,
        y: height - 28 - scaled.height,
        width: scaled.width,
        height: scaled.height,
      });
      drawnBrandLogo = true;
    } catch {
      drawnBrandLogo = false;
    }
  }
  if (!drawnBrandLogo) {
    page.drawText(input.studio.businessName.toUpperCase().slice(0, 20), {
      x: 26,
      y: height - 48,
      size: 13,
      font: fontBold,
      color: lightInk,
    });
  }

  // Spine Slogan
  page.drawText(sloganMap[input.language], {
    x: 26,
    y: height - 92,
    size: 8.5,
    font: fontRegular,
    color: mutedLight,
  });

  // Spine Center-Bottom Value Showcase
  page.drawText(c.valueLabel.toUpperCase(), {
    x: 26,
    y: 136,
    size: 7.5,
    font: fontBold,
    color: mutedLight,
  });
  page.drawText(formattedValue, {
    x: 26,
    y: 102,
    size: 26,
    font: fontBold,
    color: lightInk,
  });
  page.drawRectangle({
    x: 26,
    y: 90,
    width: 36,
    height: 1.5,
    color: spark,
  });

  // Spine Bottom Code
  page.drawText(c.codeLabel.toUpperCase(), {
    x: 26,
    y: 52,
    size: 7,
    font: fontBold,
    color: mutedLight,
  });
  page.drawText(input.code, {
    x: 26,
    y: 36,
    size: 10.5,
    font: fontBold,
    color: lightInk,
  });

  // Right Panel: Architectural Inner Frame (crisp 0px corners)
  const rx = spineW + 24;
  const rw = width - rx - 24;
  page.drawRectangle({
    x: rx,
    y: 22,
    width: rw,
    height: height - 44,
    borderColor: border,
    borderWidth: 1,
  });

  // Subtle Viewfinder Corner Ticks (top-right & bottom-right)
  const tick = 10;
  page.drawLine({ start: { x: rx + rw - tick, y: height - 22 }, end: { x: rx + rw, y: height - 22 }, thickness: 1.5, color: spark });
  page.drawLine({ start: { x: rx + rw, y: height - 22 - tick }, end: { x: rx + rw, y: height - 22 }, thickness: 1.5, color: spark });
  page.drawLine({ start: { x: rx + rw - tick, y: 22 }, end: { x: rx + rw, y: 22 }, thickness: 1.5, color: spark });
  page.drawLine({ start: { x: rx + rw, y: 22 }, end: { x: rx + rw, y: 22 + tick }, thickness: 1.5, color: spark });

  const cx = rx + 24;
  const cw = rw - 48;
  let y = height - 54;

  // Kicker
  page.drawText(c.kicker, {
    x: cx,
    y,
    size: 8,
    font: fontBold,
    color: accentText,
  });

  // Editorial Title
  y -= 28;
  page.drawText(c.title, {
    x: cx,
    y,
    size: 20,
    font: fontBold,
    color: dark,
  });

  // Sand Tactile Band for Recipient + Service
  y -= 20;
  const bandH = 108;
  const bandY = y - bandH;
  page.drawRectangle({
    x: cx,
    y: bandY,
    width: cw,
    height: bandH,
    color: sand,
  });

  page.drawText(c.forLabel.toUpperCase(), {
    x: cx + 16,
    y: bandY + bandH - 22,
    size: 7.5,
    font: fontBold,
    color: muted,
  });
  page.drawText(input.recipientName.slice(0, 34), {
    x: cx + 16,
    y: bandY + bandH - 44,
    size: 16.5,
    font: fontBold,
    color: dark,
  });

  page.drawText(c.serviceLabel.toUpperCase(), {
    x: cx + 16,
    y: bandY + 34,
    size: 7.5,
    font: fontBold,
    color: muted,
  });
  page.drawText(input.serviceLabel.slice(0, 48), {
    x: cx + 16,
    y: bandY + 15,
    size: 11.5,
    font: fontBold,
    color: dark,
  });

  y = bandY - 18;
  if (input.notes?.trim()) {
    page.drawText(`“${input.notes.trim().slice(0, 65)}”`, {
      x: cx,
      y,
      size: 9,
      font: fontRegular,
      color: muted,
    });
  }

  // QR Code (bottom-right inside frame)
  if (input.publicUrl) {
    try {
      const qrBuf = await QRCode.toBuffer(input.publicUrl, {
        type: "png",
        width: 240,
        margin: 1,
        color: {
          dark: "#1F1A17",
          light: "#FAF8F5",
        },
      });
      const qrImage = await pdfDoc.embedPng(qrBuf);
      const qrSize = 66;
      const qrX = cx + cw - qrSize;
      const qrY = 58;
      page.drawRectangle({
        x: qrX - 3,
        y: qrY - 3,
        width: qrSize + 6,
        height: qrSize + 6,
        borderColor: border,
        borderWidth: 0.75,
        color: paper,
      });
      page.drawImage(qrImage, {
        x: qrX,
        y: qrY,
        width: qrSize,
        height: qrSize,
      });
    } catch {
      // Skip QR if generation fails
    }
  }

  // Bottom Metadata (left of QR)
  page.drawText(`${c.fromLabel}: ${input.buyerName}`, {
    x: cx,
    y: 94,
    size: 9,
    font: fontRegular,
    color: dark,
  });

  page.drawText(`${c.validUntil}: ${fmtDate(input.expiresAt)}`, {
    x: cx,
    y: 78,
    size: 9,
    font: fontBold,
    color: dark,
  });

  const contactFooter = [
    input.studio.ownerName,
    input.studio.phone,
    input.studio.email,
  ]
    .filter(Boolean)
    .join(" · ");
  if (contactFooter) {
    page.drawText(contactFooter.slice(0, 56), {
      x: cx,
      y: 42,
      size: 7.5,
      font: fontRegular,
      color: muted,
    });
  }

  return pdfDoc.save();
}
