import { db } from "@/lib/db";
import { LeadsKanban } from "@/components/leads/leads-kanban";
import type { LeadItem, SimpleClientOption } from "@/components/leads/lead-form-dialog";

export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  const [leads, clients] = await Promise.all([
    db.lead.findMany({
      include: {
        client: { select: { name: true, companyName: true } },
        shoot: { select: { id: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    db.client.findMany({
      select: { id: true, name: true, companyName: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const initialLeads: LeadItem[] = leads.map((l) => ({
    id: l.id,
    title: l.title,
    clientId: l.clientId,
    clientName: l.client
      ? l.client.companyName
        ? `${l.client.name} (${l.client.companyName})`
        : l.client.name
      : null,
    status: l.status,
    source: l.source,
    estimatedPrice: l.estimatedPrice ? Number(l.estimatedPrice) : null,
    currency: l.currency,
    desiredDate: l.desiredDate ? l.desiredDate.toISOString() : null,
    notes: l.notes,
    shootId: l.shoot?.id ?? null,
  }));

  const clientOptions: SimpleClientOption[] = clients;

  return <LeadsKanban initialLeads={initialLeads} clients={clientOptions} />;
}
