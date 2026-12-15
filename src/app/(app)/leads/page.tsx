import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { LeadsKanban } from "@/components/leads/leads-kanban";
import type { LeadItem, SimpleClientOption } from "@/components/leads/lead-form-dialog";

export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  const session = await requireAdminSession();
  const [leads, clients] = await Promise.all([
    db.lead.findMany({
      where: { studioId: session.studioId },
      include: {
        client: {
          select: {
            name: true,
            companyName: true,
            phone: true,
            whatsapp: true,
            telegram: true,
            instagram: true,
            facebook: true,
            avatarUrl: true,
            language: true,
            email: true,
          },
        },
        shoot: { select: { id: true } },
        brief: {
          select: {
            language: true,
            facebook: true,
            shootType: true,
            location: true,
            budget: true,
            moodNotes: true,
            referencesText: true,
          },
        },
        activities: {
          orderBy: { createdAt: "desc" },
          take: 20,
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    db.client.findMany({
      where: { studioId: session.studioId },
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
    clientPhone: l.client?.phone ?? null,
    clientWhatsapp: l.client?.whatsapp ?? null,
    clientTelegram: l.client?.telegram ?? null,
    clientInstagram: l.client?.instagram ?? null,
    clientFacebook: l.client?.facebook ?? null,
    clientAvatarUrl: l.client?.avatarUrl ?? null,
    clientLanguage: l.client?.language ?? null,
    clientEmail: l.client?.email ?? null,
    status: l.status,
    source: l.source,
    estimatedPrice: l.estimatedPrice ? Number(l.estimatedPrice) : null,
    currency: l.currency,
    desiredDate: l.desiredDate ? l.desiredDate.toISOString() : null,
    nextActionAt: l.nextActionAt ? l.nextActionAt.toISOString() : null,
    nextActionNote: l.nextActionNote,
    stageChangedAt: l.stageChangedAt.toISOString(),
    lostReason: l.lostReason,
    notes: l.notes,
    shootId: l.shoot?.id ?? null,
    brief: l.brief
      ? {
          language: l.brief.language,
          facebook: l.brief.facebook,
          shootType: l.brief.shootType,
          location: l.brief.location,
          budget: l.brief.budget,
          moodNotes: l.brief.moodNotes,
          referencesText: l.brief.referencesText,
        }
      : null,
    activities: l.activities.map((a) => ({
      id: a.id,
      type: a.type,
      content: a.content,
      createdAt: a.createdAt.toISOString(),
    })),
  }));

  const clientOptions: SimpleClientOption[] = clients;

  return <LeadsKanban initialLeads={initialLeads} clients={clientOptions} />;
}
