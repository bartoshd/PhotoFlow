import type { Currency } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { formatDateUk, formatMoney } from "@/lib/utils";
import {
  ClientsDirectory,
  type ClientListItem,
} from "@/components/clients/clients-directory";

export const dynamic = "force-dynamic";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const session = await requireAdminSession();
  const [{ new: openNew }, clients] = await Promise.all([
    searchParams,
    db.client.findMany({
      where: { studioId: session.studioId },
      include: {
        shoots: {
          where: { status: { not: "CANCELLED" } },
          select: {
            id: true,
            title: true,
            status: true,
            price: true,
            deposit: true,
            isDepositPaid: true,
            isFullyPaid: true,
            isTfp: true,
            currency: true,
            startTime: true,
            clientToken: true,
            galleryDriveUrl: true,
            extras: { select: { amount: true, isPaid: true } },
            _count: { select: { proofingImages: true } },
          },
          orderBy: { startTime: "desc" },
        },
        activities: {
          orderBy: { createdAt: "desc" },
          take: 15,
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const nowMs = Date.now();

  const items: ClientListItem[] = clients.map((c) => {
    const ltvByCurrency: Partial<Record<Currency, number>> = {};
    const openBalanceByCurrency: Partial<Record<Currency, number>> = {};

    for (const s of c.shoots) {
      const shootTotal = Number(s.price);
      ltvByCurrency[s.currency] =
        (ltvByCurrency[s.currency] ?? 0) + shootTotal;

      if (!s.isTfp && !s.isFullyPaid) {
        const paidBase = s.isDepositPaid ? Number(s.deposit) : 0;
        const mainRemaining = Math.max(0, shootTotal - paidBase);
        const extrasRemaining = s.extras
          .filter((e) => !e.isPaid)
          .reduce((acc, e) => acc + Number(e.amount), 0);
        const totalOpen = mainRemaining + extrasRemaining;
        if (totalOpen > 0) {
          openBalanceByCurrency[s.currency] =
            (openBalanceByCurrency[s.currency] ?? 0) + totalOpen;
        }
      }
    }

    const upcoming = [...c.shoots]
      .filter((s) => s.startTime.getTime() >= nowMs)
      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())[0];
    const focusShoot = upcoming ?? c.shoots[0] ?? null;

    const hasGallery =
      Boolean(focusShoot) &&
      ((focusShoot._count?.proofingImages ?? 0) > 0 ||
        Boolean(focusShoot.galleryDriveUrl));

    return {
      id: c.id,
      type: c.type,
      name: c.name,
      companyName: c.companyName,
      billingAddress: c.billingAddress,
      email: c.email,
      phone: c.phone,
      whatsapp: c.whatsapp,
      telegram: c.telegram,
      instagram: c.instagram,
      facebook: c.facebook,
      avatarUrl: c.avatarUrl,
      language: c.language,
      birthDate: c.birthDate ? c.birthDate.toISOString() : null,
      followUpAt: c.followUpAt ? c.followUpAt.toISOString() : null,
      followUpNote: c.followUpNote,
      portfolioConsent: c.portfolioConsent,
      portfolioConsentAt: c.portfolioConsentAt
        ? c.portfolioConsentAt.toISOString()
        : null,
      tags: c.tags,
      notes: c.notes,
      shootsCount: c.shoots.length,
      lastShootDate: c.shoots[0]?.startTime.toISOString() ?? null,
      ltvByCurrency,
      openBalanceByCurrency,
      latestShootTitle: focusShoot?.title ?? null,
      latestShootDateLabel: focusShoot
        ? formatDateUk(focusShoot.startTime)
        : null,
      latestShootDepositLabel:
        focusShoot && Number(focusShoot.deposit) > 0
          ? formatMoney(Number(focusShoot.deposit), focusShoot.currency)
          : null,
      latestShootPortalPath: focusShoot
        ? `/s/client/${focusShoot.clientToken}`
        : null,
      latestShootGalleryPath:
        focusShoot && hasGallery
          ? `/s/gallery/${focusShoot.clientToken}`
          : null,
      activities: c.activities.map((a) => ({
        id: a.id,
        type: a.type,
        content: a.content,
        createdAt: a.createdAt.toISOString(),
      })),
    };
  });

  return <ClientsDirectory clients={items} openNewDialog={openNew === "1"} />;
}
