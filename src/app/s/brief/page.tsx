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
    <main className="min-h-screen bg-background text-foreground">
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
