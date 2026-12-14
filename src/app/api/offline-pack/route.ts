import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminSession } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const from = new Date(now.getTime() - 24 * 3_600_000);
  const to = new Date(now.getTime() + 14 * 86_400_000);

  const shoots = await db.shoot.findMany({
    where: {
      studioId: session.studioId,
      status: { not: "CANCELLED" },
      startTime: { gte: from, lte: to },
    },
    include: {
      client: {
        select: { name: true, phone: true, telegram: true, whatsapp: true },
      },
      gearItems: {
        orderBy: { id: "asc" },
        select: { id: true, name: true, isChecked: true },
      },
    },
    orderBy: { startTime: "asc" },
    take: 25,
  });

  return NextResponse.json({
    syncedAt: now.toISOString(),
    shoots: shoots.map((s) => ({
      id: s.id,
      title: s.title,
      startTime: s.startTime.toISOString(),
      locationName: s.locationName,
      locationAddress: s.locationAddress,
      locationMapsUrl: s.locationMapsUrl,
      clientName: s.client.name,
      clientPhone: s.client.phone,
      clientTelegram: s.client.telegram,
      gear: s.gearItems,
    })),
  });
}
