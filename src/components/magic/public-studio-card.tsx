"use client";

import { useEffect, useRef, useState } from "react";
import type { Currency } from "@prisma/client";
import {
  ArrowUpRight,
  AtSign,
  CalendarPlus,
  Clock,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
} from "lucide-react";
import {
  PublicLegalFooter,
  type PublicLegalInfo,
} from "@/components/magic/public-availability-and-legal";
import {
  PublicBriefForm,
  type BriefLang,
} from "@/components/magic/public-brief-form";
import {
  getInstagramHref,
  getTelegramHref,
  getWhatsAppHref,
} from "@/components/shared/crm-helpers";
import type { PublicCustomLink } from "@/lib/public-availability";
import { cn, formatMoney } from "@/lib/utils";

export interface PublicServicePackageCard {
  id: string;
  name: string;
  nameDe?: string | null;
  nameEn?: string | null;
  description: string | null;
  descriptionDe?: string | null;
  descriptionEn?: string | null;
  durationHours: number | null;
  deliverables: string | null;
  deliverablesDe?: string | null;
  deliverablesEn?: string | null;
  price: number;
  currency: Currency;
}

const STUDIO_CARD_COPY: Record<
  BriefLang,
  {
    bookCta: string;
    linksSection: string;
    packagesSection: string;
    bookingSection: string;
    hoursSuffix: string;
    defaultBio: string;
  }
> = {
  uk: {
    bookCta: "Записатися на зйомку",
    linksSection: "Портфоліо та корисні посилання",
    packagesSection: "Пакети та формати зйомок",
    bookingSection: "Онлайн-запит та вибір дати",
    hoursSuffix: "год",
    defaultBio:
      "Професійна фотозйомка з увагою до світла, деталей та справжніх емоцій.",
  },
  de: {
    bookCta: "Shooting-Termin anfragen",
    linksSection: "Portfolio & Links",
    packagesSection: "Pakete & Leistungen",
    bookingSection: "Unverbindliche Terminanfrage",
    hoursSuffix: "Std.",
    defaultBio:
      "Professionelle Fotografie mit Fokus auf natürliches Licht, Ästhetik und echte Momente.",
  },
  en: {
    bookCta: "Request a Photoshoot",
    linksSection: "Portfolio & Links",
    packagesSection: "Packages & Offerings",
    bookingSection: "Online Booking Inquiry",
    hoursSuffix: "h",
    defaultBio:
      "Editorial & portrait photography crafted around light, detail, and authentic moments.",
  },
};

export interface CertificatePrefillData {
  id: string;
  code: string;
  recipientName: string;
  serviceLabel: string;
  amount: number;
  currency: Currency;
}

