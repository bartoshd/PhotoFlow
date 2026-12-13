import { notFound } from "next/navigation";
import {
  AtSign,
  Calendar,
  Clock,
  ExternalLink,
  MapPin,
  Phone,
  Send,
  Users,
  Wallet,
} from "lucide-react";
import { db } from "@/lib/db";
import { uk } from "@/lib/i18n/uk";
import { getStudioTimezone } from "@/lib/studio-timezone";
import {
  formatDateTimeUk,
  formatMoney,
  resolveShootLocationDisplay,
} from "@/lib/utils";
import { ConfirmAttendanceButton } from "@/components/magic/confirm-attendance-button";
import { ShootStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function CrewMagicLinkPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const assignment = await db.shootContractor.findUnique({
    where: { accessToken: token },
    include: {
      contractor: {
        select: { id: true, name: true },
      },
      shoot: {
        select: {
          studioId: true,
          title: true,
          status: true,
          startTime: true,
          endTime: true,
          locationName: true,
          locationAddress: true,
          locationMapsUrl: true,
          crewNotes: true,
          crew: {
            select: {
              id: true,
              role: true,
              callTime: true,
              contractor: {
                select: {
                  id: true,
                  name: true,
                  phone: true,
                  telegram: true,
                  instagram: true,
                  facebook: true,
                  avatarUrl: true,
                },
              },
            },
            orderBy: { contractor: { name: "asc" } },
          },
        },
      },
    },
  });

  if (!assignment) {
    notFound();
  }

  const [studioTz, settings] = await Promise.all([
    getStudioTimezone(assignment.shoot.studioId),
    db.studioSettings.findUnique({
      where: { studioId: assignment.shoot.studioId },
      select: { businessName: true, logoUrl: true, brandColor: true },
    }),
  ]);
  void studioTz;

  const otherCrew = assignment.shoot.crew.filter(
    (m) => m.id !== assignment.id
  );
  const personalCallTime = assignment.callTime ?? assignment.shoot.startTime;
  const brandName = settings?.businessName || "BARTOSH Photography";

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {settings?.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logoUrl}
                alt={brandName}
                className="h-9 max-w-[140px] object-contain"
              />
            ) : (
              <div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/bartosh-logo_light-bg.svg"
                  alt="BARTOSH photography"
                  className="h-7 w-auto dark:hidden"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/bartosh-logo_dark-bg.svg"
                  alt="BARTOSH photography"
                  className="hidden h-7 w-auto dark:block"
                />
              </div>
            )}
            <div className="border-l pl-3">
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
                Call Sheet
              </p>
            </div>
          </div>
          <ShootStatusBadge status={assignment.shoot.status} />
        </div>

        <Card className="shadow-sm">
          <CardHeader className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{assignment.role}</Badge>
              <span className="text-sm font-medium text-muted-foreground">
                {assignment.contractor.name}
              </span>
            </div>
            <CardTitle className="text-2xl font-bold tracking-tight">
              {assignment.shoot.title}
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-5 text-sm">
            <ConfirmAttendanceButton
              accessToken={assignment.accessToken}
              initialConfirmed={assignment.isConfirmed}
              initialConfirmedAt={
                assignment.confirmedAt
                  ? assignment.confirmedAt.toISOString()
                  : null
              }
            />

            <div className="space-y-3 rounded-lg border bg-muted/60 p-3.5">
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold">Ваш час прибуття (Call Time)</p>
                  <p className="text-base font-bold">
                    {formatDateTimeUk(personalCallTime)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div>
                  <p className="font-medium">Загальний розклад зйомки</p>
                  <p className="text-muted-foreground">
                    {formatDateTimeUk(assignment.shoot.startTime)}
                    {assignment.shoot.endTime
                      ? ` — ${formatDateTimeUk(assignment.shoot.endTime)}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="space-y-1">
                  {(() => {
                    const loc = resolveShootLocationDisplay({
                      locationName: assignment.shoot.locationName,
                      locationAddress: assignment.shoot.locationAddress,
                      locationMapsUrl: assignment.shoot.locationMapsUrl,
                      emptyLabel: "Локація уточнюється",
                    });
                    return (
                      <>
                        <p className="font-medium">{loc.heading}</p>
                        {loc.subline ? (
                          <p className="text-muted-foreground">{loc.subline}</p>
                        ) : null}
                      </>
                    );
                  })()}
                  {assignment.shoot.locationMapsUrl ? (
                    <a
                      href={assignment.shoot.locationMapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border bg-card px-3 py-1.5 text-xs font-medium text-sky-700 shadow-2xs hover:bg-muted dark:text-sky-300"
                    >
                      <span>Відкрити в Google Maps</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center gap-2.5 border-t pt-2.5">
                <Wallet className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>
                  Гонорар:{" "}
                  <strong>
                    {formatMoney(Number(assignment.fee), assignment.currency)}
                  </strong>{" "}
                  ({assignment.isPaid ? uk.common.paid : uk.common.unpaid})
                </span>
              </div>
            </div>

            {assignment.shoot.crewNotes ? (
              <div className="space-y-1 rounded-lg border p-3.5">
                <p className="text-xs font-semibold text-muted-foreground">
                  {uk.shoots.fields.crewNotes}
                </p>
                <p className="whitespace-pre-wrap">{assignment.shoot.crewNotes}</p>
              </div>
            ) : null}

            {/* Other Crew Contacts */}
            <div className="space-y-2.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Users className="h-3.5 w-3.5" />
                Контакти команди на майданчику
              </p>

              {otherCrew.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Інших учасників команди на цій зйомці немає.
                </p>
              ) : (
                <div className="space-y-2">
                  {otherCrew.map((member) => (
                    <div
                      key={member.id}
                      className="rounded-lg border p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {member.contractor.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={member.contractor.avatarUrl}
                            alt={member.contractor.name}
                            className="h-7 w-7 rounded-full border object-cover"
                          />
                        ) : null}
                        <span className="text-sm font-semibold">
                          {member.contractor.name}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {member.role}
                        </Badge>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                        {member.contractor.phone ? (
                          <a
                            href={`tel:${member.contractor.phone}`}
                            className="inline-flex items-center gap-1 hover:text-foreground"
                          >
                            <Phone className="h-3 w-3" />
                            {member.contractor.phone}
                          </a>
                        ) : null}
                        {member.contractor.telegram ? (
                          <span className="inline-flex items-center gap-1">
                            <Send className="h-3 w-3" />
                            {member.contractor.telegram}
                          </span>
                        ) : null}
                        {member.contractor.instagram ? (
                          <span className="inline-flex items-center gap-1">
                            <AtSign className="h-3 w-3" />
                            {member.contractor.instagram}
                          </span>
                        ) : null}
                        {member.contractor.facebook ? (
                          <a
                            href={
                              member.contractor.facebook.startsWith("http")
                                ? member.contractor.facebook
                                : `https://www.facebook.com/${member.contractor.facebook.replace(/^@/, "")}`
                            }
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 hover:text-foreground hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Facebook
                          </a>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
