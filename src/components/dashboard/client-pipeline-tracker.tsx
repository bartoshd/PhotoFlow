"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Currency, LeadStatus, QuoteStatus, ShootStatus } from "@prisma/client";
import {
  AlertTriangle,
  ArrowUpRight,
  Backpack,
  CalendarClock,
  CheckCircle2,
  CircleDollarSign,
  FileSignature,
  GraduationCap,
  Handshake,
  Images,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { uk } from "@/lib/i18n/uk";
import { cn, formatDateTimeUk, formatDateUk, formatMoney } from "@/lib/utils";
import { LeadStatusBadge, ShootStatusBadge } from "@/components/shared/status-badge";
import { QuickPaidButton } from "@/components/shoots/quick-paid-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type TrackerStageId =
  | "negotiation"
  | "prep"
  | "packing"
  | "selecting"
  | "editing"
  | "payment";

export interface TrackerShootItem {
  id: string;
  title: string;
  shootType: string | null;
  status: ShootStatus;
  clientId: string;
  clientName: string;
  clientCompany: string | null;
  startTimeIso: string;
  deliveryDeadlineIso: string | null;
  paymentDueDateIso: string | null;
  locationName: string | null;
  locationAddress: string | null;
  price: number;
  deposit: number;
  isDepositPaid: boolean;
  isFullyPaid: boolean;
  isTfp: boolean;
  currency: Currency;
  unpaidExtrasTotal: number;
  unpaidExtrasCount: number;
  gearTotal: number;
  gearChecked: number;
  crewTotal: number;
  crewConfirmed: number;
  unpaidCrewCount: number;
  unpaidCrewByCurrency: Partial<Record<Currency, number>>;
  referencesCount: number;
  hasModelRelease: boolean;
  clientPortfolioConsent: boolean;
  proofingTotal: number;
  proofingFavorites: number;
  proofingRetouch: number;
  selectionSubmittedAtIso: string | null;
}

export interface TrackerLeadItem {
  id: string;
  title: string;
  status: LeadStatus;
  clientId: string | null;
  clientName: string | null;
  estimatedPrice: number | null;
  currency: Currency;
  desiredDateIso: string | null;
  stageChangedAtIso: string;
  nextActionAtIso: string | null;
}

export interface TrackerQuoteItem {
  id: string;
  title: string;
  status: QuoteStatus;
  clientId: string | null;
  clientName: string;
  totalAmount: number;
  currency: Currency;
  viewedAtIso: string | null;
  acceptedAtIso: string | null;
  validUntilIso: string | null;
}

export interface TrackerAlbumItem {
  id: string;
  title: string;
  schoolName: string | null;
  className: string | null;
  shootId: string | null;
  clientId: string | null;
  clientName: string | null;
  deadlineIso: string | null;
  studentsTotal: number;
  studentsConfirmed: number;
  studentsInProgress: number;
}

interface NormalizedPipelineRow {
  key: string;
  stage: TrackerStageId;
  primaryTitle: string;
  clientName: string;
  clientId: string | null;
  href: string;
  urgent: boolean;
  urgentLabel?: string;
  sortWeight: number;
  searchBlob: string;
  renderBadges: () => React.ReactNode;
  renderRight: () => React.ReactNode;
}

const STAGE_META: Array<{
  id: TrackerStageId;
  title: string;
  shortTitle: string;
  subtitle: string;
  emptyText: string;
  hrefAll: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "negotiation",
    title: "Узгодження та офери",
    shortTitle: "Узгодження",
    subtitle: "Ліди в роботі та надіслані пропозиції",
    emptyText: "Немає відкритих запитів чи комерційних пропозицій",
    hrefAll: "/leads",
    icon: Handshake,
  },
  {
    id: "prep",
    title: "Підготовка до зйомки",
    shortTitle: "Підготовка",
    subtitle: "Дата, локація, завдаток, референси",
    emptyText: "Немає запланованих зйомок на етапі підготовки",
    hrefAll: "/shoots",
    icon: CalendarClock,
  },
  {
    id: "packing",
    title: "Комплектування зйомки",
    shortTitle: "Комплектування",
    subtitle: "Чек-лист техніки та підтвердження команди",
    emptyText: "Уся техніка зібрана, команда підтверджена",
    hrefAll: "/gear",
    icon: Backpack,
  },
  {
    id: "selecting",
    title: "На відборі у клієнта",
    shortTitle: "На відборі",
    subtitle: "Proofing-галереї та випускні альбоми",
    emptyText: "Зараз жоден клієнт не обирає фотографії",
    hrefAll: "/shoots",
    icon: Images,
  },
  {
    id: "editing",
    title: "В обробці / Ретуш",
    shortTitle: "В обробці",
    subtitle: "Відзнятий матеріал, ретуш та дедлайни здачі",
    emptyText: "Немає зйомок у черзі на обробку чи ретуш",
    hrefAll: "/shoots",
    icon: SlidersHorizontal,
  },
  {
    id: "payment",
    title: "В процесі оплати",
    shortTitle: "Оплата",
    subtitle: "Залишки від клієнтів, доплати та гонорари команді",
    emptyText: "Усі поточні рахунки та гонорари закрито",
    hrefAll: "/finances",
    icon: CircleDollarSign,
  },
];

