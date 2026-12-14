import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { autoAdvancePastPlannedShoots } from "@/lib/shoot-lifecycle";
import { getOrCreateStudioSettings } from "@/lib/studio-timezone";
import {
  ShootsWorkspace,
  type ShootListItem,
} from "@/components/shoots/shoots-workspace";

export const dynamic = "force-dynamic";

export default async function ShootsPage() {
  const session = await requireAdminSession();
  const studioId = session.studioId;

  await autoAdvancePastPlannedShoots(studioId);

  const [shoots, clients, settings, savedLocations, blockedDates] = await Promise.all([
    db.shoot.findMany({
      where: { studioId },
      include: {
        client: { select: { name: true, companyName: true } },
        expenses: { select: { amount: true, currency: true } },
        crew: { select: { fee: true, currency: true } },
        gearItems: { select: { isChecked: true } },
      },
      orderBy: { startTime: "desc" },
    }),
    db.client.findMany({
      where: { studioId },
      select: { id: true, name: true, companyName: true },
      orderBy: { name: "asc" },
    }),
    getOrCreateStudioSettings(studioId),
    db.savedLocation.findMany({
      where: { studioId },
      orderBy: { createdAt: "desc" },
    }),
    db.studioBlockedDate.findMany({
      where: { studioId },
      orderBy: { ymd: "asc" },
    }),
  ]);
  const calendarToken = settings.calendarToken;

  const items: ShootListItem[] = shoots.map((s) => {
    const sameCurrencyExpenses =
      s.expenses
        .filter((e) => e.currency === s.currency)
        .reduce((acc, e) => acc + Number(e.amount), 0) +
      s.crew
        .filter((c) => c.currency === s.currency)
        .reduce((acc, c) => acc + Number(c.fee), 0);

    return {
      id: s.id,
      title: s.title,
      shootType: s.shootType,
      status: s.status,
      clientId: s.clientId,
      clientName: s.client.companyName
        ? `${s.client.name} (${s.client.companyName})`
        : s.client.name,
      startTime: s.startTime.toISOString(),
      endTime: s.endTime ? s.endTime.toISOString() : null,
      deliveryDeadline: s.deliveryDeadline
        ? s.deliveryDeadline.toISOString()
        : null,
      locationName: s.locationName,
      price: Number(s.price),
      deposit: Number(s.deposit),
      isDepositPaid: s.isDepositPaid,
      isFullyPaid: s.isFullyPaid,
      currency: s.currency,
      sameCurrencyExpenses,
      gearTotal: s.gearItems.length,
      gearChecked: s.gearItems.filter((g) => g.isChecked).length,
    };
  });

  return (
    <ShootsWorkspace
      shoots={items}
      clients={clients}
      savedLocations={savedLocations.map((loc) => ({
        id: loc.id,
        name: loc.name,
        address: loc.address,
        mapsUrl: loc.mapsUrl,
        notes: loc.notes,
      }))}
      studioAddress={settings.address}
      blockedDates={blockedDates.map((b) => ({ ymd: b.ymd, note: b.note }))}
      showPublicAvailability={settings.showPublicAvailability}
      calendarFeedPath={`/api/calendar/${calendarToken}.ics`}
    />
  );
}
