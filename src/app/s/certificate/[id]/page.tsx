import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

type CertLang = "uk" | "de" | "en";

const COPY: Record<
  CertLang,
  {
    kicker: string;
    title: string;
    slogan: string;
    forLabel: string;
    fromLabel: string;
    serviceLabel: string;
    valueLabel: string;
    codeLabel: string;
    validUntil: string;
    noExpiry: string;
    downloadPdf: string;
    activeBadge: string;
    redeemedBadge: string;
    expiredBadge: string;
    bookShoot: string;
    localeTag: string;
  }
> = {
  uk: {
    kicker: "ПОДАРУНКОВИЙ СЕРТИФІКАТ",
    title: "Сертифікат на фотозйомку",
    slogan: "Мистецтво справжніх моментів",
    forLabel: "Для кого",
    fromLabel: "Від кого",
    serviceLabel: "Послуга / Формат",
    valueLabel: "Номінал",
    codeLabel: "Код",
    validUntil: "Дійсний до",
    noExpiry: "Безстроковий",
    downloadPdf: "Завантажити PDF (з QR-кодом)",
    activeBadge: "Активний",
    redeemedBadge: "Використано",
    expiredBadge: "Термін дії минув",
    bookShoot: "Записатися на зйомку",
    localeTag: "uk-UA",
  },
  de: {
    kicker: "GESCHENKGUTSCHEIN",
    title: "Gutschein für ein Fotoshooting",
    slogan: "Die Kunst echter Momente",
    forLabel: "Für",
    fromLabel: "Von",
    serviceLabel: "Leistung / Paket",
    valueLabel: "Wert",
    codeLabel: "Code",
    validUntil: "Gültig bis",
    noExpiry: "Unbegrenzt gültig",
    downloadPdf: "PDF herunterladen (mit QR-Code)",
    activeBadge: "Aktiv",
    redeemedBadge: "Eingelöst",
    expiredBadge: "Abgelaufen",
    bookShoot: "Shooting anfragen",
    localeTag: "de-DE",
  },
  en: {
    kicker: "GIFT CERTIFICATE",
    title: "Photoshoot Gift Voucher",
    slogan: "The ART of real moments",
    forLabel: "Presented to",
    fromLabel: "From",
    serviceLabel: "Experience / Package",
    valueLabel: "Value",
    codeLabel: "Code",
    validUntil: "Valid until",
    noExpiry: "No expiration",
    downloadPdf: "Download PDF (with QR code)",
    activeBadge: "Active",
    redeemedBadge: "Redeemed",
    expiredBadge: "Expired",
    bookShoot: "Request a Photoshoot",
    localeTag: "en-US",
  },
};

