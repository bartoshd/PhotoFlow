import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { GearWorkspace } from "@/components/gear/gear-workspace";

export const dynamic = "force-dynamic";

export default async function GearPage() {
  const session = await requireAdminSession();
  const studioId = session.studioId;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [items, presets, upcomingShoots] = await Promise.all([
    db.gearItem.findMany({
      where: { studioId },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    }),
    db.gearPreset.findMany({
      where: { studioId },
      orderBy: { name: "asc" },
    }),
    db.shoot.findMany({
      where: { studioId, startTime: { gte: todayStart }, status: { not: "CANCELLED" } },
      select: { id: true, title: true, startTime: true },
      orderBy: { startTime: "asc" },
      take: 15,
    }),
  ]);

  return (
    <GearWorkspace
      items={items.map((i) => ({
        id: i.id,
        name: i.name,
        category: i.category,
        serialNumber: i.serialNumber,
        purchasePrice: i.purchasePrice ? Number(i.purchasePrice) : null,
        currency: i.currency,
        notes: i.notes,
      }))}
      presets={presets}
      upcomingShoots={upcomingShoots.map((s) => ({
        id: s.id,
        title: s.title,
        startTime: s.startTime.toISOString(),
      }))}
    />
  );
}
