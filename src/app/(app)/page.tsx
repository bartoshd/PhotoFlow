import Link from "next/link";
import type { Currency } from "@prisma/client";
import {
  AlertTriangle,
  ArrowRight,
  Cake,
  Calendar,
  Clock,
  KanbanSquare,
  MapPin,
  PhoneCall,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { db } from "@/lib/db";
import { uk } from "@/lib/i18n/uk";
import { requireAdminSession } from "@/lib/server-auth";
import { autoAdvancePastPlannedShoots } from "@/lib/shoot-lifecycle";
import { getStudioTimezone } from "@/lib/studio-timezone";
import { getZonedYmd, makeZonedDate } from "@/lib/timezone";
import { cn, formatDateTimeUk, formatDateUk, formatMoney } from "@/lib/utils";
import { ShootStatusBadge, LeadStatusBadge } from "@/components/shared/status-badge";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { DashboardQuickActions } from "@/components/dashboard/dashboard-quick-actions";
import {
  ClientPipelineTracker,
  type TrackerAlbumItem,
  type TrackerLeadItem,
  type TrackerQuoteItem,
  type TrackerShootItem,
} from "@/components/dashboard/client-pipeline-tracker";
import { QuickPaidButton } from "@/components/shoots/quick-paid-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

const CURRENCIES: Currency[] = ["EUR", "UAH", "USD"];

export default async function DashboardPage() {
  const session = await requireAdminSession();
  const studioId = session.studioId;
  await autoAdvancePastPlannedShoots(studioId);
  const studioTz = await getStudioTimezone(studioId);
  const now = new Date();
  const todayYmd = getZonedYmd(now, studioTz);
  const todayStart = makeZonedDate(todayYmd.year, todayYmd.month, todayYmd.day, 0, 0, studioTz);
  const monthStart = makeZonedDate(todayYmd.year, todayYmd.month, 1, 0, 0, studioTz);
  const nextMonthYmd =
    todayYmd.month === 12
      ? { year: todayYmd.year + 1, month: 1, day: 1 }
      : { year: todayYmd.year, month: todayYmd.month + 1, day: 1 };
  const nextMonthStart = makeZonedDate(nextMonthYmd.year, nextMonthYmd.month, 1, 0, 0, studioTz);
  const monthEnd = new Date(nextMonthStart.getTime() - 1);

  const [
    monthShoots,
    monthExpenses,
    upcomingShoots,
    activeDeadlines,
    activeLeadsCount,
    clients,
    leadFollowUps,
    clientFollowUps,
    birthdayClients,
    studioSettings,
    trackerShootsRaw,
    trackerLeadsRaw,
    trackerQuotesRaw,
    trackerAlbumsRaw,
  ] = await Promise.all([
    db.shoot.findMany({
      where: {
        studioId,
        startTime: { gte: monthStart, lte: monthEnd },
        status: { not: "CANCELLED" },
      },
      select: {
        price: true,
        currency: true,
        crew: { select: { fee: true, currency: true } },
      },
    }),
    db.expense.findMany({
      where: {
        studioId,
        date: { gte: monthStart, lte: monthEnd },
      },
      select: { amount: true, currency: true },
    }),
    db.shoot.findMany({
      where: {
        studioId,
        startTime: { gte: todayStart },
        status: { not: "CANCELLED" },
      },
      include: { client: { select: { name: true, companyName: true } } },
      orderBy: { startTime: "asc" },
      take: 6,
    }),
    db.shoot.findMany({
      where: {
        studioId,
        deliveryDeadline: { not: null },
        status: { in: ["PLANNED", "SHOT", "SELECTING", "EDITING"] },
      },
      include: { client: { select: { name: true } } },
      orderBy: { deliveryDeadline: "asc" },
      take: 8,
    }),
    db.lead.count({
      where: {
        studioId,
        status: { notIn: ["COMPLETED", "LOST"] },
      },
    }),
    db.client.findMany({
      where: { studioId },
      select: { id: true, name: true, companyName: true },
      orderBy: { name: "asc" },
    }),
    db.lead.findMany({
      where: {
        studioId,
        nextActionAt: { not: null },
        status: { notIn: ["COMPLETED", "LOST"] },
      },
      include: { client: { select: { name: true } } },
      orderBy: { nextActionAt: "asc" },
      take: 6,
    }),
    db.client.findMany({
      where: {
        studioId,
        followUpAt: {
          not: null,
          lte: new Date(todayStart.getTime() + 7 * 86_400_000),
        },
      },
      select: {
        id: true,
        name: true,
        followUpAt: true,
        followUpNote: true,
        phone: true,
      },
      orderBy: { followUpAt: "asc" },
      take: 6,
    }),
    db.client.findMany({
      where: {
        studioId,
        birthDate: { not: null },
      },
      select: {
        id: true,
        name: true,
        birthDate: true,
        phone: true,
      },
    }),
    db.studioSettings.findUnique({
      where: { studioId },
      select: { monthlyGoal: true, monthlyGoalCurrency: true },
    }),
    db.shoot.findMany({
      where: {
        studioId,
        status: { not: "CANCELLED" },
        OR: [
          { status: { in: ["PLANNED", "SHOT", "SELECTING", "EDITING"] } },
          { isTfp: false, isFullyPaid: false, price: { gt: 0 } },
          { extras: { some: { isPaid: false } } },
          { crew: { some: { isPaid: false, fee: { gt: 0 } } } },
        ],
      },
      select: {
        id: true,
        title: true,
        shootType: true,
        status: true,
        clientId: true,
        startTime: true,
        deliveryDeadline: true,
        paymentDueDate: true,
        locationName: true,
        locationAddress: true,
        price: true,
        deposit: true,
        isDepositPaid: true,
        isFullyPaid: true,
        isTfp: true,
        currency: true,
        gallerySelectionSubmittedAt: true,
        client: {
          select: {
            name: true,
            companyName: true,
            portfolioConsent: true,
          },
        },
        gearItems: {
          select: { isChecked: true },
        },
        crew: {
          select: {
            isConfirmed: true,
            isPaid: true,
            fee: true,
            currency: true,
          },
        },
        extras: {
          select: {
            amount: true,
            isPaid: true,
          },
        },
        modelRelease: {
          select: { id: true },
        },
        proofingImages: {
          select: {
            isFavorite: true,
            tags: true,
          },
        },
        _count: {
          select: { references: true },
        },
      },
      orderBy: { startTime: "asc" },
    }),
    db.lead.findMany({
      where: {
        studioId,
        status: { notIn: ["BOOKED", "COMPLETED", "LOST"] },
      },
      select: {
        id: true,
        title: true,
        status: true,
        clientId: true,
        estimatedPrice: true,
        currency: true,
        desiredDate: true,
        stageChangedAt: true,
        nextActionAt: true,
        client: { select: { name: true, companyName: true } },
        shoot: { select: { id: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    db.quote.findMany({
      where: {
        studioId,
        status: { in: ["SENT", "VIEWED", "ACCEPTED"] },
      },
      select: {
        id: true,
        title: true,
        status: true,
        clientId: true,
        clientName: true,
        totalAmount: true,
        currency: true,
        viewedAt: true,
        acceptedAt: true,
        validUntil: true,
        lead: {
          select: {
            shoot: { select: { id: true } },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    db.albumProject.findMany({
      where: { studioId },
      select: {
        id: true,
        title: true,
        schoolName: true,
        className: true,
        shootId: true,
        clientId: true,
        deadline: true,
        client: { select: { name: true } },
        students: { select: { status: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  const upcomingBirthdays = birthdayClients
    .map((c) => {
      if (!c.birthDate) return null;
      const bYmd = getZonedYmd(c.birthDate, studioTz);
      const thisYearDate = new Date(
        Date.UTC(todayYmd.year, bYmd.month - 1, bYmd.day)
      );
      const todayUtc = new Date(
        Date.UTC(todayYmd.year, todayYmd.month - 1, todayYmd.day)
      );
      let diffDays = Math.round(
        (thisYearDate.getTime() - todayUtc.getTime()) / 86_400_000
      );
      if (diffDays < 0) {
        const nextYearDate = new Date(
          Date.UTC(todayYmd.year + 1, bYmd.month - 1, bYmd.day)
        );
        diffDays = Math.round(
          (nextYearDate.getTime() - todayUtc.getTime()) / 86_400_000
        );
      }
      if (diffDays > 7) return null;
      return { id: c.id, name: c.name, diffDays, birthDate: c.birthDate };
    })
    .filter(Boolean) as Array<{
    id: string;
    name: string;
    diffDays: number;
    birthDate: Date;
  }>;
  upcomingBirthdays.sort((a, b) => a.diffDays - b.diffDays);

  const revenueByCurrency: Record<Currency, number> = { EUR: 0, UAH: 0, USD: 0 };
  const expensesByCurrency: Record<Currency, number> = { EUR: 0, UAH: 0, USD: 0 };

  for (const s of monthShoots) {
    revenueByCurrency[s.currency] += Number(s.price);
    for (const c of s.crew) {
      expensesByCurrency[c.currency] += Number(c.fee);
    }
  }
  for (const e of monthExpenses) {
    expensesByCurrency[e.currency] += Number(e.amount);
  }

  const activeCurrencies = CURRENCIES.filter(
    (c) => revenueByCurrency[c] > 0 || expensesByCurrency[c] > 0
  );
  const displayCurrencies: Currency[] =
    activeCurrencies.length > 0 ? activeCurrencies : ["EUR"];

  const monthLabel = new Intl.DateTimeFormat("uk-UA", {
    month: "long",
    year: "numeric",
  }).format(now);

  const monthlyGoal =
    studioSettings?.monthlyGoal !== null && studioSettings?.monthlyGoal !== undefined
      ? Number(studioSettings.monthlyGoal)
      : 0;
  const goalCurrency = studioSettings?.monthlyGoalCurrency ?? "EUR";
  const goalRevenue = revenueByCurrency[goalCurrency] ?? 0;
  const goalPct =
    monthlyGoal > 0 ? Math.min(100, Math.round((goalRevenue / monthlyGoal) * 100)) : 0;

  const trackerShoots: TrackerShootItem[] = trackerShootsRaw.map((s) => {
    const unpaidExtras = s.extras.filter((ex) => !ex.isPaid);
    const unpaidExtrasTotal = unpaidExtras.reduce(
      (sum, ex) => sum + Number(ex.amount),
      0
    );
    const unpaidCrew = s.crew.filter((c) => !c.isPaid && Number(c.fee) > 0);
    const unpaidCrewByCurrency: Partial<Record<Currency, number>> = {};
    for (const c of unpaidCrew) {
      unpaidCrewByCurrency[c.currency] =
        (unpaidCrewByCurrency[c.currency] ?? 0) + Number(c.fee);
    }
    let proofingFavorites = 0;
    let proofingRetouch = 0;
    for (const img of s.proofingImages) {
      if (img.isFavorite) proofingFavorites += 1;
      if (img.tags.includes("RETOUCH")) proofingRetouch += 1;
    }

    return {
      id: s.id,
      title: s.title,
      shootType: s.shootType,
      status: s.status,
      clientId: s.clientId,
      clientName: s.client.name,
      clientCompany: s.client.companyName,
      startTimeIso: s.startTime.toISOString(),
      deliveryDeadlineIso: s.deliveryDeadline
        ? s.deliveryDeadline.toISOString()
        : null,
      paymentDueDateIso: s.paymentDueDate
        ? s.paymentDueDate.toISOString()
        : null,
      locationName: s.locationName,
      locationAddress: s.locationAddress,
      price: Number(s.price),
      deposit: Number(s.deposit),
      isDepositPaid: s.isDepositPaid,
      isFullyPaid: s.isFullyPaid,
      isTfp: s.isTfp,
      currency: s.currency,
      unpaidExtrasTotal,
      unpaidExtrasCount: unpaidExtras.length,
      gearTotal: s.gearItems.length,
      gearChecked: s.gearItems.filter((g) => g.isChecked).length,
      crewTotal: s.crew.length,
      crewConfirmed: s.crew.filter((c) => c.isConfirmed).length,
      unpaidCrewCount: unpaidCrew.length,
      unpaidCrewByCurrency,
      referencesCount: s._count.references,
      hasModelRelease: Boolean(s.modelRelease),
      clientPortfolioConsent: s.client.portfolioConsent,
      proofingTotal: s.proofingImages.length,
      proofingFavorites,
      proofingRetouch,
      selectionSubmittedAtIso: s.gallerySelectionSubmittedAt
        ? s.gallerySelectionSubmittedAt.toISOString()
        : null,
    };
  });

  const trackerLeads: TrackerLeadItem[] = trackerLeadsRaw
    .filter((l) => !l.shoot)
    .map((l) => ({
      id: l.id,
      title: l.title,
      status: l.status,
      clientId: l.clientId,
      clientName: l.client
        ? l.client.companyName
          ? `${l.client.name} (${l.client.companyName})`
          : l.client.name
        : null,
      estimatedPrice:
        l.estimatedPrice !== null ? Number(l.estimatedPrice) : null,
      currency: l.currency,
      desiredDateIso: l.desiredDate ? l.desiredDate.toISOString() : null,
      stageChangedAtIso: l.stageChangedAt.toISOString(),
      nextActionAtIso: l.nextActionAt ? l.nextActionAt.toISOString() : null,
    }));

  const trackerQuotes: TrackerQuoteItem[] = trackerQuotesRaw
    .filter((q) => !q.lead?.shoot)
    .map((q) => ({
      id: q.id,
      title: q.title,
      status: q.status,
      clientId: q.clientId,
      clientName: q.clientName,
      totalAmount: Number(q.totalAmount),
      currency: q.currency,
      viewedAtIso: q.viewedAt ? q.viewedAt.toISOString() : null,
      acceptedAtIso: q.acceptedAt ? q.acceptedAt.toISOString() : null,
      validUntilIso: q.validUntil ? q.validUntil.toISOString() : null,
    }));

  const trackerAlbums: TrackerAlbumItem[] = trackerAlbumsRaw.map((a) => ({
    id: a.id,
    title: a.title,
    schoolName: a.schoolName,
    className: a.className,
    shootId: a.shootId,
    clientId: a.clientId,
    clientName: a.client?.name ?? null,
    deadlineIso: a.deadline ? a.deadline.toISOString() : null,
    studentsTotal: a.students.length,
    studentsConfirmed: a.students.filter((st) => st.status === "CONFIRMED")
      .length,
    studentsInProgress: a.students.filter((st) => st.status === "IN_PROGRESS")
      .length,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="t-label text-[11px] text-[var(--brand-orange-text)]">
            Studio Overview
          </p>
          <h1 className="font-display text-2xl font-light tracking-[-0.02em] sm:text-3xl">
            {uk.dashboard.title}
          </h1>
          <p className="text-sm text-muted-foreground capitalize">
            {monthLabel} — {uk.dashboard.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportCsvButton scope="combined" label={uk.dashboard.exportCsv} />
          <DashboardQuickActions clients={clients} />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="hover:border-foreground/25">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              {uk.dashboard.monthlyRevenue}
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </CardHeader>
          <CardContent className="space-y-1">
            {displayCurrencies.map((cur) => (
              <div key={cur} className="t-num text-2xl font-medium tracking-tight">
                {formatMoney(revenueByCurrency[cur], cur)}
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              Зйомок за місяць: <span className="t-num font-medium text-foreground">{monthShoots.length}</span>
            </p>
          </CardContent>
        </Card>

        <Card className="hover:border-foreground/25">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              {uk.dashboard.monthlyExpenses}
            </CardTitle>
            <TrendingDown className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          </CardHeader>
          <CardContent className="space-y-1">
            {displayCurrencies.map((cur) => (
              <div key={cur} className="t-num text-2xl font-medium tracking-tight">
                {formatMoney(expensesByCurrency[cur], cur)}
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              Записів витрат: <span className="t-num font-medium text-foreground">{monthExpenses.length}</span>
            </p>
          </CardContent>
        </Card>

        <Card className="hover:border-foreground/25">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              {uk.dashboard.netProfit}
            </CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-1">
            {displayCurrencies.map((cur) => {
              const net = revenueByCurrency[cur] - expensesByCurrency[cur];
              return (
                <div
                  key={cur}
                  className={cn(
                    "t-num text-2xl font-medium tracking-tight",
                    net > 0
                      ? "text-emerald-700 dark:text-emerald-400"
                      : net < 0
                        ? "text-rose-700 dark:text-rose-400"
                        : "text-foreground"
                  )}
                >
                  {formatMoney(net, cur)}
                </div>
              );
            })}
            <p className="text-xs text-muted-foreground">
              Дохід мінус витрати
            </p>
          </CardContent>
        </Card>

        <Card className="hover:border-foreground/25">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              {uk.dashboard.activeLeads}
            </CardTitle>
            <KanbanSquare className="h-4 w-4 text-[var(--brand-orange-text)]" />
          </CardHeader>
          <CardContent>
            <div className="t-num text-2xl font-medium tracking-tight">
              {activeLeadsCount}
            </div>
            <Link
              href="/leads"
              className="editorial-link mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-orange-text)]"
            >
              <span>Перейти до воронки</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Shoots & Active Deadlines */}
      {monthlyGoal > 0 ? (
        <Card>
          <CardContent className="space-y-2.5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-medium">
                Фінансова ціль місяця ({formatMoney(monthlyGoal, goalCurrency)})
              </span>
              <span className="t-num text-xs text-muted-foreground">
                {formatMoney(goalRevenue, goalCurrency)} · {goalPct}%
                {goalRevenue < monthlyGoal
                  ? ` (залишилось ${formatMoney(monthlyGoal - goalRevenue, goalCurrency)})`
                  : " (ціль досягнута)"}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  goalPct >= 100
                    ? "bg-emerald-600 dark:bg-emerald-400"
                    : "bg-[var(--brand-orange-text)]"
                )}
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Active Clients & Operational Pipeline Tracker */}
      <ClientPipelineTracker
        shoots={trackerShoots}
        leads={trackerLeads}
        quotes={trackerQuotes}
        albums={trackerAlbums}
        todayStartIso={todayStart.toISOString()}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              {uk.dashboard.upcomingShoots}
            </CardTitle>
            <Link
              href="/shoots"
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              {uk.dashboard.viewAll}
            </Link>
          </CardHeader>
          <CardContent>
            {upcomingShoots.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {uk.dashboard.noUpcomingShoots}
              </p>
            ) : (
              <div className="space-y-3">
                {upcomingShoots.map((shoot) => (
                  <Link
                    key={shoot.id}
                    href={`/shoots/${shoot.id}`}
                    className="flex flex-col gap-2 rounded-lg border p-3 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium">{shoot.title}</span>
                        <ShootStatusBadge status={shoot.status} />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>{shoot.client.name}</span>
                        <span>•</span>
                        <span>{formatDateTimeUk(shoot.startTime)}</span>
                        {shoot.locationName ? (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {shoot.locationName}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <QuickPaidButton
                        shootId={shoot.id}
                        isFullyPaid={shoot.isFullyPaid}
                        isTfp={shoot.isTfp}
                        price={Number(shoot.price)}
                      />
                      <span className="t-num text-sm font-medium">
                        {formatMoney(Number(shoot.price), shoot.currency)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Clock className="h-4 w-4 text-muted-foreground" />
              {uk.dashboard.activeDeadlines}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activeDeadlines.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {uk.dashboard.noActiveDeadlines}
              </p>
            ) : (
              <div className="space-y-3">
                {activeDeadlines.map((shoot) => {
                  const deadline = shoot.deliveryDeadline!;
                  const diffDays = Math.ceil(
                    (new Date(deadline).setHours(0, 0, 0, 0) - todayStart.getTime()) /
                      (1000 * 60 * 60 * 24)
                  );
                  const isOverdue = diffDays < 0;
                  const isUrgent = diffDays >= 0 && diffDays <= 3;

                  return (
                    <Link
                      key={shoot.id}
                      href={`/shoots/${shoot.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-medium">{shoot.title}</span>
                          <ShootStatusBadge status={shoot.status} />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {shoot.client.name} • Здача: {formatDateUk(deadline)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "t-num inline-flex shrink-0 items-center gap-1.5 rounded-[4px] border px-2.5 py-0.5 text-xs font-medium",
                          isOverdue
                            ? "border-rose-700/25 bg-rose-50/60 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200"
                            : isUrgent
                              ? "border-amber-700/25 bg-amber-50/60 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200"
                              : "border-border bg-muted/60 text-muted-foreground"
                        )}
                      >
                        {isOverdue ? (
                          <>
                            <AlertTriangle className="h-3 w-3" />
                            {uk.dashboard.overdue}
                          </>
                        ) : (
                          uk.dashboard.daysLeft(diffDays)
                        )}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Contact Today: Client Follow-ups & Birthdays */}
      {clientFollowUps.length > 0 || upcomingBirthdays.length > 0 ? (
        <Card className="border-[var(--brand-orange-text)]/35">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base font-medium">
              <PhoneCall className="h-4 w-4 text-[var(--brand-orange-text)]" />
              <span>Звʼязатися сьогодні та Дні народження</span>
            </CardTitle>
            <Link
              href="/clients"
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              {uk.dashboard.viewAll}
            </Link>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {clientFollowUps.map((c) => {
              const fDate = c.followUpAt!;
              const diffDays = Math.ceil(
                (new Date(fDate).setHours(0, 0, 0, 0) - todayStart.getTime()) /
                  86_400_000
              );
              return (
                <Link
                  key={c.id}
                  href={`/clients/${c.id}`}
                  className="flex items-center justify-between gap-3 rounded-[6px] border p-3 transition-colors hover:border-foreground/25 hover:bg-muted/40"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate font-medium">{c.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {c.followUpNote || "Запланований контакт із клієнтом"}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "t-num inline-flex shrink-0 items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-xs font-medium",
                      diffDays <= 0
                        ? "border-[var(--brand-orange-text)]/35 bg-secondary text-[var(--brand-orange-text)]"
                        : "border-border bg-muted/60 text-muted-foreground"
                    )}
                  >
                    {diffDays <= 0 ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#FF6600]" />
                    ) : null}
                    <span>
                      {diffDays < 0
                        ? `Прострочено (${formatDateUk(fDate)})`
                        : diffDays === 0
                          ? "Сьогодні"
                          : formatDateUk(fDate)}
                    </span>
                  </span>
                </Link>
              );
            })}

            {upcomingBirthdays.map((b) => (
              <Link
                key={`bday-${b.id}`}
                href={`/clients/${b.id}`}
                className="flex items-center justify-between gap-3 rounded-[6px] border border-border bg-secondary/40 p-3 transition-colors hover:border-foreground/25 hover:bg-secondary/70"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Cake className="h-4 w-4 shrink-0 text-[var(--brand-orange-text)]" />
                  <div className="min-w-0">
                    <p className="truncate font-medium">{b.name}</p>
                    <p className="text-xs text-muted-foreground">
                      День народження — гарний привід надіслати привітання
                    </p>
                  </div>
                </div>
                <span className="t-num inline-flex shrink-0 items-center gap-1.5 rounded-[4px] border border-[var(--brand-orange-text)]/35 bg-card px-2 py-0.5 text-xs font-medium text-[var(--brand-orange-text)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF6600]" />
                  <span>
                    {b.diffDays === 0
                      ? "Сьогодні"
                      : b.diffDays === 1
                        ? "Завтра"
                        : `Через ${b.diffDays} дн.`}
                  </span>
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Lead Next Actions / Follow-ups */}
      {leadFollowUps.length > 0 ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <KanbanSquare className="h-4 w-4 text-muted-foreground" />
              <span>Фокус по лідах (Наступні кроки)</span>
            </CardTitle>
            <Link
              href="/leads"
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              {uk.dashboard.viewAll}
            </Link>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {leadFollowUps.map((lead) => {
                const actionDate = lead.nextActionAt!;
                const diffDays = Math.ceil(
                  (new Date(actionDate).setHours(0, 0, 0, 0) - todayStart.getTime()) /
                    (1000 * 60 * 60 * 24)
                );
                const isDueOrOverdue = diffDays <= 0;

                return (
                  <Link
                    key={lead.id}
                    href="/leads"
                    className="flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium">{lead.title}</span>
                        <LeadStatusBadge status={lead.status} />
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {lead.client?.name ? `${lead.client.name} • ` : ""}
                        {lead.nextActionNote ?? "Запланований контакт"}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "t-num inline-flex shrink-0 items-center rounded-[4px] border px-2.5 py-0.5 text-xs font-medium",
                        isDueOrOverdue
                          ? "border-amber-700/25 bg-amber-50/60 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200"
                          : "border-border bg-muted/60 text-muted-foreground"
                      )}
                    >
                      {diffDays < 0
                        ? `Прострочено (${formatDateUk(actionDate)})`
                        : diffDays === 0
                          ? "Сьогодні"
                          : formatDateUk(actionDate)}
                    </span>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