const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  DRAFT: "Чернетка",
  SENT: "Офер надіслано",
  VIEWED: "Офер переглянуто",
  ACCEPTED: "Офер прийнято",
  DECLINED: "Відхилено",
  EXPIRED: "Прострочено",
};

function diffDaysFromToday(targetIso: string, todayStartMs: number): number {
  const d = new Date(targetIso);
  const targetMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((targetMidnight - todayStartMs) / 86_400_000);
}

export function ClientPipelineTracker({
  shoots,
  leads,
  quotes,
  albums,
  todayStartIso,
}: {
  shoots: TrackerShootItem[];
  leads: TrackerLeadItem[];
  quotes: TrackerQuoteItem[];
  albums: TrackerAlbumItem[];
  todayStartIso: string;
}) {
  const [selectedStage, setSelectedStage] = useState<TrackerStageId | "ALL">("ALL");
  const [onlyUrgent, setOnlyUrgent] = useState(false);
  const [query, setQuery] = useState("");

  const todayStartMs = useMemo(() => {
    const d = new Date(todayStartIso);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }, [todayStartIso]);

  const { rowsByStage, paymentTotalsByCurrency, crewPayablesByCurrency, uniqueActiveClientsCount } =
    useMemo(() => {
      const grouped: Record<TrackerStageId, NormalizedPipelineRow[]> = {
        negotiation: [],
        prep: [],
        packing: [],
        selecting: [],
        editing: [],
        payment: [],
      };

      const receivableTotals: Partial<Record<Currency, number>> = {};
      const crewTotals: Partial<Record<Currency, number>> = {};
      const clientIdentities = new Set<string>();

      const registerClient = (clientId: string | null, clientName: string | null) => {
        if (clientId) clientIdentities.add(`id:${clientId}`);
        else if (clientName) clientIdentities.add(`name:${clientName.trim().toLowerCase()}`);
      };

      // 1. NEGOTIATION: Active Leads & Open Quotes (without linked shoot)
      for (const lead of leads) {
        registerClient(lead.clientId, lead.clientName || lead.title);
        const daysInStage = Math.max(
          0,
          Math.floor((todayStartMs - new Date(lead.stageChangedAtIso).getTime()) / 86_400_000)
        );
        const nextActionDiff = lead.nextActionAtIso
          ? diffDaysFromToday(lead.nextActionAtIso, todayStartMs)
          : null;
        const isStale = daysInStage >= 4;
        const isActionDue = nextActionDiff !== null && nextActionDiff <= 0;
        const urgent = isActionDue || isStale;
        const urgentLabel = isActionDue
          ? "Контакт сьогодні"
          : isStale
            ? `${daysInStage} дн. без руху`
            : undefined;

        const clientDisplay = lead.clientName || "Новий клієнт";

        grouped.negotiation.push({
          key: `lead-${lead.id}`,
          stage: "negotiation",
          primaryTitle: lead.title,
          clientName: clientDisplay,
          clientId: lead.clientId,
          href: "/leads",
          urgent,
          urgentLabel,
          sortWeight: urgent ? 0 : 10 + daysInStage * -1,
          searchBlob: `${lead.title} ${clientDisplay} лід`.toLowerCase(),
          renderBadges: () => (
            <>
              <LeadStatusBadge status={lead.status} />
              {lead.desiredDateIso ? (
                <span className="t-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-muted/50 px-2 py-0.5 text-[11px] text-muted-foreground">
                  Бажана дата: {formatDateUk(new Date(lead.desiredDateIso))}
                </span>
              ) : null}
              {urgentLabel ? (
                <span className="t-num inline-flex items-center gap-1.5 rounded-[4px] border border-amber-700/25 bg-amber-50/60 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF6600]" />
                  {urgentLabel}
                </span>
              ) : null}
            </>
          ),
          renderRight: () =>
            lead.estimatedPrice && lead.estimatedPrice > 0 ? (
              <span className="t-num text-xs font-medium text-foreground">
                ~{formatMoney(lead.estimatedPrice, lead.currency)}
              </span>
            ) : (
              <span className="text-xs text-muted-foreground">Воронка →</span>
            ),
        });
      }

      for (const quote of quotes) {
        registerClient(quote.clientId, quote.clientName);
        const isAccepted = quote.status === "ACCEPTED";
        const isViewed = quote.status === "VIEWED";
        const urgent = isAccepted || isViewed;
        const urgentLabel = isAccepted
          ? "Клієнт прийняв офер — створіть зйомку"
          : isViewed
            ? "Клієнт відкрив офер"
            : undefined;

        grouped.negotiation.push({
          key: `quote-${quote.id}`,
          stage: "negotiation",
          primaryTitle: quote.title,
          clientName: quote.clientName,
          clientId: quote.clientId,
          href: "/offers",
          urgent,
          urgentLabel,
          sortWeight: isAccepted ? -5 : isViewed ? -2 : 5,
          searchBlob: `${quote.title} ${quote.clientName} офер пропозиція`.toLowerCase(),
          renderBadges: () => (
            <>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium",
                  isAccepted
                    ? "border-emerald-700/25 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
                    : isViewed
                      ? "border-[var(--brand-orange-text)]/35 bg-secondary text-[var(--brand-orange-text)]"
                      : "border-border bg-muted/60 text-muted-foreground"
                )}
              >
                {urgent ? <span className="h-1.5 w-1.5 rounded-full bg-[#FF6600]" /> : null}
                {QUOTE_STATUS_LABELS[quote.status]}
              </span>
              {urgentLabel && isAccepted ? (
                <span className="text-[11px] font-medium text-[var(--brand-orange-text)]">
                  Очікує бронювання дати
                </span>
              ) : null}
            </>
          ),
          renderRight: () => (
            <span className="t-num text-xs font-medium text-foreground">
              {formatMoney(quote.totalAmount, quote.currency)}
            </span>
          ),
        });
      }

      // 2-6. SHOOTS across Prep, Packing, Selecting, Editing, Payment
      for (const shoot of shoots) {
        const clientDisplay = shoot.clientCompany
          ? `${shoot.clientName} (${shoot.clientCompany})`
          : shoot.clientName;
        const daysUntilShoot = diffDaysFromToday(shoot.startTimeIso, todayStartMs);

        // Compute financial balances
        const baseRemaining = shoot.isTfp
          ? 0
          : shoot.isFullyPaid
            ? 0
            : Math.max(
                0,
                shoot.price - (shoot.isDepositPaid ? shoot.deposit : 0)
              );
        const totalClientOwes = baseRemaining + shoot.unpaidExtrasTotal;
        const hasDepositUnpaid =
          !shoot.isTfp && !shoot.isFullyPaid && shoot.deposit > 0 && !shoot.isDepositPaid;

        const isActiveOperational =
          shoot.status !== "DELIVERED" ||
          totalClientOwes > 0 ||
          shoot.unpaidCrewCount > 0;
        if (isActiveOperational) {
          registerClient(shoot.clientId, shoot.clientName);
        }

        // STAGE 2: PREP (PLANNED shoots)
        if (shoot.status === "PLANNED") {
          const missingLocation = !shoot.locationName && !shoot.locationAddress;
          const isSoon = daysUntilShoot >= 0 && daysUntilShoot <= 3;
          const urgent = (isSoon && (missingLocation || hasDepositUnpaid)) || daysUntilShoot === 0;
          const urgentLabel =
            daysUntilShoot === 0
              ? "Зйомка сьогодні"
              : daysUntilShoot === 1
                ? "Зйомка завтра"
                : isSoon && missingLocation
                  ? "Не вказано локацію"
                  : isSoon && hasDepositUnpaid
                    ? "Завдаток не сплачено"
                    : undefined;

          grouped.prep.push({
            key: `prep-${shoot.id}`,
            stage: "prep",
            primaryTitle: shoot.title,
            clientName: clientDisplay,
            clientId: shoot.clientId,
            href: `/shoots/${shoot.id}`,
            urgent,
            urgentLabel,
            sortWeight: daysUntilShoot,
            searchBlob: `${shoot.title} ${clientDisplay} ${shoot.locationName ?? ""} підготовка`.toLowerCase(),
            renderBadges: () => (
              <>
                <span
                  className={cn(
                    "t-num inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium",
                    daysUntilShoot <= 1
                      ? "border-[var(--brand-orange-text)]/35 bg-secondary text-[var(--brand-orange-text)]"
                      : "border-border bg-card text-foreground"
                  )}
                >
                  {daysUntilShoot <= 1 ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FF6600]" />
                  ) : null}
                  {formatDateTimeUk(new Date(shoot.startTimeIso))}
                </span>

                {missingLocation ? (
                  <span className="inline-flex items-center gap-1 rounded-[4px] border border-amber-700/25 bg-amber-50/60 px-2 py-0.5 text-[11px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
                    <MapPin className="h-3 w-3" />
                    Без локації
                  </span>
                ) : (
                  <span className="inline-flex max-w-[180px] items-center gap-1 truncate rounded-[4px] border border-border bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span className="truncate">{shoot.locationName || shoot.locationAddress}</span>
                  </span>
                )}

                {shoot.isTfp ? (
                  <span className="rounded-[4px] border border-border bg-muted/50 px-2 py-0.5 text-[11px] text-muted-foreground">
                    TFP
                  </span>
                ) : shoot.isFullyPaid ? (
                  <span className="rounded-[4px] border border-emerald-700/25 bg-emerald-50/60 px-2 py-0.5 text-[11px] text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200">
                    Сплачено повністю
                  </span>
                ) : shoot.deposit > 0 ? (
                  <span
                    className={cn(
                      "t-num rounded-[4px] border px-2 py-0.5 text-[11px]",
                      shoot.isDepositPaid
                        ? "border-emerald-700/25 bg-emerald-50/60 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
                        : "border-amber-700/25 bg-amber-50/60 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200"
                    )}
                  >
                    Завдаток: {shoot.isDepositPaid ? "сплачено" : `очікує ${formatMoney(shoot.deposit, shoot.currency)}`}
                  </span>
                ) : null}

                {shoot.referencesCount > 0 ? (
                  <span className="t-num rounded-[4px] border border-border bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground">
                    Референси: {shoot.referencesCount}
                  </span>
                ) : null}
              </>
            ),
            renderRight: () => (
              <span className="t-num text-xs text-muted-foreground">
                {daysUntilShoot === 0
                  ? "Сьогодні"
                  : daysUntilShoot === 1
                    ? "Завтра"
                    : daysUntilShoot > 1
                      ? `Через ${daysUntilShoot} дн.`
                      : formatDateUk(new Date(shoot.startTimeIso))}
              </span>
            ),
          });

          // STAGE 3: PACKING / EQUIPPING (PLANNED shoots where gear isn't fully packed or empty, or crew isn't confirmed)
          const gearIncomplete = shoot.gearTotal === 0 || shoot.gearChecked < shoot.gearTotal;
          const crewIncomplete = shoot.crewTotal > 0 && shoot.crewConfirmed < shoot.crewTotal;
          const needsPackingAttention = gearIncomplete || crewIncomplete;

          if (needsPackingAttention) {
            const packingUrgent = daysUntilShoot <= 3;
            const packingUrgentLabel =
              daysUntilShoot <= 1
                ? "Зібрати техніку на завтра/сьогодні"
                : packingUrgent
                  ? `Зйомка через ${daysUntilShoot} дн.`
                  : undefined;

            grouped.packing.push({
              key: `pack-${shoot.id}`,
              stage: "packing",
              primaryTitle: shoot.title,
              clientName: clientDisplay,
              clientId: shoot.clientId,
              href: `/shoots/${shoot.id}?tab=production`,
              urgent: packingUrgent,
              urgentLabel: packingUrgentLabel,
              sortWeight: daysUntilShoot,
              searchBlob: `${shoot.title} ${clientDisplay} техніка комплектування команда`.toLowerCase(),
              renderBadges: () => (
                <>
                  {shoot.gearTotal === 0 ? (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium",
                        packingUrgent
                          ? "border-amber-700/25 bg-amber-50/70 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200"
                          : "border-border bg-muted/60 text-muted-foreground"
                      )}
                    >
                      {packingUrgent ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#FF6600]" />
                      ) : (
                        <Backpack className="h-3 w-3" />
                      )}
                      Техніка: список не сформовано
                    </span>
                  ) : (
                    <span
                      className={cn(
                        "t-num inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium",
                        shoot.gearChecked === shoot.gearTotal
                          ? "border-emerald-700/25 bg-emerald-50/60 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
                          : packingUrgent
                            ? "border-[var(--brand-orange-text)]/35 bg-secondary text-[var(--brand-orange-text)]"
                            : "border-border bg-card text-foreground"
                      )}
                    >
                      <Backpack className="h-3 w-3" />
                      Техніка: {shoot.gearChecked}/{shoot.gearTotal} зібрано
                    </span>
                  )}

                  {shoot.crewTotal > 0 ? (
                    <span
                      className={cn(
                        "t-num inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium",
                        shoot.crewConfirmed === shoot.crewTotal
                          ? "border-emerald-700/25 bg-emerald-50/60 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
                          : "border-amber-700/25 bg-amber-50/60 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200"
                      )}
                    >
                      <Users className="h-3 w-3" />
                      Команда: {shoot.crewConfirmed}/{shoot.crewTotal} підтв.
                    </span>
                  ) : null}

                  <span className="t-num text-[11px] text-muted-foreground">
                    {formatDateUk(new Date(shoot.startTimeIso))}
                  </span>
                </>
              ),
              renderRight: () => (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-orange-text)]">
                  <span>Зібрати</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              ),
            });
          }
        }

        // STAGE 4: SELECTING (Client Proofing Selection)
        if (shoot.status === "SELECTING") {
          const selectionDone = Boolean(shoot.selectionSubmittedAtIso);
          grouped.selecting.push({
            key: `select-${shoot.id}`,
            stage: "selecting",
            primaryTitle: shoot.title,
            clientName: clientDisplay,
            clientId: shoot.clientId,
            href: `/shoots/${shoot.id}?tab=docs`,
            urgent: selectionDone,
            urgentLabel: selectionDone ? "Відбір завершено — готово до обробки" : undefined,
            sortWeight: selectionDone ? -10 : 5,
            searchBlob: `${shoot.title} ${clientDisplay} відбір галерея proofing`.toLowerCase(),
            renderBadges: () => (
              <>
                {selectionDone ? (
                  <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--brand-orange-text)]/35 bg-secondary px-2 py-0.5 text-[11px] font-medium text-[var(--brand-orange-text)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FF6600]" />
                    Клієнт надіслав відбір
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-amber-700/25 bg-amber-50/60 px-2 py-0.5 text-[11px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
                    Очікуємо вибір клієнта
                  </span>
                )}

                <span className="t-num rounded-[4px] border border-border bg-muted/50 px-2 py-0.5 text-[11px] text-foreground">
                  На ретуш: {shoot.proofingRetouch} · Обрані: {shoot.proofingFavorites} / {shoot.proofingTotal}
                </span>
              </>
            ),
            renderRight: () => (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <span>Галерея</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            ),
          });
        }

        // STAGE 5: EDITING / POST-PRODUCTION (SHOT or EDITING)
        if (shoot.status === "SHOT" || shoot.status === "EDITING") {
          const deadlineDiff = shoot.deliveryDeadlineIso
            ? diffDaysFromToday(shoot.deliveryDeadlineIso, todayStartMs)
            : null;
          const isOverdue = deadlineDiff !== null && deadlineDiff < 0;
          const isDueSoon = deadlineDiff !== null && deadlineDiff >= 0 && deadlineDiff <= 3;
          const missingConsentAndRelease =
            !shoot.hasModelRelease && !shoot.clientPortfolioConsent;

          const urgent = isOverdue || isDueSoon;
          const urgentLabel = isOverdue
            ? `Прострочено на ${Math.abs(deadlineDiff!)} дн.`
            : isDueSoon
              ? deadlineDiff === 0
                ? "Здача сьогодні"
                : `До здачі ${deadlineDiff} дн.`
              : undefined;

          grouped.editing.push({
            key: `edit-${shoot.id}`,
            stage: "editing",
            primaryTitle: shoot.title,
            clientName: clientDisplay,
            clientId: shoot.clientId,
            href: `/shoots/${shoot.id}`,
            urgent,
            urgentLabel,
            sortWeight: deadlineDiff !== null ? deadlineDiff : 50,
            searchBlob: `${shoot.title} ${clientDisplay} обробка ретуш відзнято`.toLowerCase(),
            renderBadges: () => (
              <>
                <ShootStatusBadge status={shoot.status} />
                {shoot.proofingRetouch > 0 || shoot.proofingFavorites > 0 ? (
                  <span className="t-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-muted/50 px-2 py-0.5 text-[11px] text-foreground">
                    <Sparkles className="h-3 w-3 text-[var(--brand-orange-text)]" />
                    Ретуш: {shoot.proofingRetouch || shoot.proofingFavorites} фото
                  </span>
                ) : shoot.proofingTotal === 0 && shoot.status === "SHOT" ? (
                  <span className="rounded-[4px] border border-border bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground">
                    Очікує завантаження відбору / ретуші
                  </span>
                ) : null}

                {missingConsentAndRelease ? (
                  <span
                    title="Немає підписаного Model Release або дозволу на портфоліо"
                    className="inline-flex items-center gap-1 rounded-[4px] border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground"
                  >
                    <FileSignature className="h-3 w-3" />
                    Без релізу
                  </span>
                ) : null}
              </>
            ),
            renderRight: () => {
              if (deadlineDiff === null) {
                return (
                  <span className="text-xs text-muted-foreground">Без дедлайну</span>
                );
              }
              return (
                <span
                  className={cn(
                    "t-num inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-xs font-medium",
                    isOverdue
                      ? "border-rose-700/25 bg-rose-50/70 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200"
                      : isDueSoon
                        ? "border-amber-700/25 bg-amber-50/70 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200"
                        : "border-border bg-muted/50 text-muted-foreground"
                  )}
                >
                  {isOverdue ? (
                    <>
                      <AlertTriangle className="h-3 w-3" />
                      {uk.dashboard.overdue} ({Math.abs(deadlineDiff)} дн.)
                    </>
                  ) : deadlineDiff === 0 ? (
                    "Здача сьогодні"
                  ) : (
                    uk.dashboard.daysLeft(deadlineDiff)
                  )}
                </span>
              );
            },
          });
        }

        // STAGE 6A: CLIENT RECEIVABLES (Payment in progress)
        if (!shoot.isTfp && totalClientOwes > 0) {
          receivableTotals[shoot.currency] =
            (receivableTotals[shoot.currency] ?? 0) + totalClientOwes;

          const dueDiff = shoot.paymentDueDateIso
            ? diffDaysFromToday(shoot.paymentDueDateIso, todayStartMs)
            : null;
          const isPaymentOverdue = dueDiff !== null && dueDiff < 0;
          const isDeliveredUnpaid = shoot.status === "DELIVERED";
          const isPastShootUnpaid = daysUntilShoot < 0;

          const urgent = isPaymentOverdue || isDeliveredUnpaid;
          const urgentLabel = isPaymentOverdue
            ? "Оплата прострочена"
            : isDeliveredUnpaid
              ? "Матеріал здано — очікує оплати"
              : undefined;

          grouped.payment.push({
            key: `pay-client-${shoot.id}`,
            stage: "payment",
            primaryTitle: shoot.title,
            clientName: clientDisplay,
            clientId: shoot.clientId,
            href: `/shoots/${shoot.id}?tab=finances`,
            urgent,
            urgentLabel,
            sortWeight: isPaymentOverdue ? -20 : isDeliveredUnpaid ? -15 : isPastShootUnpaid ? -5 : 10,
            searchBlob: `${shoot.title} ${clientDisplay} оплата борг залишок завдаток`.toLowerCase(),
            renderBadges: () => (
              <>
                <ShootStatusBadge status={shoot.status} />
                {hasDepositUnpaid ? (
                  <span className="t-num rounded-[4px] border border-amber-700/25 bg-amber-50/60 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
                    Завдаток {formatMoney(shoot.deposit, shoot.currency)} не сплачено
                  </span>
                ) : null}
                {shoot.unpaidExtrasCount > 0 ? (
                  <span className="t-num rounded-[4px] border border-border bg-muted/60 px-2 py-0.5 text-[11px] text-foreground">
                    +{shoot.unpaidExtrasCount} допл. ({formatMoney(shoot.unpaidExtrasTotal, shoot.currency)})
                  </span>
                ) : null}
                {isPaymentOverdue ? (
                  <span className="inline-flex items-center gap-1 rounded-[4px] border border-rose-700/25 bg-rose-50/70 px-2 py-0.5 text-[11px] font-medium text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200">
                    <AlertTriangle className="h-3 w-3" />
                    Прострочено рахунок
                  </span>
                ) : isDeliveredUnpaid ? (
                  <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--brand-orange-text)]/35 bg-secondary px-2 py-0.5 text-[11px] font-medium text-[var(--brand-orange-text)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FF6600]" />
                    Здано без повної оплати
                  </span>
                ) : null}
              </>
            ),
            renderRight: () => (
              <div className="flex flex-wrap items-center justify-end gap-2">
                <span className="t-num text-sm font-medium text-foreground">
                  {formatMoney(totalClientOwes, shoot.currency)}
                </span>
                {!shoot.isFullyPaid && shoot.price > 0 ? (
                  <QuickPaidButton
                    shootId={shoot.id}
                    isFullyPaid={shoot.isFullyPaid}
                    isTfp={shoot.isTfp}
                    price={shoot.price}
                  />
                ) : null}
              </div>
            ),
          });
        }

        // STAGE 6B: CREW PAYABLES (Unpaid contractor fees on shoots)
        if (shoot.unpaidCrewCount > 0) {
          for (const [cur, amt] of Object.entries(shoot.unpaidCrewByCurrency) as Array<
            [Currency, number]
          >) {
            if (amt > 0) {
              crewTotals[cur] = (crewTotals[cur] ?? 0) + amt;
            }
          }
          const isCompletedShoot = shoot.status !== "PLANNED";
          const crewAmountsLabel = (
            Object.entries(shoot.unpaidCrewByCurrency) as Array<[Currency, number]>
          )
            .filter(([, amt]) => amt > 0)
            .map(([cur, amt]) => formatMoney(amt, cur))
            .join(" + ");

          grouped.payment.push({
            key: `pay-crew-${shoot.id}`,
            stage: "payment",
            primaryTitle: `${shoot.title} — виплата команді`,
            clientName: clientDisplay,
            clientId: shoot.clientId,
            href: `/shoots/${shoot.id}?tab=production`,
            urgent: isCompletedShoot,
            urgentLabel: isCompletedShoot ? "Гонорар команді після зйомки" : undefined,
            sortWeight: isCompletedShoot ? -2 : 20,
            searchBlob: `${shoot.title} ${clientDisplay} команда гонорар підрядник оплата`.toLowerCase(),
            renderBadges: () => (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-border bg-secondary/60 px-2 py-0.5 text-[11px] font-medium text-foreground">
                  <Users className="h-3 w-3 text-[var(--brand-orange-text)]" />
                  Команді ({shoot.unpaidCrewCount} підрядн.)
                </span>
                <ShootStatusBadge status={shoot.status} />
              </>
            ),
            renderRight: () => (
              <span className="t-num text-xs font-medium text-rose-700 dark:text-rose-400">
                −{crewAmountsLabel}
              </span>
            ),
          });
        }
      }

      // STAGE 4B: GRADUATION ALBUM PROJECTS IN SELECTION
      for (const album of albums) {
        if (album.studentsTotal > 0 && album.studentsConfirmed >= album.studentsTotal) {
          continue;
        }
        registerClient(album.clientId, album.clientName || album.schoolName || album.title);
        const deadlineDiff = album.deadlineIso
          ? diffDaysFromToday(album.deadlineIso, todayStartMs)
          : null;
        const isOverdue = deadlineDiff !== null && deadlineDiff < 0;
        const isSoon = deadlineDiff !== null && deadlineDiff >= 0 && deadlineDiff <= 3;
        const urgent = isOverdue || isSoon;
        const schoolLabel = [album.schoolName, album.className].filter(Boolean).join(" · ");
        const clientDisplay = album.clientName || schoolLabel || "Випускний проєкт";

        grouped.selecting.push({
          key: `album-${album.id}`,
          stage: "selecting",
          primaryTitle: album.title,
          clientName: clientDisplay,
          clientId: album.clientId,
          href: `/albums/${album.id}`,
          urgent,
          urgentLabel: isOverdue
            ? "Дедлайн вибору альбому минув"
            : isSoon
              ? `Дедлайн альбому через ${deadlineDiff} дн.`
              : undefined,
          sortWeight: urgent ? -8 : 8,
          searchBlob: `${album.title} ${clientDisplay} ${schoolLabel} випускний альбом відбір`.toLowerCase(),
          renderBadges: () => (
            <>
              <span className="t-num inline-flex items-center gap-1.5 rounded-[4px] border border-border bg-secondary/60 px-2 py-0.5 text-[11px] font-medium text-foreground">
                <GraduationCap className="h-3.5 w-3.5 text-[var(--brand-orange-text)]" />
                Альбом: {album.studentsConfirmed}/{album.studentsTotal} учнів підтв.
              </span>
              {album.deadlineIso ? (
                <span
                  className={cn(
                    "t-num rounded-[4px] border px-2 py-0.5 text-[11px]",
                    isOverdue
                      ? "border-rose-700/25 bg-rose-50/60 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200"
                      : "border-border bg-muted/40 text-muted-foreground"
                  )}
                >
                  Дедлайн: {formatDateUk(new Date(album.deadlineIso))}
                </span>
              ) : null}
            </>
          ),
          renderRight: () => (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <span>Клас</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          ),
        });
      }

      for (const stageId of Object.keys(grouped) as TrackerStageId[]) {
        grouped[stageId].sort((a, b) => a.sortWeight - b.sortWeight);
      }

      return {
        rowsByStage: grouped,
        paymentTotalsByCurrency: receivableTotals,
        crewPayablesByCurrency: crewTotals,
        uniqueActiveClientsCount: clientIdentities.size,
      };
    }, [shoots, leads, quotes, albums, todayStartMs]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredByStage = useMemo(() => {
    const out: Record<TrackerStageId, NormalizedPipelineRow[]> = {
      negotiation: [],
      prep: [],
      packing: [],
      selecting: [],
      editing: [],
      payment: [],
    };
    for (const meta of STAGE_META) {
      out[meta.id] = rowsByStage[meta.id].filter((row) => {
        if (onlyUrgent && !row.urgent) return false;
        if (normalizedQuery && !row.searchBlob.includes(normalizedQuery)) return false;
        return true;
      });
    }
    return out;
  }, [rowsByStage, onlyUrgent, normalizedQuery]);

  const totalUrgentCount = useMemo(
    () =>
      STAGE_META.reduce(
        (acc, s) => acc + rowsByStage[s.id].filter((r) => r.urgent).length,
        0
      ),
    [rowsByStage]
  );

  const totalItemsCount = useMemo(
    () => STAGE_META.reduce((acc, s) => acc + rowsByStage[s.id].length, 0),
    [rowsByStage]
  );

  const receivableSummaryLabel = useMemo(() => {
    const parts = (Object.entries(paymentTotalsByCurrency) as Array<[Currency, number]>)
      .filter(([, amount]) => amount > 0)
      .map(([cur, amount]) => formatMoney(amount, cur));
    return parts.length > 0 ? parts.join(" · ") : null;
  }, [paymentTotalsByCurrency]);

  const crewPayableSummaryLabel = useMemo(() => {
    const parts = (Object.entries(crewPayablesByCurrency) as Array<[Currency, number]>)
      .filter(([, amount]) => amount > 0)
      .map(([cur, amount]) => formatMoney(amount, cur));
    return parts.length > 0 ? parts.join(" · ") : null;
  }, [crewPayablesByCurrency]);

  const visibleStages =
    selectedStage === "ALL"
      ? STAGE_META
      : STAGE_META.filter((s) => s.id === selectedStage);

  const isFilteredView =
    selectedStage !== "ALL" || onlyUrgent || normalizedQuery.length > 0;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="space-y-4 border-b bg-muted/20 pb-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="t-label text-[11px] text-[var(--brand-orange-text)]">
                Операційний контроль
              </span>
              <span className="t-num rounded-[4px] border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground">
                Активних клієнтів у роботі: <strong className="font-medium text-foreground">{uniqueActiveClientsCount}</strong>
              </span>
              {receivableSummaryLabel ? (
                <span className="t-num rounded-[4px] border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground">
                  Очікується від клієнтів:{" "}
                  <strong className="font-medium text-foreground">{receivableSummaryLabel}</strong>
                </span>
              ) : null}
              {crewPayableSummaryLabel ? (
                <span className="t-num rounded-[4px] border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground">
                  Виплати команді:{" "}
                  <strong className="font-medium text-rose-700 dark:text-rose-400">
                    {crewPayableSummaryLabel}
                  </strong>
                </span>
              ) : null}
            </div>
            <CardTitle className="text-base font-semibold sm:text-lg">
              Статус поточних клієнтів за етапами роботи
            </CardTitle>
          </div>

          {/* Controls: All / Urgent / Search */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedStage("ALL");
                setOnlyUrgent(false);
              }}
              className={cn(
                "inline-flex h-8 items-center rounded-[4px] border px-2.5 text-xs font-medium transition-colors",
                selectedStage === "ALL" && !onlyUrgent
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-foreground hover:border-foreground/30"
              )}
            >
              Усі етапи
            </button>

            <button
              type="button"
              onClick={() => setOnlyUrgent((prev) => !prev)}
              className={cn(
                "t-num inline-flex h-8 items-center gap-1.5 rounded-[4px] border px-2.5 text-xs font-medium transition-colors",
                onlyUrgent
                  ? "border-[var(--brand-orange-text)] bg-secondary text-[var(--brand-orange-text)]"
                  : "border-border bg-card text-foreground hover:border-[var(--brand-orange-text)]/50"
              )}
            >
              {totalUrgentCount > 0 ? (
                <span className="h-1.5 w-1.5 rounded-full bg-[#FF6600]" />
              ) : null}
              <span>Потребують уваги ({totalUrgentCount})</span>
            </button>

            <div className="relative min-w-[190px] flex-1 sm:w-56 sm:flex-initial">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Клієнт або зйомка…"
                className="h-8 w-full rounded-[4px] border border-border bg-card pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Очистити пошук"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* 6 Interactive Stage Summary Tiles */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {STAGE_META.map((stage) => {
            const Icon = stage.icon;
            const stageRows = rowsByStage[stage.id];
            const urgentCount = stageRows.filter((r) => r.urgent).length;
            const isActive = selectedStage === stage.id;

            return (
              <button
                key={stage.id}
                type="button"
                onClick={() =>
                  setSelectedStage((cur) => (cur === stage.id ? "ALL" : stage.id))
                }
                className={cn(
                  "group relative flex flex-col justify-between overflow-hidden rounded-[6px] border p-3 text-left transition-all",
                  isActive
                    ? "border-[var(--brand-orange-text)]/50 bg-secondary/70"
                    : "border-border bg-card hover:border-foreground/25 hover:bg-muted/40"
                )}
              >
                {isActive ? (
                  <span className="absolute inset-x-0 top-0 h-[2px] bg-[#FF6600]" />
                ) : null}

                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 text-xs font-medium",
                      isActive
                        ? "text-[var(--brand-orange-text)]"
                        : "text-muted-foreground group-hover:text-foreground"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{stage.shortTitle}</span>
                  </span>

                  {urgentCount > 0 ? (
                    <span
                      title={`Потребують уваги: ${urgentCount}`}
                      className="t-num inline-flex items-center gap-1 rounded-[4px] border border-[var(--brand-orange-text)]/30 bg-card px-1.5 py-0.5 text-[10px] font-medium text-[var(--brand-orange-text)]"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[#FF6600]" />
                      {urgentCount}
                    </span>
                  ) : null}
                </div>

                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="t-num text-2xl font-medium tracking-tight text-foreground">
                    {stageRows.length}
                  </span>
                  {stage.id === "payment" && receivableSummaryLabel ? (
                    <span className="t-num truncate text-[11px] font-medium text-muted-foreground">
                      {receivableSummaryLabel}
                    </span>
                  ) : (
                    <span className="truncate text-[11px] text-muted-foreground">
                      {stageRows.length === 0 ? "чисто" : "в роботі"}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="p-4">
        {totalItemsCount === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
            <p className="text-sm font-medium">Усі поточні процеси закрито</p>
            <p className="text-xs text-muted-foreground">
              Нові ліди, заплановані зйомки, комплектування техніки, обробка та відкриті оплати зʼявляться тут автоматично.
            </p>
          </div>
        ) : (
          <div
            className={cn(
              "grid gap-4",
              selectedStage === "ALL" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
            )}
          >
            {visibleStages.map((stage) => {
              const Icon = stage.icon;
              const items = filteredByStage[stage.id];

              // When urgent filter or search is active in ALL mode, hide empty stage boxes to reduce noise
              if (
                selectedStage === "ALL" &&
                (onlyUrgent || normalizedQuery.length > 0) &&
                items.length === 0
              ) {
                return null;
              }

              const previewLimit = isFilteredView ? items.length : 4;
              const displayedItems = items.slice(0, previewLimit);
              const hiddenCount = items.length - displayedItems.length;

              return (
                <div
                  key={stage.id}
                  className="flex flex-col rounded-[6px] border border-border bg-background/50"
                >
                  <div className="flex items-center justify-between gap-2 border-b px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0 text-[var(--brand-orange-text)]" />
                        <h3 className="truncate text-sm font-semibold">{stage.title}</h3>
                        <span className="t-num rounded-[4px] border border-border bg-muted/60 px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                          {items.length}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {stage.subtitle}
                      </p>
                    </div>

                    <Link
                      href={stage.hrefAll}
                      className="shrink-0 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Усі →
                    </Link>
                  </div>

                  {displayedItems.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center px-4 py-6 text-center text-xs text-muted-foreground">
                      {stage.emptyText}
                    </div>
                  ) : (
                    <div className="divide-y divide-border">
                      {displayedItems.map((row) => (
                        <div
                          key={row.key}
                          className="group relative flex flex-col gap-2 px-3.5 py-3 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <Link
                                href={row.href}
                                className="truncate text-sm font-medium text-foreground hover:text-[var(--brand-orange-text)] hover:underline"
                              >
                                {row.primaryTitle}
                              </Link>
                              <span className="text-xs text-muted-foreground">·</span>
                              {row.clientId ? (
                                <Link
                                  href={`/clients/${row.clientId}`}
                                  className="truncate text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                                >
                                  {row.clientName}
                                </Link>
                              ) : (
                                <span className="truncate text-xs text-muted-foreground">
                                  {row.clientName}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {row.renderBadges()}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                            {row.renderRight()}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {hiddenCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => setSelectedStage(stage.id)}
                      className="border-t px-3.5 py-2 text-left text-xs font-medium text-[var(--brand-orange-text)] transition-colors hover:bg-secondary/50"
                    >
                      Показати ще +{hiddenCount} у розділі «{stage.shortTitle}» →
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}

        {selectedStage === "ALL" &&
        (onlyUrgent || normalizedQuery.length > 0) &&
        STAGE_META.every((s) => filteredByStage[s.id].length === 0) ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            За обраним фільтром нічого не знайдено.{" "}
            <button
              type="button"
              onClick={() => {
                setOnlyUrgent(false);
                setQuery("");
              }}
              className="font-medium text-[var(--brand-orange-text)] underline"
            >
              Скинути фільтри
            </button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
