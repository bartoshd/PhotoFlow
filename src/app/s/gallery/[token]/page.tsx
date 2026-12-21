import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { db } from "@/lib/db";
import { hasGalleryAccess } from "@/lib/gallery-access";
import { getStudioTimezone } from "@/lib/studio-timezone";
import { formatDateUk } from "@/lib/utils";
import { ClientProofingGallery } from "@/components/magic/client-proofing-gallery";
import { GalleryPasswordGate } from "@/components/magic/gallery-password-gate";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ClientShowcaseGalleryPage({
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
      startTime: true,
      locationName: true,
      allowGalleryDownload: true,
      allowDeleteTag: true,
      galleryDriveUrl: true,
      galleryArchiveUrl: true,
      galleryPassword: true,
      gallerySelectionSubmittedAt: true,
      client: { select: { name: true } },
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
    },
  });

  if (!shoot) {
    notFound();
  }

  const [studioTz, settings, isUnlocked] = await Promise.all([
    getStudioTimezone(shoot.studioId),
    db.studioSettings.findUnique({
      where: { studioId: shoot.studioId },
      select: { businessName: true, logoUrl: true },
    }),
    hasGalleryAccess(token, shoot.galleryPassword, shoot.studioId),
  ]);
  void studioTz;

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <div className="flex items-center gap-3">
            {settings?.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logoUrl}
                alt={settings.businessName}
                className="h-8 max-w-[160px] object-contain"
              />
            ) : (
              <>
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
              </>
            )}
            <span className="border-l pl-3 text-xs text-muted-foreground">
              {shoot.client.name}
            </span>
          </div>

          <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs">
            <Link href={`/s/client/${token}`}>
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>До картки зйомки</span>
            </Link>
          </Button>
        </header>

        {isUnlocked ? (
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
          />
        ) : (
          <div className="py-6">
            <GalleryPasswordGate
              clientToken={token}
              shootTitle={shoot.title}
              clientName={shoot.client.name}
            />
          </div>
        )}
      </div>
    </main>
  );
}
