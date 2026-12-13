import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import {
  PublicBriefForm,
  type BriefLang,
} from "@/components/magic/public-brief-form";

export const dynamic = "force-dynamic";

export default async function PublicBriefPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; studio?: string }>;
}) {
  const { lang, studio: studioParam } = await searchParams;
  const normalized: BriefLang =
    lang === "de" || lang === "en" || lang === "uk" ? lang : "uk";

  const studio = studioParam?.trim()
    ? await db.studio.findUnique({
        where: { slug: studioParam.trim().toLowerCase() },
        include: {
          settings: {
            select: { businessName: true, logoUrl: true, brandColor: true },
          },
        },
      })
    : await db.studio.findUnique({
        where: { id: "default" },
        include: {
          settings: {
            select: { businessName: true, logoUrl: true, brandColor: true },
          },
        },
      });

  if (studioParam?.trim() && (!studio || studio.status === "SUSPENDED")) {
    notFound();
  }

  const settings = studio?.settings;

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
      <PublicBriefForm
        initialLang={normalized}
        studioSlug={studio?.slug ?? "bartosh"}
        studio={{
          businessName: settings?.businessName ?? studio?.name ?? "BARTOSH Photography",
          logoUrl: settings?.logoUrl ?? null,
          brandColor: settings?.brandColor ?? "#FF6600",
        }}
      />
    </main>
  );
}
