export type FopGroupCode =
  | "NONE"
  | "GROUP_1"
  | "GROUP_2"
  | "GROUP_3_5"
  | "GROUP_3_3";

export const FOP_GROUP_LABELS: Record<FopGroupCode, string> = {
  NONE: "Не вказано (вимкнути калькулятор ФОП)",
  GROUP_1: "ФОП 1 група (10% ПМ + ВЗ + ЄСВ)",
  GROUP_2: "ФОП 2 група (20% МЗП + ВЗ + ЄСВ)",
  GROUP_3_5: "ФОП 3 група (5% ЄП + 1% ВЗ + ЄСВ)",
  GROUP_3_3: "ФОП 3 група + ПДВ (3% ЄП + 1% ВЗ + ЄСВ)",
};

// 2026 Ukrainian statutory baseline estimates (UAH/month):
// Minimum wage ~8647 UAH, Subsistence minimum ~3328 UAH, ESV 22% ~1902.34 UAH
const FOP_GROUP_1_EP_UAH = 332.8;
const FOP_GROUP_2_EP_UAH = 1729.4;
const FOP_FIXED_VZ_UAH = 864.7;
const FOP_MONTHLY_ESV_UAH = 1902.34;

export interface FopTaxEstimate {
  group: FopGroupCode;
  groupLabel: string;
  incomeUah: number;
  singleTaxUah: number;
  militaryLevyUah: number;
  esvUah: number;
  totalReserveUah: number;
}

export function calculateFopTaxReserve(params: {
  group: string | null | undefined;
  includeEsv: boolean;
  monthlyIncomeUah: number;
}): FopTaxEstimate | null {
  const g = (params.group || "NONE") as FopGroupCode;
  if (g === "NONE" || !(g in FOP_GROUP_LABELS)) return null;

  const incomeUah = Math.max(0, params.monthlyIncomeUah);
  let singleTaxUah = 0;
  let militaryLevyUah = 0;

  if (g === "GROUP_1") {
    singleTaxUah = FOP_GROUP_1_EP_UAH;
    militaryLevyUah = FOP_FIXED_VZ_UAH;
  } else if (g === "GROUP_2") {
    singleTaxUah = FOP_GROUP_2_EP_UAH;
    militaryLevyUah = FOP_FIXED_VZ_UAH;
  } else if (g === "GROUP_3_5") {
    singleTaxUah = Math.round(incomeUah * 0.05 * 100) / 100;
    militaryLevyUah = Math.round(incomeUah * 0.01 * 100) / 100;
  } else if (g === "GROUP_3_3") {
    singleTaxUah = Math.round(incomeUah * 0.03 * 100) / 100;
    militaryLevyUah = Math.round(incomeUah * 0.01 * 100) / 100;
  }

  const esvUah = params.includeEsv ? FOP_MONTHLY_ESV_UAH : 0;
  const totalReserveUah =
    Math.round((singleTaxUah + militaryLevyUah + esvUah) * 100) / 100;

  return {
    group: g,
    groupLabel: FOP_GROUP_LABELS[g],
    incomeUah,
    singleTaxUah,
    militaryLevyUah,
    esvUah,
    totalReserveUah,
  };
}

// Germany § 19 UStG Kleinunternehmerregelung (2025/2026 threshold: 25,000 EUR prior/current year)
export const KLEINUNTERNEHMER_ANNUAL_LIMIT_EUR = 25000;

export interface KleinunternehmerProgress {
  year: number;
  revenueEur: number;
  limitEur: number;
  percent: number;
  remainingEur: number;
  status: "OK" | "WARNING" | "EXCEEDED";
}

export function calculateKleinunternehmerProgress(
  year: number,
  revenueEur: number
): KleinunternehmerProgress {
  const safeRev = Math.max(0, revenueEur);
  const pct = Math.round((safeRev / KLEINUNTERNEHMER_ANNUAL_LIMIT_EUR) * 1000) / 10;
  const remainingEur = Math.max(0, KLEINUNTERNEHMER_ANNUAL_LIMIT_EUR - safeRev);
  const status =
    safeRev >= KLEINUNTERNEHMER_ANNUAL_LIMIT_EUR
      ? "EXCEEDED"
      : pct >= 80
        ? "WARNING"
        : "OK";

  return {
    year,
    revenueEur: safeRev,
    limitEur: KLEINUNTERNEHMER_ANNUAL_LIMIT_EUR,
    percent: Math.min(100, pct),
    remainingEur,
    status,
  };
}
