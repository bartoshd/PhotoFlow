import Link from "next/link";
import { notFound } from "next/navigation";
import type { Currency } from "@prisma/client";
import {
  ArrowLeft,
  AtSign,
  Building2,
  Calendar,
  CalendarPlus,
  ExternalLink,
  FileCheck2,
  Globe,
  KanbanSquare,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Send,
  User,
} from "lucide-react";
import { db } from "@/lib/db";
import { uk } from "@/lib/i18n/uk";
import { requireAdminSession } from "@/lib/server-auth";
import { formatDateTimeUk, formatDateUk, formatMoney } from "@/lib/utils";
import { ClientFormDialog } from "@/components/clients/client-form-dialog";
import {
  ClientFollowUpWidget,
  ClientPortfolioConsentToggle,
} from "@/components/clients/client-profile-widgets";
import { DeleteClientButton } from "@/components/clients/delete-client-button";
import { MergeClientDialog } from "@/components/clients/merge-client-dialog";
import {
  ActivityTimeline,
  ClientAvatar,
  MessageTemplatesCard,
  QuickContactLinks,
  type TimelineSystemEvent,
} from "@/components/shared/crm-helpers";
import { LeadStatusBadge, ShootStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

const QUOTE_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Чернетка",
  SENT: "Надіслано",
  VIEWED: "Переглянуто",
  ACCEPTED: "Прийнято",
  DECLINED: "Відхилено",
  EXPIRED: "Термін минув",
};

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAdminSession();
  const { id } = await params;

  const [client, otherClients] = await Promise.all([
    db.client.findFirst({
      where: { id, studioId: session.studioId },
      include: {
        shoots: {
          include: {
            extras: { select: { amount: true, isPaid: true } },
            modelRelease: { select: { id: true, signerName: true, signedAt: true } },
            _count: { select: { proofingImages: true } },
          },
          orderBy: { startTime: "desc" },
        },
        leads: {
          orderBy: { createdAt: "desc" },
        },
        quotes: {
          orderBy: { createdAt: "desc" },
        },
        briefs: {
          orderBy: { createdAt: "desc" },
        },
        activities: {
          orderBy: { createdAt: "desc" },
          take: 40,
        },
      },
    }),
    db.client.findMany({
      where: { studioId: session.studioId, id: { not: id } },
      select: { id: true, name: true, companyName: true },
      orderBy: { name: "asc" },
    }),
  ]);

  if (!client) {
    notFound();
  }

  const nowMs = Date.now();
  const ltvByCurrency: Partial<Record<Currency, number>> = {};
  const openBalanceByCurrency: Partial<Record<Currency, number>> = {};
  const countByCurrency: Partial<Record<Currency, number>> = {};

  for (const s of client.shoots) {
    if (s.status !== "CANCELLED") {
      const total = Number(s.price);
      ltvByCurrency[s.currency] = (ltvByCurrency[s.currency] ?? 0) + total;
      countByCurrency[s.currency] = (countByCurrency[s.currency] ?? 0) + 1;

      if (!s.isTfp && !s.isFullyPaid) {
        const paidBase = s.isDepositPaid ? Number(s.deposit) : 0;
        const mainRemaining = Math.max(0, total - paidBase);
        const extrasRemaining = s.extras
          .filter((e) => !e.isPaid)
          .reduce((acc, e) => acc + Number(e.amount), 0);
        const open = mainRemaining + extrasRemaining;
        if (open > 0) {
          openBalanceByCurrency[s.currency] =
            (openBalanceByCurrency[s.currency] ?? 0) + open;
        }
      }
    }
  }
  const ltvEntries = (Object.entries(ltvByCurrency) as [Currency, number][]).filter(
    ([, amt]) => amt > 0
  );
  const openBalanceEntries = (
    Object.entries(openBalanceByCurrency) as [Currency, number][]
  ).filter(([, amt]) => amt > 0);

  const nonCancelledShoots = client.shoots.filter((s) => s.status !== "CANCELLED");
  const focusShoot =
    [...nonCancelledShoots]
      .filter((s) => s.startTime.getTime() >= nowMs)
      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())[0] ??
    nonCancelledShoots[0] ??
    null;
  const focusHasGallery =
    Boolean(focusShoot) &&
    ((focusShoot._count?.proofingImages ?? 0) > 0 ||
      Boolean(focusShoot.galleryDriveUrl));

  // Build unified 360° Timeline system events
  const systemEvents: TimelineSystemEvent[] = [
    ...client.shoots.map((s) => ({
      id: `shoot-${s.id}`,
      badge: "Зйомка",
      content: `${s.title} (${uk.shoots.statuses[s.status]} · ${formatMoney(Number(s.price), s.currency)})`,
      createdAt: s.startTime.toISOString(),
      href: `/shoots/${s.id}`,
    })),
    ...client.shoots
      .filter((s) => s.modelRelease)
      .map((s) => ({
        id: `release-${s.modelRelease!.id}`,
        badge: "Model Release",
        content: `Підписано реліз (${s.modelRelease!.signerName}) до зйомки «${s.title}»`,
        createdAt: s.modelRelease!.signedAt.toISOString(),
        href: `/shoots/${s.id}`,
      })),
    ...client.quotes.map((q) => ({
      id: `quote-${q.id}`,
      badge: "Пропозиція",
      content: `«${q.title}» — ${QUOTE_STATUS_LABELS[q.status] ?? q.status} (${formatMoney(Number(q.totalAmount), q.currency)})`,
      createdAt: (q.acceptedAt ?? q.viewedAt ?? q.createdAt).toISOString(),
      href: `/s/quote/${q.token}`,
    })),
    ...client.briefs.map((b) => ({
      id: `brief-${b.id}`,
      badge: "Онлайн-бріф",
      content: `Заповнено бріф (${b.language.toUpperCase()})${b.shootType ? ` · ${b.shootType}` : ""}${b.location ? ` · ${b.location}` : ""}`,
      createdAt: b.createdAt.toISOString(),
    })),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/clients"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{uk.clients.title}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <ClientAvatar name={client.name} avatarUrl={client.avatarUrl} size="lg" />
            <h1 className="font-display text-2xl font-light tracking-[-0.02em] sm:text-3xl">
              {client.name}
            </h1>
            <Badge variant="secondary" className="gap-1">
              {client.type === "COMPANY" ? (
                <Building2 className="h-3.5 w-3.5" />
              ) : (
                <User className="h-3.5 w-3.5" />
              )}
              {uk.clients.types[client.type]}
            </Badge>
            {client.language ? (
              <Badge variant="outline" className="gap-1 text-xs">
                <Globe className="h-3 w-3" />
                {client.language}
              </Badge>
            ) : null}
            {client.tags.map((tag) => (
              <Badge key={tag} variant="outline" className="text-xs">
                #{tag}
              </Badge>
            ))}
            <ClientPortfolioConsentToggle
              clientId={client.id}
              initialConsent={client.portfolioConsent}
              initialConsentAt={
                client.portfolioConsentAt
                  ? client.portfolioConsentAt.toISOString()
                  : null
              }
            />
          </div>
          {client.companyName ? (
            <p className="text-sm text-muted-foreground">{client.companyName}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" className="gap-1.5" asChild>
            <Link href={`/shoots?new=1&clientId=${client.id}`}>
              <CalendarPlus className="h-4 w-4" />
              <span>+ Зйомка</span>
            </Link>
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5" asChild>
            <Link href={`/leads?new=1&clientId=${client.id}`}>
              <KanbanSquare className="h-4 w-4" />
              <span>+ Лід</span>
            </Link>
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5" asChild>
            <Link href={`/offers?clientId=${client.id}`}>
              <FileCheck2 className="h-4 w-4" />
              <span>+ Пропозиція</span>
            </Link>
          </Button>
          <ClientFormDialog
            client={{
              id: client.id,
              type: client.type,
              name: client.name,
              companyName: client.companyName,
              billingAddress: client.billingAddress,
              email: client.email,
              phone: client.phone,
              whatsapp: client.whatsapp,
              telegram: client.telegram,
              instagram: client.instagram,
              facebook: client.facebook,
              avatarUrl: client.avatarUrl,
              language: client.language,
              birthDate: client.birthDate ? client.birthDate.toISOString() : null,
              followUpAt: client.followUpAt ? client.followUpAt.toISOString() : null,
              followUpNote: client.followUpNote,
              portfolioConsent: client.portfolioConsent,
              tags: client.tags,
              notes: client.notes,
            }}
            trigger={
              <Button variant="outline" size="sm" className="gap-1.5">
                <Pencil className="h-4 w-4" />
                <span>{uk.common.edit}</span>
              </Button>
            }
          />
          <MergeClientDialog
            sourceClient={{
              id: client.id,
              name: client.name,
              companyName: client.companyName,
              shootsCount: client.shoots.length,
            }}
            otherClients={otherClients}
            trigger={
              <Button variant="outline" size="sm" className="gap-1.5">
                <span>Обʼєднати з іншим</span>
              </Button>
            }
          />
          <DeleteClientButton clientId={client.id} />
        </div>
      </div>

      {/* Info + LTV */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Контактні дані</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Phone className="h-4 w-4 shrink-0" />
              <span>{client.phone ?? "—"}</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Mail className="h-4 w-4 shrink-0" />
              <span>{client.email ?? "—"}</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Send className="h-4 w-4 shrink-0" />
              <span>Telegram: {client.telegram ?? "—"}</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <AtSign className="h-4 w-4 shrink-0" />
              <span>Instagram: {client.instagram ?? "—"}</span>
            </div>
            {client.billingAddress ? (
              <div className="flex items-start gap-2 text-muted-foreground sm:col-span-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{client.billingAddress}</span>
              </div>
            ) : null}
            <div className="sm:col-span-2">
              <QuickContactLinks
                phone={client.phone}
                whatsapp={client.whatsapp}
                telegram={client.telegram}
                instagram={client.instagram}
                facebook={client.facebook}
                email={client.email}
              />
            </div>
            {client.notes ? (
              <div className="rounded-lg border bg-muted/40 p-3 text-sm sm:col-span-2">
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  {uk.clients.fields.notes}
                </p>
                <p className="whitespace-pre-wrap">{client.notes}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{uk.clients.ltv} та баланс</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {ltvEntries.length === 0 ? (
              <p className="t-num text-2xl font-medium">0 €</p>
            ) : (
              ltvEntries.map(([cur, amt]) => {
                const cnt = countByCurrency[cur] ?? 1;
                return (
                  <div key={cur} className="space-y-0.5">
                    <p className="t-num text-2xl font-medium text-emerald-700 dark:text-emerald-400">
                      {formatMoney(amt, cur)}
                    </p>
                    {cnt > 1 ? (
                      <p className="t-num text-[11px] text-muted-foreground">
                        Середній чек: {formatMoney(amt / cnt, cur)}
                      </p>
                    ) : null}
                  </div>
                );
              })
            )}

            <div className="border-t pt-2.5 text-xs">
              <p className="text-muted-foreground">Відкритий баланс (до сплати)</p>
              {openBalanceEntries.length === 0 ? (
                <p className="t-num mt-0.5 font-medium text-muted-foreground">
                  Усе оплачено (0 €)
                </p>
              ) : (
                openBalanceEntries.map(([cur, amt]) => (
                  <p
                    key={cur}
                    className="t-num mt-0.5 text-sm font-semibold text-[var(--brand-orange-text)]"
                  >
                    {formatMoney(amt, cur)}
                  </p>
                ))
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 border-t pt-3 text-xs text-muted-foreground">
              <div>
                <p>{uk.clients.shootsCount}</p>
                <p className="t-num text-base font-semibold text-foreground">
                  {client.shoots.length}
                </p>
              </div>
              <div>
                <p>{uk.clients.leadsCount}</p>
                <p className="t-num text-base font-semibold text-foreground">
                  {client.leads.length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Follow-up */}
      <ClientFollowUpWidget
        clientId={client.id}
        initialDate={client.followUpAt ? client.followUpAt.toISOString() : null}
        initialNote={client.followUpNote}
      />

      {/* CRM Templates & 360° Timeline */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Шаблони відповідей</CardTitle>
          </CardHeader>
          <CardContent>
            <MessageTemplatesCard
              clientName={client.name}
              clientLanguage={client.language}
              telegram={client.telegram}
              whatsapp={client.whatsapp}
              instagram={client.instagram}
              email={client.email}
              phone={client.phone}
              clientId={client.id}
              shootTitle={focusShoot?.title ?? null}
              shootDateLabel={
                focusShoot ? formatDateUk(focusShoot.startTime) : null
              }
              depositLabel={
                focusShoot && Number(focusShoot.deposit) > 0
                  ? formatMoney(Number(focusShoot.deposit), focusShoot.currency)
                  : null
              }
              portalPath={
                focusShoot ? `/s/client/${focusShoot.clientToken}` : null
              }
              galleryPath={
                focusShoot && focusHasGallery
                  ? `/s/gallery/${focusShoot.clientToken}`
                  : null
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">360° Історія взаємодій</CardTitle>
          </CardHeader>
          <CardContent>
            <ActivityTimeline
              clientId={client.id}
              systemEvents={systemEvents}
              items={client.activities.map((a) => ({
                id: a.id,
                type: a.type,
                content: a.content,
                createdAt: a.createdAt.toISOString(),
              }))}
            />
          </CardContent>
        </Card>
      </div>

      {/* Shoot History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            {uk.clients.shootHistory}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {client.shoots.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {uk.clients.noShoots}
            </p>
          ) : (
            <div className="space-y-3">
              {client.shoots.map((shoot) => (
                <Link
                  key={shoot.id}
                  href={`/shoots/${shoot.id}`}
                  className="flex flex-col gap-2 rounded-lg border p-3 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{shoot.title}</span>
                      <ShootStatusBadge status={shoot.status} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTimeUk(shoot.startTime)}
                      {shoot.locationName ? ` • ${shoot.locationName}` : ""}
                    </p>
                  </div>
                  <div className="text-sm font-semibold">
                    {formatMoney(Number(shoot.price), shoot.currency)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quotes */}
      {client.quotes.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileCheck2 className="h-4 w-4 text-muted-foreground" />
              <span>Комерційні пропозиції ({client.quotes.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {client.quotes.map((q) => (
              <div
                key={q.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border p-3 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{q.title}</span>
                  <Badge variant="outline" className="text-[11px]">
                    {QUOTE_STATUS_LABELS[q.status] ?? q.status}
                  </Badge>
                  <span className="t-num text-xs text-muted-foreground">
                    {formatDateUk(q.createdAt)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="t-num font-semibold">
                    {formatMoney(Number(q.totalAmount), q.currency)}
                  </span>
                  <a
                    href={`/s/quote/${q.token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-orange-text)] hover:underline"
                  >
                    <span>Відкрити</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Leads */}
      {client.leads.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Пов&apos;язані ліди</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {client.leads.map((lead) => (
              <div
                key={lead.id}
                className="flex items-center justify-between rounded-lg border p-3 text-sm"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium">{lead.title}</span>
                  <LeadStatusBadge status={lead.status} />
                </div>
                {lead.estimatedPrice ? (
                  <span className="font-medium">
                    {formatMoney(Number(lead.estimatedPrice), lead.currency)}
                  </span>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
