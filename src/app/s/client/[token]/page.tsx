import { notFound } from "next/navigation";
import type { ShootStatus } from "@prisma/client";
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Sparkles,
} from "lucide-react";
import { db } from "@/lib/db";
import { hasGalleryAccess } from "@/lib/gallery-access";
import { uk } from "@/lib/i18n/uk";
import { getStudioTimezone } from "@/lib/studio-timezone";
import {
  cn,
  formatDateTimeUk,
  formatDateUk,
  resolveShootLocationDisplay,
} from "@/lib/utils";
import { ClientProofingGallery } from "@/components/magic/client-proofing-gallery";
import { GalleryPasswordGate } from "@/components/magic/gallery-password-gate";
import { ModelReleasePad } from "@/components/magic/model-release-pad";
import { ShootStatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

const PROGRESS_STEPS: ShootStatus[] = [
  "PLANNED",
  "SHOT",
  "SELECTING",
  "EDITING",
  "DELIVERED",
];

export default async function ClientMagicLinkPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const shoot = await db.shoot.findUnique({
    where: { clientToken: token },
    select: {
      studioId: true,
      title: true,
      shootType: true,
      status: true,
      startTime: true,
      endTime: true,
      deliveryDeadline: true,
      locationName: true,
      locationAddress: true,
      locationMapsUrl: true,
      clientNotes: true,
      allowGalleryDownload: true,
      allowDeleteTag: true,
      galleryDriveUrl: true,
      galleryArchiveUrl: true,
      galleryPassword: true,
      gallerySelectionSubmittedAt: true,
      client: {
        select: { name: true, companyName: true },
      },
      proofingImages: {
        select: {
          id: true,
          filename: true,
          previewUrl: true,
          downloadUrl: true,
          tags: true,
          isFavorite: true,
          comment: true,
        },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      },
      modelRelease: {
        select: {
          signerName: true,
          signedAt: true,
        },
      },
    },
  });

  if (!shoot) {
    notFound();
  }

  const [studioTz, settings, isGalleryUnlocked] = await Promise.all([
    getStudioTimezone(shoot.studioId),
    db.studioSettings.findUnique({
      where: { studioId: shoot.studioId },
      select: { businessName: true, logoUrl: true, brandColor: true },
    }),
    hasGalleryAccess(token, shoot.galleryPassword, shoot.studioId),
  ]);
  void studioTz;

  const activeIdx = PROGRESS_STEPS.indexOf(shoot.status);
  const brandName = settings?.businessName || "BARTOSH Photography";

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {settings?.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logoUrl}
                alt={brandName}
                className="h-9 max-w-[140px] object-contain"
              />
            ) : (
              <div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/bartosh-logo_light-bg.svg"
                  alt="BARTOSH photography"
                  className="h-7 w-auto dark:hidden"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/bartosh-logo_dark-bg.svg"
                  alt="BARTOSH photography"
                  className="hidden h-7 w-auto dark:block"
                />
              </div>
            )}
            <div className="border-l pl-3">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Client Portal
              </p>
            </div>
          </div>
          <ShootStatusBadge status={shoot.status} />
        </div>

        <Card className="shadow-sm">
          <CardHeader className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">
              Клієнт:{" "}
              {shoot.client.companyName
                ? `${shoot.client.name} (${shoot.client.companyName})`
                : shoot.client.name}
            </p>
            <CardTitle className="text-2xl font-bold tracking-tight">
              {shoot.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 text-sm">
            {/* Status Progress */}
            {shoot.status !== "CANCELLED" ? (
              <div className="space-y-2 rounded-lg border bg-muted/60 p-3">
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5" />
                  Статус готовності
                </p>
                <div className="grid grid-cols-5 gap-1.5">
                  {PROGRESS_STEPS.map((step, idx) => {
                    const done = activeIdx >= idx;
                    return (
                      <div key={step} className="space-y-1 text-center">
                        <div
                          className={cn(
                            "h-2 rounded-full",
                            done ? "bg-emerald-600" : "bg-muted-foreground/25"
                          )}
                        />
                        <p
                          className={cn(
                            "text-[10px] leading-tight",
                            done
                              ? "font-semibold text-foreground"
                              : "text-muted-foreground"
                          )}
                        >
                          {uk.shoots.statuses[step]}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                Зйомку скасовано.
              </div>
            )}

            {/* Time & Deadline */}
            <div className="space-y-2.5">
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div>
                  <p className="font-medium">Дата та час зйомки</p>
                  <p className="text-muted-foreground">
                    {formatDateTimeUk(shoot.startTime)}
                    {shoot.endTime ? ` — ${formatDateTimeUk(shoot.endTime)}` : ""}
                  </p>
                </div>
              </div>

              {shoot.deliveryDeadline ? (
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div>
                    <p className="font-medium">Орієнтовна дата готовності фото</p>
                    <p className="text-muted-foreground">
                      {formatDateUk(shoot.deliveryDeadline)}
                    </p>
                  </div>
                </div>
              ) : null}

              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="space-y-1">
                  {(() => {
                    const loc = resolveShootLocationDisplay({
                      locationName: shoot.locationName,
                      locationAddress: shoot.locationAddress,
                      locationMapsUrl: shoot.locationMapsUrl,
                      emptyLabel: "Локація уточнюється",
                    });
                    return (
                      <>
                        <p className="font-medium">{loc.heading}</p>
                        {loc.subline ? (
                          <p className="text-muted-foreground">{loc.subline}</p>
                        ) : null}
                      </>
                    );
                  })()}
                  {shoot.locationMapsUrl ? (
                    <a
                      href={shoot.locationMapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border bg-card px-3 py-1.5 text-xs font-medium text-sky-700 shadow-2xs hover:bg-muted dark:text-sky-300"
                    >
                      <span>Відкрити в Google Maps</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                </div>
              </div>
            </div>

            {shoot.clientNotes ? (
              <div className="space-y-1 rounded-lg border border-amber-300 bg-amber-50/70 p-3.5 dark:border-amber-800/60 dark:bg-amber-950/35">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Важливі нотатки та підготовка
                </p>
                <p className="whitespace-pre-wrap text-sm text-foreground">
                  {shoot.clientNotes}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {shoot.proofingImages.length > 0 ? (
          isGalleryUnlocked ? (
            <ClientProofingGallery
              clientToken={token}
              shootTitle={shoot.title}
              shootDateLabel={formatDateUk(shoot.startTime)}
              locationName={shoot.locationName}
              initialImages={shoot.proofingImages.map((img) => ({
                ...img,
                downloadUrl: shoot.allowGalleryDownload ? img.downloadUrl : null,
              }))}
              allowDownload={shoot.allowGalleryDownload}
              allowDeleteTag={shoot.allowDeleteTag}
              galleryDriveUrl={
                shoot.allowGalleryDownload ? shoot.galleryDriveUrl : null
              }
              galleryArchiveUrl={
                shoot.allowGalleryDownload ? shoot.galleryArchiveUrl : null
              }
              initialSubmittedAt={
                shoot.gallerySelectionSubmittedAt
                  ? shoot.gallerySelectionSubmittedAt.toISOString()
                  : null
              }
              showFullGalleryLink
            />
          ) : (
            <GalleryPasswordGate
              clientToken={token}
              shootTitle={shoot.title}
              clientName={shoot.client.name}
            />
          )
        ) : null}

        <ModelReleasePad
          mode="client"
          clientToken={token}
          defaultSignerName={shoot.client.name}
          initialSigned={
            shoot.modelRelease
              ? {
                  signerName: shoot.modelRelease.signerName,
                  signedAt: shoot.modelRelease.signedAt.toISOString(),
                }
              : null
          }
        />
      </div>
    </main>
  );
}
