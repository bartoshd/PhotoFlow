import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, CheckCircle2, Download, ExternalLink, Gift, Mail, MapPin, Phone, Sparkles } from "lucide-react";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

type CertLang = "uk" | "de" | "en";

const COPY: Record<
  CertLang,
  {
    kicker: string;
    title: string;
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
    forLabel: "Для кого",
    fromLabel: "Від кого",
    serviceLabel: "Послуга / Формат",
    valueLabel: "Номінал",
    codeLabel: "Код сертифіката",
    validUntil: "Дійсний до",
    noExpiry: "Безстроковий",
    downloadPdf: "Завантажити PDF (з QR-кодом)",
    activeBadge: "Активний",
    redeemedBadge: "Вже використано",
    expiredBadge: "Термін дії минув",
    bookShoot: "Записатися на зйомку",
    localeTag: "uk-UA",
  },
  de: {
    kicker: "GESCHENKGUTSCHEIN",
    title: "Gutschein für ein Fotoshooting",
    forLabel: "Für",
    fromLabel: "Von",
    serviceLabel: "Leistung / Paket",
    valueLabel: "Wert",
    codeLabel: "Gutscheincode",
    validUntil: "Gültig bis",
    noExpiry: "Unbegrenzt gültig",
    downloadPdf: "PDF herunterladen (mit QR-Code)",
    activeBadge: "Aktiv",
    redeemedBadge: "Bereits eingelöst",
    expiredBadge: "Abgelaufen",
    bookShoot: "Shooting buchen",
    localeTag: "de-DE",
  },
  en: {
    kicker: "GIFT CERTIFICATE",
    title: "Photoshoot Gift Voucher",
    forLabel: "Presented to",
    fromLabel: "From",
    serviceLabel: "Experience / Package",
    valueLabel: "Value",
    codeLabel: "Voucher Code",
    validUntil: "Valid until",
    noExpiry: "No expiration",
    downloadPdf: "Download PDF (with QR code)",
    activeBadge: "Active",
    redeemedBadge: "Already redeemed",
    expiredBadge: "Expired",
    bookShoot: "Book your shoot",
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
  const accent = studio?.brandColor || "#FF6600";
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
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-14">
        {/* Top bar: studio + language switcher */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {studio?.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={studio.logoUrl}
                alt={studio.businessName}
                className="h-9 w-auto object-contain"
              />
            ) : null}
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6B625B]">
                {studio?.businessName ?? "PhotoFlow Studio"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-md border border-[#E5DFD9] bg-white p-1">
            {(["uk", "de", "en"] as const).map((code) => (
              <Link
                key={code}
                href={`/s/certificate/${cert.id}?lang=${code}`}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                  effectiveLang === code
                    ? "bg-[#1F1A17] text-white"
                    : "text-[#6B625B] hover:text-[#1F1A17]"
                }`}
              >
                {code === "uk" ? "UA" : code.toUpperCase()}
              </Link>
            ))}
          </div>
        </div>

        {/* Certificate Editorial Card */}
        <div className="overflow-hidden rounded-lg border border-[#E5DFD9] bg-white shadow-sm">
          <div className="h-2 w-full" style={{ backgroundColor: accent }} />

          <div className="space-y-6 p-6 sm:p-10">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em]"
                  style={{ color: accent }}
                >
                  <Gift className="h-3.5 w-3.5" />
                  <span>{t.kicker}</span>
                </p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  {t.title}
                </h1>
              </div>

              <div className="flex flex-col items-end gap-1.5">
                {isRedeemed ? (
                  <Badge className="gap-1 bg-slate-200 text-slate-800 hover:bg-slate-200">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{t.redeemedBadge}</span>
                  </Badge>
                ) : isExpired ? (
                  <Badge variant="destructive">{t.expiredBadge}</Badge>
                ) : (
                  <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{t.activeBadge}</span>
                  </Badge>
                )}
                <span className="font-mono text-xs text-[#6B625B]">
                  {t.codeLabel}: <strong className="text-[#1F1A17]">{cert.code}</strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 border-y border-[#ECE6E0] py-6 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B625B]">
                  {t.forLabel}
                </p>
                <p className="mt-1 text-2xl font-bold text-[#1F1A17]">
                  {cert.recipientName}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B625B]">
                  {t.valueLabel}
                </p>
                <p
                  className="mt-1 font-mono text-2xl font-bold"
                  style={{ color: accent }}
                >
                  {formatMoney(Number(cert.amount), cert.currency)}
                </p>
              </div>

              <div className="sm:col-span-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B625B]">
                  {t.serviceLabel}
                </p>
                <p className="mt-1 text-base font-semibold text-[#1F1A17]">
                  {cert.serviceLabel}
                </p>
                {cert.notes ? (
                  <p className="mt-2 rounded-md bg-[#FAF8F5] p-3 text-sm italic text-[#5B524C]">
                    “{cert.notes}”
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-[#5B524C]">
              <div>
                <span className="text-xs uppercase tracking-wider text-[#6B625B]">
                  {t.fromLabel}:{" "}
                </span>
                <strong className="text-[#1F1A17]">{cert.buyerName}</strong>
              </div>
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-[#6B625B]" />
                <span>
                  {t.validUntil}: <strong className="text-[#1F1A17]">{validStr}</strong>
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button
                asChild
                className="gap-2 text-white"
                style={{ backgroundColor: accent }}
              >
                <a
                  href={`/api/certificates/public/${cert.id}/pdf?lang=${effectiveLang}`}
                  download
                >
                  <Download className="h-4 w-4" />
                  <span>{t.downloadPdf}</span>
                </a>
              </Button>

              {studioRecord?.slug ? (
                <Button asChild variant="outline" className="gap-2 border-[#E5DFD9]">
                  <Link href={`/s/studio/${studioRecord.slug}`}>
                    <span>{t.bookShoot}</span>
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </Button>
              ) : null}
            </div>
          </div>
        </div>

        {/* Studio Contact Footer */}
        {(studio?.phone || studio?.email || studio?.address) ? (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs text-[#6B625B]">
            {studio.phone ? (
              <a href={`tel:${studio.phone}`} className="inline-flex items-center gap-1 hover:text-[#1F1A17]">
                <Phone className="h-3.5 w-3.5" />
                <span>{studio.phone}</span>
              </a>
            ) : null}
            {studio.email ? (
              <a href={`mailto:${studio.email}`} className="inline-flex items-center gap-1 hover:text-[#1F1A17]">
                <Mail className="h-3.5 w-3.5" />
                <span>{studio.email}</span>
              </a>
            ) : null}
            {studio.address ? (
              <span className="inline-flex items-center gap-1">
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
