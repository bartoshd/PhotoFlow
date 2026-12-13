import { SettingsWorkspace } from "@/components/settings/settings-workspace";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await db.studioSettings.upsert({
    where: { id: "default" },
    create: { id: "default" },
    update: {},
  });

  return (
    <SettingsWorkspace
      settings={{
        businessName: settings.businessName,
        ownerName: settings.ownerName,
        address: settings.address,
        taxId: settings.taxId,
        iban: settings.iban,
        bic: settings.bic,
        email: settings.email,
        phone: settings.phone,
        isKleinunternehmer: settings.isKleinunternehmer,
        nextInvoiceNumber: settings.nextInvoiceNumber,
        webhookSecret: settings.webhookSecret,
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
      }}
    />
  );
}
