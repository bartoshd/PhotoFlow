import Link from "next/link";
import { notFound } from "next/navigation";
import type { Currency } from "@prisma/client";
import {
  ArrowLeft,
  AtSign,
  Building2,
  Calendar,
  Globe,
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
import { formatDateTimeUk, formatMoney } from "@/lib/utils";
import { ClientFormDialog } from "@/components/clients/client-form-dialog";
import { DeleteClientButton } from "@/components/clients/delete-client-button";
import { MergeClientDialog } from "@/components/clients/merge-client-dialog";
import {
  ActivityTimeline,
  ClientAvatar,
  MessageTemplatesCard,
  QuickContactLinks,
} from "@/components/shared/crm-helpers";
import { LeadStatusBadge, ShootStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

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
          orderBy: { startTime: "desc" },
        },
        leads: {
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

  const ltvByCurrency: Partial<Record<Currency, number>> = {};
  for (const s of client.shoots) {
    if (s.status !== "CANCELLED") {
      ltvByCurrency[s.currency] =
        (ltvByCurrency[s.currency] ?? 0) + Number(s.price);
    }
  }
  const ltvEntries = (Object.entries(ltvByCurrency) as [Currency, number][]).filter(
    ([, amt]) => amt > 0
  );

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
          </div>
          {client.companyName ? (
            <p className="text-sm text-muted-foreground">{client.companyName}</p>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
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
            <CardTitle className="text-base">{uk.clients.ltv}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {ltvEntries.length === 0 ? (
              <p className="text-2xl font-bold">0 €</p>
            ) : (
              ltvEntries.map(([cur, amt]) => (
                <p key={cur} className="text-2xl font-bold text-emerald-700">
                  {formatMoney(amt, cur)}
                </p>
              ))
            )}
            <div className="grid grid-cols-2 gap-2 border-t pt-3 text-xs text-muted-foreground">
              <div>
                <p>{uk.clients.shootsCount}</p>
                <p className="text-base font-semibold text-foreground">
                  {client.shoots.length}
                </p>
              </div>
              <div>
                <p>{uk.clients.leadsCount}</p>
                <p className="text-base font-semibold text-foreground">
                  {client.leads.length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* CRM Templates & Activity */}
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
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Історія взаємодій</CardTitle>
          </CardHeader>
          <CardContent>
            <ActivityTimeline
              clientId={client.id}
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
