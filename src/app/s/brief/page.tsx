import { db } from "@/lib/db";
import {
  PublicBriefForm,
  type BriefLang,
} from "@/components/magic/public-brief-form";

export const dynamic = "force-dynamic";

export default async function PublicBriefPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const { lang } = await searchParams;
  const normalized: BriefLang =
    lang === "de" || lang === "en" || lang === "uk" ? lang : "uk";

  const settings = await db.studioSettings.findUnique({
    where: { id: "default" },
    select: { businessName: true, logoUrl: true, brandColor: true },
  });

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
        studio={{
          businessName: settings?.businessName ?? "BARTOSH Photography",
          logoUrl: settings?.logoUrl ?? null,
          brandColor: settings?.brandColor ?? "#FF6600",
        }}
      />
    </main>
  );
}