export default async function PublicCertificatePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const { id } = await params;
  const { lang: langParam } = await searchParams;

  const cert = await db.giftCertificate.findUnique({
    where: { id },
  });

  if (!cert) {
    notFound();
  }

  const [studio, studioRecord] = await Promise.all([
    db.studioSettings.findUnique({
      where: { studioId: cert.studioId },
    }),
    db.studio.findUnique({
      where: { id: cert.studioId },
      select: { slug: true },
    }),
  ]);

  const effectiveLang: CertLang =
    langParam === "uk" || langParam === "de" || langParam === "en"
      ? langParam
      : cert.language === "de" || cert.language === "en"
        ? cert.language
        : "uk";

  const t = COPY[effectiveLang];
  const isDefaultStudio = cert.studioId === "default";
  const spark = studio?.brandColor || "#FF6600";
  const isRedeemed = Boolean(cert.redeemedShootId);
  const isExpired =
    !isRedeemed && Boolean(cert.expiresAt && cert.expiresAt.getTime() < Date.now());

  const validStr = cert.expiresAt
    ? new Intl.DateTimeFormat(t.localeTag, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(cert.expiresAt)
    : t.noExpiry;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1F1A17]">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-14">
        {/* Top bar: studio + language switcher */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E0D9] pb-4">
          <div className="flex items-center gap-3">
            {isDefaultStudio ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src="/brand/bartosh-film-logo_light-bg.svg"
                alt="BARTOSH Photography & Film"
                className="h-9 w-auto"
              />
            ) : studio?.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={studio.logoUrl}
                alt={studio.businessName}
                className="h-9 w-auto object-contain"
              />
            ) : (
              <span className="text-sm font-semibold uppercase tracking-[0.22em] text-[#1F1A17]">
                {studio?.businessName ?? "PhotoFlow Studio"}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 rounded-[4px] border border-[#E6E0D9] bg-white p-1">
            {(["uk", "de", "en"] as const).map((code) => (
              <Link
                key={code}
                href={`/s/certificate/${cert.id}?lang=${code}`}
                className={`rounded-[3px] px-2.5 py-1 text-xs font-medium transition-colors ${
                  effectiveLang === code
                    ? "bg-[#1F1A17] text-[#FAF8F5]"
                    : "text-[#6B625B] hover:text-[#1F1A17]"
                }`}
              >
                {code === "uk" ? "UA" : code.toUpperCase()}
              </Link>
            ))}
          </div>
        </div>

        {/* Fine-Art Print Voucher (0px sharp corners, Dual-Track Dark Spine + Cotton Paper) */}
        <div className="grid grid-cols-1 overflow-hidden border border-[#E6E0D9] bg-white shadow-[0_18px_50px_-24px_rgba(31,26,23,0.18)] md:grid-cols-[260px_1fr]">
          {/* Left Dark Cinema Spine */}
          <div
            className="relative flex flex-col justify-between bg-[#171310] p-7 text-[#F5F1EC] md:border-r-2"
            style={{ borderRightColor: spark }}
          >
            <div>
              {isDefaultStudio ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/brand/bartosh-film-logo_dark-bg.svg"
                  alt="BARTOSH Photography & Film"
                  className="h-9 w-auto"
                />
              ) : (
                <p className="text-base font-semibold uppercase tracking-[0.2em] text-[#F5F1EC]">
                  {studio?.businessName ?? "PhotoFlow"}
                </p>
              )}
              <p className="mt-3 text-xs tracking-wide text-[#B5ACA4]">
                {t.slogan}
              </p>
            </div>

            <div className="my-8 space-y-1.5">
              <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-[#B5ACA4]">
                {t.valueLabel}
              </p>
              <p className="font-mono text-3xl font-bold tracking-tight text-[#F5F1EC]">
                {formatMoney(Number(cert.amount), cert.currency)}
              </p>
              <div className="h-[2px] w-10" style={{ backgroundColor: spark }} />
            </div>

            <div className="space-y-1 border-t border-[#3A332D] pt-4">
              <p className="text-[10px] uppercase tracking-[0.24em] text-[#B5ACA4]">
                {t.codeLabel}
              </p>
              <p className="font-mono text-sm font-semibold tracking-wider text-[#F5F1EC]">
                {cert.code}
              </p>
            </div>
          </div>

          {/* Right Cotton Paper Editorial Body */}
          <div className="relative flex flex-col justify-between p-7 sm:p-10">
            {/* Viewfinder corner ticks */}
            <span
              className="pointer-events-none absolute right-4 top-4 h-3 w-3 border-r-2 border-t-2"
              style={{ borderColor: spark }}
            />
            <span
              className="pointer-events-none absolute bottom-4 right-4 h-3 w-3 border-b-2 border-r-2"
              style={{ borderColor: spark }}
            />

            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#A84300]">
                  {t.kicker}
                </p>
                {isRedeemed ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B625B]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{t.redeemedBadge}</span>
                  </span>
                ) : isExpired ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
                    <span>{t.expiredBadge}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F1A17]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                    <span>{t.activeBadge}</span>
                  </span>
                )}
              </div>

              <h1 className="text-2xl font-light tracking-[-0.02em] text-[#1F1A17] sm:text-3xl">
                {t.title}
              </h1>

              {/* Tactile Sand Panel */}
              <div className="space-y-4 bg-[#F3E6DA] p-5 sm:p-6">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#6B625B]">
                    {t.forLabel}
                  </p>
                  <p className="mt-1 text-xl font-semibold text-[#1F1A17] sm:text-2xl">
                    {cert.recipientName}
                  </p>
                </div>

                <div className="border-t border-[#E6E0D9] pt-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#6B625B]">
                    {t.serviceLabel}
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#1F1A17] sm:text-base">
                    {cert.serviceLabel}
                  </p>
                </div>
              </div>

              {cert.notes ? (
                <p className="border-l-2 border-[#E6E0D9] pl-3.5 text-sm italic leading-relaxed text-[#6B625B]">
                  “{cert.notes}”
                </p>
              ) : null}
            </div>

            <div className="mt-8 space-y-5 border-t border-[#E6E0D9] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B625B]">
                <span>
                  {t.fromLabel}:{" "}
                  <strong className="font-medium text-[#1F1A17]">
                    {cert.buyerName}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>
                    {t.validUntil}:{" "}
                    <strong className="font-medium text-[#1F1A17]">
                      {validStr}
                    </strong>
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  asChild
                  className="rounded-[4px] bg-[#1F1A17] text-[#FAF8F5] hover:bg-[#171310]"
                >
                  <a
                    href={`/api/certificates/public/${cert.id}/pdf?lang=${effectiveLang}`}
                    download
                  >
                    <Download className="mr-2 h-4 w-4" />
                    <span>{t.downloadPdf}</span>
                  </a>
                </Button>

                {studioRecord?.slug ? (
                  <Button
                    asChild
                    variant="outline"
                    className="rounded-[4px] border-[#E6E0D9] text-[#1F1A17] hover:bg-[#F3E6DA]/50"
                  >
                    <Link
                      href={`/s/studio/${studioRecord.slug}?lang=${effectiveLang}&cert=${encodeURIComponent(cert.id)}#booking`}
                    >
                      <span>{t.bookShoot}</span>
                      <ExternalLink className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Studio Contact Footer */}
        {(studio?.phone || studio?.email || studio?.address) ? (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-5 text-xs text-[#6B625B]">
            {studio.phone ? (
              <a
                href={`tel:${studio.phone}`}
                className="inline-flex items-center gap-1.5 hover:text-[#1F1A17]"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>{studio.phone}</span>
              </a>
            ) : null}
            {studio.email ? (
              <a
                href={`mailto:${studio.email}`}
                className="inline-flex items-center gap-1.5 hover:text-[#1F1A17]"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>{studio.email}</span>
              </a>
            ) : null}
            {studio.address ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                <span>{studio.address}</span>
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
