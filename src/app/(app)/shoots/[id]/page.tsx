import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Clock,
  ExternalLink,
  MapPin,
  Pencil,
  User,
} from "lucide-react";
import { db } from "@/lib/db";
import { uk } from "@/lib/i18n/uk";
import { formatDateTimeUk, formatDateUk } from "@/lib/utils";
import { ShootStatusBadge } from "@/components/shared/status-badge";
import { ShootFinancesPanel } from "@/components/shoots/shoot-finances-panel";
import { ShootFormDialog } from "@/components/shoots/shoot-form-dialog";
import { ShootStatusStepper } from "@/components/shoots/shoot-status-stepper";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function ShootDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [shoot, clients] = await Promise.all([
    db.shoot.findUnique({
      where: { id },
      include: {
        client: true,
        expenses: { orderBy: { date: "desc" } },
      },
    }),
    db.client.findMany({
      select: { id: true, name: true, companyName: true },
      orderBy: { name: "asc" },
    }),
  ]);

  if (!shoot) {
    notFound();
  }

  const shootTypeLabel =
    shoot.shootType &&
    shoot.shootType in uk.shoots.types
      ? uk.shoots.types[shoot.shootType as keyof typeof uk.shoots.types]
      : shoot.shootType;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/shoots"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{uk.shoots.backToShoots}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {shoot.title}
            </h1>
            <ShootStatusBadge status={shoot.status} />
            {shootTypeLabel ? (
              <Badge variant="outline">{shootTypeLabel}</Badge>
            ) : null}
          </div>
          <Link
            href={`/clients/${shoot.client.id}`}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <User className="h-3.5 w-3.5" />
            <span>
              {shoot.client.companyName
                ? `${shoot.client.name} (${shoot.client.companyName})`
                : shoot.client.name}
            </span>
          </Link>
        </div>

        <ShootFormDialog
          shoot={{
            id: shoot.id,
            title: shoot.title,
            shootType: shoot.shootType,
            status: shoot.status,
            clientId: shoot.clientId,
            startTime: shoot.startTime.toISOString(),
            endTime: shoot.endTime ? shoot.endTime.toISOString() : null,
            deliveryDeadline: shoot.deliveryDeadline
              ? shoot.deliveryDeadline.toISOString()
              : null,
            locationName: shoot.locationName,
            locationAddress: shoot.locationAddress,
            locationMapsUrl: shoot.locationMapsUrl,
            clientNotes: shoot.clientNotes,
            crewNotes: shoot.crewNotes,
            price: Number(shoot.price),
            deposit: Number(shoot.deposit),
            isDepositPaid: shoot.isDepositPaid,
            isFullyPaid: shoot.isFullyPaid,
            currency: shoot.currency,
          }}
          clients={clients}
          trigger={
            <Button variant="outline" size="sm" className="gap-1.5 self-start">
              <Pencil className="h-4 w-4" />
              <span>{uk.common.edit}</span>
            </Button>
          }
        />
      </div>

      {/* Post-production Status Stepper */}
      <ShootStatusStepper shootId={shoot.id} currentStatus={shoot.status} />

      {/* Schedule, Location & Notes */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Дата, час та локація</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span>
                Початок: <strong>{formatDateTimeUk(shoot.startTime)}</strong>
                {shoot.endTime ? ` — ${formatDateTimeUk(shoot.endTime)}` : ""}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span>
                {uk.shoots.fields.deliveryDeadline}:{" "}
                <strong>{formatDateUk(shoot.deliveryDeadline)}</strong>
              </span>
            </div>

            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="space-y-1">
                <p>{shoot.locationName ?? "Локація не вказана"}</p>
                {shoot.locationAddress ? (
                  <p className="text-xs text-muted-foreground">
                    {shoot.locationAddress}
                  </p>
                ) : null}
                {shoot.locationMapsUrl ? (
                  <a
                    href={shoot.locationMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline"
                  >
                    <span>Відкрити на карті</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Нотатки</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="mb-1 text-xs font-medium text-muted-foreground">
                {uk.shoots.fields.clientNotes}
              </p>
              <p className="whitespace-pre-wrap rounded-md border bg-zinc-50/70 p-2.5">
                {shoot.clientNotes || "—"}
              </p>
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-muted-foreground">
                {uk.shoots.fields.crewNotes}
              </p>
              <p className="whitespace-pre-wrap rounded-md border bg-zinc-50/70 p-2.5">
                {shoot.crewNotes || "—"}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Finances & Project Expenses */}
      <ShootFinancesPanel
        shootId={shoot.id}
        price={Number(shoot.price)}
        deposit={Number(shoot.deposit)}
        isDepositPaid={shoot.isDepositPaid}
        isFullyPaid={shoot.isFullyPaid}
        currency={shoot.currency}
        expenses={shoot.expenses.map((e) => ({
          id: e.id,
          title: e.title,
          amount: Number(e.amount),
          currency: e.currency,
          isPaid: e.isPaid,
          date: e.date.toISOString(),
        }))}
      />
    </div>
  );
}
