import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import {
  getPublicUnavailableDates,
  parsePublicLinks,
} from "@/lib/public-availability";
import type { BriefLang } from "@/components/magic/public-brief-form";
import { PublicStudioCard } from "@/components/magic/public-studio-card";

export const dynamic = "force-dynamic";

export default async function PublicStudioLinkInBioPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lang?: string; cert?: string }>;
}) {
  const { slug } = await params;
  const { lang, cert: certIdParam } = await searchParams;

  const cleanSlug = slug.trim().toLowerCase();
  const studio = await db.studio.findUnique({
    where: { slug: cleanSlug },
    include: {
      settings: true,
      servicePackages: {
        where: { isActive: true },
        orderBy: { price: "asc" },
        take: 6,
      },
    },
  });

  if (!studio || studio.status === "SUSPENDED") {
    notFound();
  }

  const settings = studio.settings;
  if (settings && !settings.publicCardEnabled) {
    notFound();
  }

  const defaultLang: BriefLang =
    settings?.invoiceLocale === "de" ? "de" : "uk";
  const initialLang: BriefLang =
    lang === "de" || lang === "en" || lang === "uk" ? lang : defaultLang;

  const tz = settings?.digestTimezone || "Europe/Berlin";
  const showAvailability = Boolean(settings?.showPublicAvailability);
  const unavailable = showAvailability
    ? await getPublicUnavailableDates({
        studioId: studio.id,
        timeZone: tz,
        leadDaysBuffer: settings?.publicLeadDaysBuffer ?? 2,
      })
    : { todayYmd: "", busyDates: [] };

  const certPrefillRecord = certIdParam?.trim()
    ? await db.giftCertificate.findFirst({
        where: { id: certIdParam.trim(), studioId: studio.id },
        select: {
          id: true,
          code: true,
          recipientName: true,
          serviceLabel: true,
          amount: true,
          currency: true,
        },
      })
    : null;

  const businessName = settings?.businessName || studio.name;

  return (
    <main
      className="min-h-screen bg-[#FAF8F5] text-[#1F1A17]"
      style={
        {
          colorScheme: "light",
          "--background": "#FAF8F5",
          "--foreground": "#1F1A17",
          "--card": "#FFFFFF",
          "--card-foreground": "#1F1A17",
          "--popover": "#FFFFFF",
          "--popover-foreground": "#1F1A17",
          "--muted": "#F3EDE6",
          "--muted-foreground": "#6B625B",
          "--secondary": "#F3E6DA",
          "--secondary-foreground": "#1F1A17",
          "--border": "#E6E0D9",
          "--input": "#E6E0D9",
        } as React.CSSProperties
      }
    >
      <PublicStudioCard
        initialLang={initialLang}
        studioSlug={studio.slug}
        isDefaultStudio={studio.id === "default"}
        studio={{
          businessName,
          ownerName: settings?.ownerName ?? studio.ownerName ?? null,
          address: settings?.address ?? null,
          logoUrl: settings?.logoUrl ?? null,
          brandColor: settings?.brandColor ?? "#FF6600",
        }}
        bios={{
          uk: settings?.publicBioUk ?? null,
          de: settings?.publicBioDe ?? null,
          en: settings?.publicBioEn ?? null,
        }}
        contacts={{
          instagram: settings?.publicInstagram ?? null,
          telegram: settings?.publicTelegram ?? null,
          whatsapp: settings?.publicWhatsapp ?? null,
          website: settings?.publicWebsite ?? null,
          email: settings?.email ?? studio.ownerEmail ?? null,
          phone: settings?.phone ?? studio.ownerPhone ?? null,
        }}
        customLinks={parsePublicLinks(settings?.publicLinksJson)}
        packages={studio.servicePackages.map((p) => ({
          id: p.id,
          name: p.name,
          nameDe: p.nameDe,
          nameEn: p.nameEn,
          description: p.description,
          descriptionDe: p.descriptionDe,
          descriptionEn: p.descriptionEn,
          durationHours: p.durationHours ? Number(p.durationHours) : null,
          deliverables: p.deliverables,
          deliverablesDe: p.deliverablesDe,
          deliverablesEn: p.deliverablesEn,
          price: Number(p.price),
          currency: p.currency,
        }))}
        availability={{
          enabled: showAvailability,
          todayYmd: unavailable.todayYmd,
          busyDates: unavailable.busyDates,
          timeZone: tz,
          studioAddress: settings?.address ?? null,
        }}
        legal={{
          businessName,
          ownerName: settings?.ownerName ?? studio.ownerName ?? null,
          address: settings?.address ?? null,
          email: settings?.email ?? studio.ownerEmail ?? null,
          phone: settings?.phone ?? studio.ownerPhone ?? null,
          taxId: settings?.taxId ?? null,
          impressumText: settings?.impressumText ?? null,
          privacyPolicyUrl: settings?.privacyPolicyUrl ?? null,
        }}
        certificatePrefill={
          certPrefillRecord
            ? {
                id: certPrefillRecord.id,
                code: certPrefillRecord.code,
                recipientName: certPrefillRecord.recipientName,
                serviceLabel: certPrefillRecord.serviceLabel,
                amount: Number(certPrefillRecord.amount),
                currency: certPrefillRecord.currency,
              }
            : undefined
        }
      />
    </main>
  );
}