export function PublicStudioCard({
  initialLang,
  studioSlug,
  isDefaultStudio,
  studio,
  bios,
  contacts,
  customLinks,
  packages,
  availability,
  legal,
  certificatePrefill,
}: {
  initialLang: BriefLang;
  studioSlug: string;
  isDefaultStudio: boolean;
  studio: {
    businessName: string;
    ownerName: string | null;
    address: string | null;
    logoUrl: string | null;
    brandColor: string;
  };
  bios: {
    uk: string | null;
    de: string | null;
    en: string | null;
  };
  contacts: {
    instagram: string | null;
    telegram: string | null;
    whatsapp: string | null;
    website: string | null;
    email: string | null;
    phone: string | null;
  };
  customLinks: PublicCustomLink[];
  packages: PublicServicePackageCard[];
  availability: {
    enabled: boolean;
    todayYmd: string;
    busyDates: string[];
    timeZone: string;
    studioAddress: string | null;
  };
  legal: PublicLegalInfo;
  certificatePrefill?: CertificatePrefillData;
}) {
  const [lang, setLang] = useState<BriefLang>(initialLang);
  const bookingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const hadDark = root.classList.contains("dark");
    root.classList.remove("dark");
    return () => {
      if (hadDark) root.classList.add("dark");
    };
  }, []);

  const copy = STUDIO_CARD_COPY[lang];
  const effectiveBrandColor =
    studio.brandColor && studio.brandColor !== "#18181b"
      ? studio.brandColor
      : "#FF6600";

  const activeBio =
    (lang === "de"
      ? bios.de || bios.en || bios.uk
      : lang === "en"
        ? bios.en || bios.de || bios.uk
        : bios.uk || bios.de || bios.en) || copy.defaultBio;

  const igHref = getInstagramHref(contacts.instagram);
  const tgHref = getTelegramHref(contacts.telegram);
  const waHref = getWhatsAppHref(contacts.whatsapp || contacts.phone);

  function scrollToBooking() {
    bookingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 py-8 sm:py-12">
      {/* Top Bar: Brand + UA/DE/EN Switcher */}
      <header className="flex items-center justify-between gap-3 border-b border-[#E6E0D9] pb-4">
        <div className="flex items-center gap-3">
          {isDefaultStudio ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src="/brand/bartosh-film-logo_light-bg.png"
              alt="BARTOSH Photography & Film"
              className="h-9 w-auto object-contain"
            />
          ) : studio.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={studio.logoUrl}
              alt={studio.businessName}
              className="h-9 max-w-[170px] object-contain"
            />
          ) : (
            <span className="text-lg font-semibold tracking-tight text-[#1F1A17]">
              {studio.businessName}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-[4px] border border-[#E6E0D9] bg-[#FFFFFF] p-1">
          <Globe className="ml-1.5 h-3.5 w-3.5 text-[#6B625B]" />
          {(
            [
              ["uk", "UA"],
              ["de", "DE"],
              ["en", "EN"],
            ] as const
          ).map(([code, label]) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              className={cn(
                "rounded-[3px] px-2.5 py-1 text-xs font-medium transition-colors",
                lang === code
                  ? "bg-[#1F1A17] text-[#FAF8F5]"
                  : "text-[#6B625B] hover:text-[#1F1A17]"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Editorial Studio Bio Hero (Quiet Luxury BrandBook v2.0) */}
      <section className="relative space-y-5 rounded-[6px] border border-[#E6E0D9] bg-[#FFFFFF] p-6 sm:p-9">
        <span
          className="pointer-events-none absolute right-4 top-4 h-3 w-3 border-r-2 border-t-2"
          style={{ borderColor: effectiveBrandColor }}
        />
        <span
          className="pointer-events-none absolute bottom-4 right-4 h-3 w-3 border-b-2 border-r-2"
          style={{ borderColor: effectiveBrandColor }}
        />

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="t-label text-[11px] text-[#A84300]">
              {studio.ownerName || "Photography Studio"}
            </span>
            {studio.address ? (
              <span className="inline-flex items-center gap-1 text-xs text-[#6B625B]">
                <MapPin className="h-3 w-3" />
                <span>{studio.address}</span>
              </span>
            ) : null}
          </div>

          <h1 className="font-display text-3xl font-light tracking-[-0.02em] text-[#1F1A17] sm:text-4xl">
            {studio.businessName}
          </h1>

          <div
            className="h-[2px] w-12"
            style={{ backgroundColor: effectiveBrandColor }}
          />

          <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#6B625B]">
            {activeBio}
          </p>
        </div>

        {/* Social & Contact Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {igHref ? (
            <a
              href={igHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[4px] border border-[#E6E0D9] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#1F1A17] transition-all hover:-translate-y-0.5 hover:border-[#1F1A17]"
            >
              <AtSign className="h-3.5 w-3.5" />
              <span>Instagram</span>
            </a>
          ) : null}
          {tgHref ? (
            <a
              href={tgHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[4px] border border-[#E6E0D9] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#1F1A17] transition-all hover:-translate-y-0.5 hover:border-[#1F1A17]"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Telegram</span>
            </a>
          ) : null}
          {waHref ? (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[4px] border border-[#E6E0D9] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#1F1A17] transition-all hover:-translate-y-0.5 hover:border-[#1F1A17]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp</span>
            </a>
          ) : null}
          {contacts.website ? (
            <a
              href={contacts.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[4px] border border-[#E6E0D9] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#1F1A17] transition-all hover:-translate-y-0.5 hover:border-[#1F1A17]"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Website</span>
            </a>
          ) : null}
          {contacts.email ? (
            <a
              href={`mailto:${contacts.email}`}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[4px] border border-[#E6E0D9] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#1F1A17] transition-all hover:-translate-y-0.5 hover:border-[#1F1A17]"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Email</span>
            </a>
          ) : null}
          {contacts.phone ? (
            <a
              href={`tel:${contacts.phone.replace(/[^\d+]/g, "")}`}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[4px] border border-[#E6E0D9] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#1F1A17] transition-all hover:-translate-y-0.5 hover:border-[#1F1A17]"
            >
              <Phone className="h-3.5 w-3.5" />
              <span>{contacts.phone}</span>
            </a>
          ) : null}
        </div>

        <button
          type="button"
          onClick={scrollToBooking}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[4px] border-b-2 bg-[#1F1A17] px-5 py-3 text-sm font-medium text-[#FAF8F5] transition-all duration-150 hover:bg-[#171310] active:scale-[0.99]"
          style={{ borderBottomColor: effectiveBrandColor }}
        >
          <CalendarPlus className="h-4 w-4" />
          <span>{copy.bookCta}</span>
        </button>
      </section>

      {/* Link-in-Bio Custom Buttons (up to 6) */}
      {customLinks.length > 0 ? (
        <section className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6B625B]">
            {copy.linksSection}
          </p>
          <div className="space-y-2">
            {customLinks.map((lnk, idx) => {
              const title =
                lang === "de"
                  ? lnk.labelDe
                  : lang === "en"
                    ? lnk.labelEn
                    : lnk.labelUk;
              return (
                <a
                  key={idx}
                  href={lnk.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex min-h-[48px] items-center justify-between rounded-[6px] border border-[#E6E0D9] bg-[#FFFFFF] px-4 py-3.5 text-sm font-medium text-[#1F1A17] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#1F1A17] hover:bg-[#F3EDE6]/40"
                >
                  <span>{title}</span>
                  <ArrowUpRight className="h-4 w-4 text-[#6B625B] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#1F1A17]" />
                </a>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Active Service Packages Preview */}
      {packages.length > 0 ? (
        <section className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6B625B]">
            {copy.packagesSection}
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {packages.map((pkg) => {
              const pkgName =
                lang === "de"
                  ? pkg.nameDe || pkg.name
                  : lang === "en"
                    ? pkg.nameEn || pkg.name
                    : pkg.name;
              const pkgDescription =
                lang === "de"
                  ? pkg.descriptionDe || pkg.description
                  : lang === "en"
                    ? pkg.descriptionEn || pkg.description
                    : pkg.description;
              const pkgDeliverables =
                lang === "de"
                  ? pkg.deliverablesDe || pkg.deliverables
                  : lang === "en"
                    ? pkg.deliverablesEn || pkg.deliverables
                    : pkg.deliverables;

              return (
                <div
                  key={pkg.id}
                  className="flex flex-col justify-between rounded-[6px] border border-[#E6E0D9] bg-[#FFFFFF] p-4 transition-colors hover:border-[#1F1A17]/35"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-medium text-[#1F1A17]">{pkgName}</h3>
                      <span className="t-num shrink-0 whitespace-nowrap text-sm font-semibold text-[#1F1A17]">
                        {formatMoney(pkg.price, pkg.currency)}
                      </span>
                    </div>
                    {pkg.durationHours ? (
                      <p className="t-num inline-flex items-center gap-1 text-xs text-[#6B625B]">
                        <Clock className="h-3 w-3" />
                        <span>
                          {pkg.durationHours} {copy.hoursSuffix}
                        </span>
                      </p>
                    ) : null}
                    {pkgDescription ? (
                      <p className="text-xs leading-relaxed text-[#6B625B]">
                        {pkgDescription}
                      </p>
                    ) : null}
                  </div>
                  {pkgDeliverables ? (
                    <p className="mt-3 border-t border-[#E6E0D9] pt-2 text-[11px] text-[#6B625B]">
                      {pkgDeliverables}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Embedded Trilingual Booking & Brief Form */}
      <section id="booking" ref={bookingRef} className="space-y-2.5 scroll-mt-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6B625B]">
          {copy.bookingSection}
        </p>
        {certificatePrefill ? (
          <div className="border border-[#E6E0D9] bg-[#F3E6DA] px-4 py-3 text-xs text-[#1F1A17]">
            <span className="font-mono font-semibold text-[#A84300]">
              {certificatePrefill.code}
            </span>
            {" · "}
            <span className="font-semibold">{certificatePrefill.serviceLabel}</span>
            {" ("}
            {formatMoney(certificatePrefill.amount, certificatePrefill.currency)}
            {")"}
          </div>
        ) : null}
        <PublicBriefForm
          initialLang={lang}
          controlledLang={lang}
          onLangChange={setLang}
          embedded
          studioSlug={studioSlug}
          studio={{
            businessName: studio.businessName,
            logoUrl: studio.logoUrl,
            brandColor: effectiveBrandColor,
          }}
          availability={availability}
          legal={legal}
          certificatePrefill={certificatePrefill}
        />
      </section>

      <PublicLegalFooter lang={lang} legal={legal} />
    </div>
  );
}
