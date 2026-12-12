import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAuthenticatedAdmin } from "@/lib/server-auth";

export async function GET(request: Request) {
  const isAdmin = await isAuthenticatedAdmin();
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const q = (new URL(request.url).searchParams.get("q") || "").trim();
  if (!q) {
    return NextResponse.json({ clients: [], leads: [], shoots: [] });
  }

  const [clients, leads, shoots] = await Promise.all([
    db.client.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { companyName: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { instagram: { contains: q, mode: "insensitive" } },
          { telegram: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 6,
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, companyName: true, instagram: true, phone: true },
    }),
    db.lead.findMany({
      where: {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { source: { contains: q, mode: "insensitive" } },
          { client: { name: { contains: q, mode: "insensitive" } } },
        ],
      },
      take: 6,
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, status: true, client: { select: { name: true } } },
    }),
    db.shoot.findMany({
      where: {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { locationName: { contains: q, mode: "insensitive" } },
          { client: { name: { contains: q, mode: "insensitive" } } },
        ],
      },
      take: 6,
      orderBy: { startTime: "desc" },
      select: {
        id: true,
        title: true,
        startTime: true,
        status: true,
        client: { select: { name: true } },
      },
    }),
  ]);

  return NextResponse.json({
    clients,
    leads,
    shoots: shoots.map((s) => ({
      ...s,
      startTime: s.startTime.toISOString(),
    })),
  });
}
