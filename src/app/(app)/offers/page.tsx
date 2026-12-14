import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import type { PublicQuoteItem } from "@/components/magic/client-quote-view";
import {
  OffersWorkspace,
  type PackageAddon,
} from "@/components/offers/offers-workspace";

export const dynamic = "force-dynamic";

export default async function OffersPage() {
  const session = await requireAdminSession();
  const studioId = session.studioId;

  const [packages, quotes, clients, leads] = await Promise.all([
    db.servicePackage.findMany({
      where: { studioId },
      orderBy: { price: "asc" },
    }),
    db.quote.findMany({
      where: { studioId },
      include: {
        lead: { select: { title: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.client.findMany({
      where: { studioId },
      select: { id: true, name: true, companyName: true },
      orderBy: { name: "asc" },
    }),
    db.lead.findMany({
      where: { studioId, status: { notIn: ["COMPLETED", "LOST"] } },
      include: { client: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <OffersWorkspace
      packages={packages.map((p) => ({
        id: p.id,
        name: p.name,
        nameDe: p.nameDe,
        nameEn: p.nameEn,
        shootType: p.shootType,
        description: p.description,
        descriptionDe: p.descriptionDe,
        descriptionEn: p.descriptionEn,
        durationHours: p.durationHours !== null ? Number(p.durationHours) : null,
        deliverables: p.deliverables,
        deliverablesDe: p.deliverablesDe,
        deliverablesEn: p.deliverablesEn,
        price: Number(p.price),
        currency: p.currency,
        depositPercent: p.depositPercent,
        addons: Array.isArray(p.addons)
          ? (p.addons as unknown as PackageAddon[])
          : [],
        isActive: p.isActive,
      }))}
      quotes={quotes.map((q) => ({
        id: q.id,
        token: q.token,
        title: q.title,
        leadId: q.leadId,
        leadTitle: q.lead?.title ?? null,
        clientId: q.clientId,
        clientName: q.clientName,
        status: q.status,
        currency: q.currency,
        items: Array.isArray(q.items)
          ? (q.items as unknown as PublicQuoteItem[])
          : [],
        notes: q.notes,
        validUntil: q.validUntil ? q.validUntil.toISOString() : null,
        depositPercent: q.depositPercent,
        totalAmount: Number(q.totalAmount),
        viewedAt: q.viewedAt ? q.viewedAt.toISOString() : null,
        acceptedAt: q.acceptedAt ? q.acceptedAt.toISOString() : null,
        clientComment: q.clientComment,
        createdAt: q.createdAt.toISOString(),
      }))}
      clients={clients}
      leads={leads.map((l) => ({
        id: l.id,
        title: l.title,
        clientId: l.clientId,
        clientName: l.client?.name ?? null,
        currency: l.currency,
        desiredDate: l.desiredDate ? l.desiredDate.toISOString() : null,
      }))}
    />
  );
}
