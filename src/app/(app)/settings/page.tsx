import crypto from "crypto";
import { SettingsWorkspace } from "@/components/settings/settings-workspace";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { getOrCreateStudioSettings } from "@/lib/studio-timezone";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requireAdminSession();
  const settings = await getOrCreateStudioSettings(session.studioId);
  const calendarToken =
    settings.calendarToken ??
    (
      await db.studioSettings.update({
        where: { id: settings.id },
        data: { calendarToken: crypto.randomUUID() },
        select: { calendarToken: true },
      })
    ).calendarToken ??
    "";

  return (
    <SettingsWorkspace
      settings={{
        studioSlug: session.studioSlug,
        calendarToken,
        businessName: settings.businessName,
        ownerName: settings.ownerName,
        address: settings.address,
        taxId: settings.taxId,
        iban: settings.iban,
        bic: settings.bic,
        invoiceLocale: settings.invoiceLocale === "uk" ? "uk" : "de",
        bankName: settings.bankName,
        mfo: settings.mfo,
        fopGroupNote: settings.fopGroupNote,
        fopGroup: settings.fopGroup,
        fopIncludeEsv: settings.fopIncludeEsv,
        paymentUrl: settings.paymentUrl,
        email: settings.email,
        phone: settings.phone,
        isKleinunternehmer: settings.isKleinunternehmer,
        nextInvoiceNumber: settings.nextInvoiceNumber,
        webhookSecret: settings.webhookSecret,
        telegramChatId: settings.telegramChatId,
        telegramThreadId: settings.telegramThreadId,
        digestEnabled: settings.digestEnabled,
        digestTime: settings.digestTime,
        digestTimezone: settings.digestTimezone,
        shootReminderEnabled: settings.shootReminderEnabled,
        shootReminderHoursBefore: settings.shootReminderHoursBefore,
        quietHoursEnabled: settings.quietHoursEnabled,
        quietHoursStart: settings.quietHoursStart,
        quietHoursEnd: settings.quietHoursEnd,
        eveningReminderStart: settings.eveningReminderStart,
        deliveryReminderEnabled: settings.deliveryReminderEnabled,
        deliveryReminderDaysBefore: settings.deliveryReminderDaysBefore,
        crewReminderDaysBefore: settings.crewReminderDaysBefore,
        birthdayReminderEnabled: settings.birthdayReminderEnabled,
        birthdayReminderDaysBefore: settings.birthdayReminderDaysBefore,
        logoUrl: settings.logoUrl,
        brandColor:
          settings.brandColor && settings.brandColor !== "#18181b"
            ? settings.brandColor
            : "#FF6600",
        monthlyGoal:
          settings.monthlyGoal !== null && settings.monthlyGoal !== undefined
            ? Number(settings.monthlyGoal)
            : null,
        monthlyGoalCurrency: settings.monthlyGoalCurrency,
        publicCardEnabled: settings.publicCardEnabled,
        showPublicAvailability: settings.showPublicAvailability,
        publicLeadDaysBuffer: settings.publicLeadDaysBuffer,
        publicBioUk: settings.publicBioUk,
        publicBioDe: settings.publicBioDe,
        publicBioEn: settings.publicBioEn,
        publicInstagram: settings.publicInstagram,
        publicTelegram: settings.publicTelegram,
        publicWhatsapp: settings.publicWhatsapp,
        publicWebsite: settings.publicWebsite,
        publicLinksJson: settings.publicLinksJson,
        impressumText: settings.impressumText,
        privacyPolicyUrl: settings.privacyPolicyUrl,
      }}
    />
  );
}
