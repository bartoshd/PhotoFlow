import { NextResponse, type NextRequest } from "next/server";
import { verifyCalendarFeedToken } from "@/lib/auth";
import { db } from "@/lib/db";
import { uk } from "@/lib/i18n/uk";

function formatIcsUtc(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const cleanToken = token.replace(/\.ics$/i, "");

  const settingsMatch = await db.studioSettings.findUnique({
    where: { calendarToken: cleanToken },
    select: { studioId: true, businessName: true },
  });

  let studioId = settingsMatch?.studioId ?? null;
  const calendarName = settingsMatch?.businessName
    ? `${settingsMatch.businessName} Зйомки`
    : "PhotoFlow Зйомки";

  if (!studioId) {
    const legacyOk = await verifyCalendarFeedToken(cleanToken);
    if (!legacyOk) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    studioId = "default";
  }

  const shoots = await db.shoot.findMany({
    where: { studioId, status: { not: "CANCELLED" } },
    include: {
      client: { select: { name: true, companyName: true } },
    },
    orderBy: { startTime: "asc" },
  });

  const nowStamp = formatIcsUtc(new Date());
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PhotoFlow//CRM Calendar//UK",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  for (const shoot of shoots) {
    const start = shoot.startTime;
    const end =
      shoot.endTime ?? new Date(shoot.startTime.getTime() + 2 * 60 * 60 * 1000);
    const clientLabel = shoot.client.companyName
      ? `${shoot.client.name} (${shoot.client.companyName})`
      : shoot.client.name;
    const locationParts = [shoot.locationName, shoot.locationAddress].filter(
      Boolean
    );
    const descParts = [
      `Клієнт: ${clientLabel}`,
      `Статус: ${uk.shoots.statuses[shoot.status]}`,
      shoot.locationMapsUrl ? `Карта: ${shoot.locationMapsUrl}` : null,
      shoot.clientNotes ? `Нотатки: ${shoot.clientNotes}` : null,
    ].filter(Boolean) as string[];

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${shoot.id}@photoflow`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART:${formatIcsUtc(start)}`);
    lines.push(`DTEND:${formatIcsUtc(end)}`);
    lines.push(`SUMMARY:${escapeIcsText(`${shoot.title} (${clientLabel})`)}`);
    if (locationParts.length > 0) {
      lines.push(`LOCATION:${escapeIcsText(locationParts.join(", "))}`);
    }
    lines.push(`DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`);
    lines.push("STATUS:CONFIRMED");
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");

  return new NextResponse(lines.join("\r\n") + "\r\n", {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="photoflow.ics"',
      "Cache-Control": "no-store",
    },
  });
}
