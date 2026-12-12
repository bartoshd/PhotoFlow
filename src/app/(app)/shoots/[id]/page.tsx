import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Clock,
  ExternalLink,
  Link2,
  MapPin,
  Pencil,
  User,
} from "lucide-react";
import { db } from "@/lib/db";
import { uk } from "@/lib/i18n/uk";
import { formatDateTimeUk, formatDateUk } from "@/lib/utils";
import { CopyLinkButton } from "@/components/shared/copy-link-button";
import { ShootStatusBadge } from "@/components/shared/status-badge";
import { ShootCrewPanel } from "@/components/shoots/shoot-crew-panel";
import { ShootDetailTabs } from "@/components/shoots/shoot-detail-tabs";
import { ShootDocumentsPanel } from "@/components/shoots/shoot-documents-panel";
import { ShootFinancesPanel } from "@/components/shoots/shoot-finances-panel";
import { ShootFormDialog } from "@/components/shoots/shoot-form-dialog";
import { ShootGearPanel } from "@/components/shoots/shoot-gear-panel";
import { ShootProofingPanel } from "@/components/shoots/shoot-proofing-panel";
import { ShootReferencesPanel } from "@/components/shoots/shoot-references-panel";
import { ShootAlbumCard } from "@/components/shoots/shoot-album-card";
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

  const [shoot, clients, contractors, gearPresets] = await Promise.all([
    db.shoot.findUnique({
      where: { id },
      include: {
        client: true,
        expenses: { orderBy: { date: "desc" } },
        crew: {
          include: {
            contractor: { select: { name: true, avatarUrl: true } },
          },
          orderBy: { contractor: { name: "asc" } },
        },
        gearItems: { orderBy: { id: "asc" } },
        references: { orderBy: { id: "asc" } },
        proofingImages: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
        modelRelease: true,
        albumProjects: {
          orderBy: { createdAt: "desc" },
          include: {
            students: { select: { status: true } },
          },
        },
      },
    }),
    db.client.findMany({
      select: { id: true, name: true, companyName: true },
      orderBy: { name: "asc" },
    }),
    db.contractor.findMany({
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
    db.gearPreset.findMany({
      orderBy: { name: "asc" },
    }),
  ]);

  if (!shoot) {
    notFound();
  }

  const dayStart = new Date(shoot.startTime);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(shoot.startTime);
  dayEnd.setHours(23, 59, 59, 999);

  const sameDayShoots = await db.shoot.findMany({
    where: {
      id: { not: shoot.id },
      status: { not: "CANCELLED" },
      startTime: { gte: dayStart, lte: dayEnd },
    },
    select: {
      title: true,
      gearItems: { select: { name: true } },
    },
  });

  const conflictsByName: Record<string, string[]> = {};
  for (const other of sameDayShoots) {
    for (const g of other.gearItems) {
      const key = g.name.trim().toLowerCase();
      if (!key) continue;
      if (!conflictsByName[key]) conflictsByName[key] = [];
      if (!conflictsByName[key].includes(other.title)) {
        conflictsByName[key].push(other.title);
      }
    }
  }

  const shootTypeLabel =
    shoot.shootType && shoot.shootType in uk.shoots.types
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

      {/* Client Magic Link Bar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Link2 className="h-4 w-4 shrink-0 text-sky-600" />
            <div>
              <p className="text-sm font-semibold">
                {uk.production.magicLinksTitle}: {uk.production.clientPortalLabel}
              </p>
              <p className="text-xs text-muted-foreground">
                Посилання без пароля — клієнт бачить дату, адресу на карті, нотатки та статус готовності фото.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <CopyLinkButton
              path={`/s/client/${shoot.clientToken}`}
              label={uk.common.copyLink}
            />
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href={`/s/client/${shoot.clientToken}`} target="_blank">
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{uk.common.open}</span>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Graduation Album Engine Link */}
      {shoot.shootType === "Graduation" || shoot.albumProjects.length > 0 ? (
        <ShootAlbumCard
          shootId={shoot.id}
          shootTitle={shoot.title}
          clientId={shoot.clientId}
          clientName={shoot.client.companyName || shoot.client.name}
          albums={shoot.albumProjects.map((a) => ({
            id: a.id,
            title: a.title,
            classToken: a.classToken,
            studentsTotal: a.students.length,
            studentsConfirmed: a.students.filter((s) => s.status === "CONFIRMED")
              .length,
          }))}
        />
      ) : null}

      {/* Tabbed Sections */}
      <ShootDetailTabs
        productionCount={
          shoot.crew.length + shoot.gearItems.length + shoot.references.length
        }
        proofingCount={shoot.proofingImages.length}
        overview={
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
                        className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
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
                  <p className="whitespace-pre-wrap rounded-md border bg-muted/40 p-2.5">
                    {shoot.clientNotes || "—"}
                  </p>
                </div>
                <div>
                  <p className="mb-1 text-xs font-medium text-muted-foreground">
                    {uk.shoots.fields.crewNotes}
                  </p>
                  <p className="whitespace-pre-wrap rounded-md border bg-muted/40 p-2.5">
                    {shoot.crewNotes || "—"}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        }
        production={
          <>
            <ShootGearPanel
              shootId={shoot.id}
              conflictsByName={conflictsByName}
              presets={gearPresets.map((p) => ({
                id: p.id,
                name: p.name,
                items: p.items,
              }))}
              items={shoot.gearItems.map((g) => ({
                id: g.id,
                name: g.name,
                isChecked: g.isChecked,
              }))}
            />

            <ShootCrewPanel
              shootId={shoot.id}
              defaultStartTime={shoot.startTime.toISOString()}
              defaultCurrency={shoot.currency}
              contractors={contractors}
              crew={shoot.crew.map((m) => ({
                id: m.id,
                contractorId: m.contractorId,
                contractorName: m.contractor.name,
                contractorAvatarUrl: m.contractor.avatarUrl,
                role: m.role,
                callTime: m.callTime ? m.callTime.toISOString() : null,
                fee: Number(m.fee),
                currency: m.currency,
                isPaid: m.isPaid,
                isConfirmed: m.isConfirmed,
                confirmedAt: m.confirmedAt ? m.confirmedAt.toISOString() : null,
                accessToken: m.accessToken,
              }))}
            />

            <ShootReferencesPanel
              shootId={shoot.id}
              references={shoot.references.map((r) => ({
                id: r.id,
                imageUrl: r.imageUrl,
                category: r.category,
                isShot: r.isShot,
              }))}
            />
          </>
        }
        finances={
          <ShootFinancesPanel
            shootId={shoot.id}
            price={Number(shoot.price)}
            deposit={Number(shoot.deposit)}
            isDepositPaid={shoot.isDepositPaid}
            isFullyPaid={shoot.isFullyPaid}
            currency={shoot.currency}
            crewFees={shoot.crew.map((c) => ({
              fee: Number(c.fee),
              currency: c.currency,
            }))}
            expenses={shoot.expenses.map((e) => ({
              id: e.id,
              title: e.title,
              amount: Number(e.amount),
              currency: e.currency,
              isPaid: e.isPaid,
              date: e.date.toISOString(),
            }))}
          />
        }
        documentsAndProofing={
          <>
            <ShootDocumentsPanel
              shootId={shoot.id}
              clientName={shoot.client.name}
              invoiceNumber={shoot.invoiceNumber}
              modelRelease={
                shoot.modelRelease
                  ? {
                      signerName: shoot.modelRelease.signerName,
                      signedAt: shoot.modelRelease.signedAt.toISOString(),
                    }
                  : null
              }
            />

            <ShootProofingPanel
              shootId={shoot.id}
              clientToken={shoot.clientToken}
              initialAllowDownload={shoot.allowGalleryDownload}
              initialDriveUrl={shoot.galleryDriveUrl}
              initialArchiveUrl={shoot.galleryArchiveUrl}
              selectionSubmittedAt={
                shoot.gallerySelectionSubmittedAt
                  ? shoot.gallerySelectionSubmittedAt.toISOString()
                  : null
              }
              images={shoot.proofingImages.map((img) => ({
                id: img.id,
                filename: img.filename,
                previewUrl: img.previewUrl,
                downloadUrl: img.downloadUrl,
                tags: img.tags,
                isFavorite: img.isFavorite,
                comment: img.comment,
              }))}
            />
          </>
        }
      />
    </div>
  );
}
