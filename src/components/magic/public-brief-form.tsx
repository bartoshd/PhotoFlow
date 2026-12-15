"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  MapPin,
  Send,
} from "lucide-react";
import {
  PublicAvailabilityCalendar,
  PublicGoldenHourHint,
  PublicLegalFooter,
  type PublicLegalInfo,
} from "@/components/magic/public-availability-and-legal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type BriefLang = "uk" | "de" | "en";

const BRIEF_COPY: Record<
  BriefLang,
  {
    badge: string;
    heading: string;
    subheading: string;
    sectionContact: string;
    sectionShoot: string;
    sectionVision: string;
    nameLabel: string;
    namePlaceholder: string;
    emailLabel: string;
    phoneLabel: string;
    instagramLabel: string;
    facebookLabel: string;
    telegramLabel: string;
    shootTypeLabel: string;
    desiredDateLabel: string;
    preferredSlotLabel: string;
    preferredSlots: { value: string; label: string }[];
    locationLabel: string;
    locationPlaceholder: string;
    budgetLabel: string;
    budgetPlaceholder: string;
    moodLabel: string;
    moodPlaceholder: string;
    referencesLabel: string;
    referencesPlaceholder: string;
    gdprConsentLabel: string;
    gdprRequiredError: string;
    submit: string;
    submitting: string;
    successTitle: string;
    successBody: string;
    submitAnother: string;
    shootTypes: { value: string; label: string }[];
    contactRequiredError: string;
  }
> = {
  uk: {
    badge: "Онлайн-бріф на зйомку",
    heading: "Розкажіть про вашу ідею",
    subheading:
      "Заповніть короткий бріф, щоб я зміг підготувати концепцію, локації та точну пропозицію.",
    sectionContact: "Контактна інформація",
    sectionShoot: "Деталі зйомки",
    sectionVision: "Настрій, стиль та референси",
    nameLabel: "Ваше ім’я *",
    namePlaceholder: "Олена Коваленко",
    emailLabel: "Email",
    phoneLabel: "Телефон / WhatsApp",
    instagramLabel: "Instagram",
    facebookLabel: "Facebook",
    telegramLabel: "Telegram",
    shootTypeLabel: "Формат зйомки",
    desiredDateLabel: "Бажана дата",
    preferredSlotLabel: "Бажаний час доби",
    preferredSlots: [
      { value: "Flexible", label: "Будь-коли / гнучко" },
      { value: "GoldenHour", label: "Золота година (перед заходом) ☀️" },
      { value: "Morning", label: "Зранку" },
      { value: "Afternoon", label: "Вдень" },
      { value: "Evening", label: "Ввечері" },
    ],
    locationLabel: "Місто або локація",
    locationPlaceholder: "Кельн / Київ / студія / на природі",
    budgetLabel: "Орієнтовний бюджет",
    budgetPlaceholder: "напр. 300 EUR",
    moodLabel: "Ідея, побажання та настрій кадрів",
    moodPlaceholder:
      "Опишіть, для чого потрібні фото (особистий бренд, лавсторі, сайт), образи, настрій...",
    referencesLabel: "Посилання на референси (Pinterest / Instagram / Drive)",
    referencesPlaceholder: "https://pinterest.com/...",
    gdprConsentLabel:
      "Я погоджуюсь на обробку вказаних контактних даних для відповіді на мій запит (DSGVO / GDPR).",
    gdprRequiredError:
      "Будь ласка, підтвердіть згоду на обробку даних для зворотного зв’язку.",
    submit: "Надіслати запит на зйомку",
    submitting: "Надсилання...",
    successTitle: "Дякуємо! Бріф успішно надіслано",
    successBody:
      "Ваша заявка вже передана фотографу. Я перегляну деталі та зв’яжуся з вами найближчим часом.",
    submitAnother: "Заповнити ще один бріф",
    contactRequiredError:
      "Вкажіть хоча б один контакт (Email, телефон, Instagram, Facebook або Telegram).",
    shootTypes: [
      { value: "Portrait", label: "Портрет / Особистий бренд" },
      { value: "Wedding", label: "Весілля / Love Story" },
      { value: "Business", label: "Бізнес / Комерційна" },
      { value: "Reportage", label: "Репортаж / Подія" },
      { value: "Family", label: "Сімейна" },
      { value: "Graduation", label: "Випускні альбоми (школа / садок)" },
      { value: "Other", label: "Інший формат" },
    ],
  },
  de: {
    badge: "Shooting-Briefing",
    heading: "Erzählen Sie mir von Ihrer Idee",
    subheading:
      "Füllen Sie dieses kurze Briefing aus, damit ich ein passendes Konzept und Angebot für Ihr Shooting vorbereiten kann.",
    sectionContact: "Kontaktdaten",
    sectionShoot: "Shooting-Details",
    sectionVision: "Stil, Stimmung & Referenzen",
    nameLabel: "Ihr Name *",
    namePlaceholder: "Anna Müller",
    emailLabel: "E-Mail",
    phoneLabel: "Telefon / WhatsApp",
    instagramLabel: "Instagram",
    facebookLabel: "Facebook",
    telegramLabel: "Telegram",
    shootTypeLabel: "Art des Shootings",
    desiredDateLabel: "Wunschdatum",
    preferredSlotLabel: "Bevorzugte Tageszeit",
    preferredSlots: [
      { value: "Flexible", label: "Zeitlich flexibel" },
      { value: "GoldenHour", label: "Goldene Stunde (Abendsonne) ☀️" },
      { value: "Morning", label: "Morgens" },
      { value: "Afternoon", label: "Tagsüber" },
      { value: "Evening", label: "Abends" },
    ],
    locationLabel: "Stadt oder Location",
    locationPlaceholder: "Köln / Bonn / Studio / Outdoor",
    budgetLabel: "Ungefähres Budget",
    budgetPlaceholder: "z. B. 300 EUR",
    moodLabel: "Idee, Wünsche & Bildstil",
    moodPlaceholder:
      "Wofür sind die Fotos gedacht (Personal Branding, Paarshooting, Website), welche Outfits oder Stimmung wünschen Sie sich?",
    referencesLabel: "Referenz-Links (Pinterest / Instagram / Drive)",
    referencesPlaceholder: "https://pinterest.com/...",
    gdprConsentLabel:
      "Ich willige ein, dass meine Angaben zur Kontaktaufnahme und Bearbeitung meiner Anfrage gemäß DSGVO verarbeitet werden.",
    gdprRequiredError:
      "Bitte bestätigen Sie den Datenschutzhinweis (DSGVO), um die Anfrage abzusenden.",
    submit: "Unverbindlich anfragen",
    submitting: "Wird gesendet...",
    successTitle: "Vielen Dank! Ihr Briefing wurde gesendet",
    successBody:
      "Ihre Anfrage ist eingegangen. Ich schaue mir alle Details an und melde mich in Kürze bei Ihnen.",
    submitAnother: "Weiteres Briefing ausfüllen",
    contactRequiredError:
      "Bitte geben Sie mindestens eine Kontaktmöglichkeit an (E-Mail, Telefon, Instagram, Facebook oder Telegram).",
    shootTypes: [
      { value: "Portrait", label: "Portrait / Personal Branding" },
      { value: "Wedding", label: "Hochzeit / Couple" },
      { value: "Business", label: "Business / Marke" },
      { value: "Reportage", label: "Event / Reportage" },
      { value: "Family", label: "Familie" },
      { value: "Graduation", label: "Abschlussalben / Schulfotografie" },
      { value: "Other", label: "Sonstiges" },
    ],
  },
  en: {
    badge: "Photoshoot Brief",
    heading: "Tell me about your vision",
    subheading:
      "Share a few details about your upcoming shoot so I can prepare tailored locations, mood, and pricing.",
    sectionContact: "Contact Information",
    sectionShoot: "Shoot Details",
    sectionVision: "Mood, Style & References",
    nameLabel: "Your name *",
    namePlaceholder: "Jane Doe",
    emailLabel: "Email",
    phoneLabel: "Phone / WhatsApp",
    instagramLabel: "Instagram",
    facebookLabel: "Facebook",
    telegramLabel: "Telegram",
    shootTypeLabel: "Shoot Type",
    desiredDateLabel: "Preferred Date",
    preferredSlotLabel: "Preferred Time of Day",
    preferredSlots: [
      { value: "Flexible", label: "Flexible / Anytime" },
      { value: "GoldenHour", label: "Golden Hour (Sunset light) ☀️" },
      { value: "Morning", label: "Morning" },
      { value: "Afternoon", label: "Afternoon" },
      { value: "Evening", label: "Evening" },
    ],
    locationLabel: "City or Location",
    locationPlaceholder: "Cologne / Kyiv / Studio / Outdoors",
    budgetLabel: "Estimated Budget",
    budgetPlaceholder: "e.g. 300 EUR",
    moodLabel: "Concept, wishes & vibe",
    moodPlaceholder:
      "What are the photos for (personal brand, couple, editorial), preferred outfits, lighting, mood...",
    referencesLabel: "Reference Links (Pinterest / Instagram / Drive)",
    referencesPlaceholder: "https://pinterest.com/...",
    gdprConsentLabel:
      "I agree that my contact details will be processed solely to respond to my photoshoot inquiry (GDPR).",
    gdprRequiredError: "Please confirm data processing consent to send your request.",
    submit: "Send Inquiry",
    submitting: "Sending...",
    successTitle: "Thank you! Your brief has been sent",
    successBody:
      "Your inquiry is now in my workflow. I’ll review your vision and get back to you shortly.",
    submitAnother: "Submit another brief",
    contactRequiredError:
      "Please share at least one contact method (Email, Phone, Instagram, Facebook, or Telegram).",
    shootTypes: [
      { value: "Portrait", label: "Portrait / Personal Brand" },
      { value: "Wedding", label: "Wedding / Couple" },
      { value: "Business", label: "Business / Commercial" },
      { value: "Reportage", label: "Event / Reportage" },
      { value: "Family", label: "Family" },
      { value: "Graduation", label: "Graduation Albums / School" },
      { value: "Other", label: "Other" },
    ],
  },
};

export function PublicBriefForm({
  initialLang,
  studioSlug,
  studio,
  availability,
  legal,
  embedded = false,
  controlledLang,
  onLangChange,
  certificatePrefill,
}: {
  initialLang: BriefLang;
  studioSlug?: string;
  studio: {
    businessName: string;
    logoUrl: string | null;
    brandColor: string;
  };
  availability?: {
    enabled: boolean;
    todayYmd: string;
    busyDates: string[];
    timeZone: string;
    studioAddress?: string | null;
  };
  legal?: PublicLegalInfo;
  embedded?: boolean;
  controlledLang?: BriefLang;
  onLangChange?: (lang: BriefLang) => void;
  certificatePrefill?: {
    id: string;
    code: string;
    recipientName: string;
    serviceLabel: string;
    amount: number;
    currency: string;
  };
}) {
  const [internalLang, setInternalLang] = useState<BriefLang>(initialLang);
  const lang = controlledLang ?? internalLang;
  const setLang = onLangChange ?? setInternalLang;
  const [clientName, setClientName] = useState(
    certificatePrefill?.recipientName ?? ""
  );
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [instagram, setInstagram] = useState("");
  const [facebook, setFacebook] = useState("");
  const [telegram, setTelegram] = useState("");
  const [shootType, setShootType] = useState("Portrait");
  const [desiredDate, setDesiredDate] = useState("");
  const [preferredSlot, setPreferredSlot] = useState("Flexible");
  const [location, setLocation] = useState("");
  const [budget, setBudget] = useState(
    certificatePrefill
      ? `${certificatePrefill.amount} ${certificatePrefill.currency}`
      : ""
  );
  const [moodNotes, setMoodNotes] = useState(
    certificatePrefill
      ? `${certificatePrefill.code}: ${certificatePrefill.serviceLabel}`
      : ""
  );
  const [referencesText, setReferencesText] = useState("");
  const [gdprConsent, setGdprConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    const hadDark = root.classList.contains("dark");
    root.classList.remove("dark");
    return () => {
      if (hadDark) root.classList.add("dark");
    };
  }, []);

  const t = BRIEF_COPY[lang];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (
      !email.trim() &&
      !phone.trim() &&
      !instagram.trim() &&
      !facebook.trim() &&
      !telegram.trim()
    ) {
      setError(t.contactRequiredError);
      return;
    }

    if (!gdprConsent) {
      setError(t.gdprRequiredError);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/briefs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studioSlug,
          certificateId: certificatePrefill?.id,
          language: lang,
          clientName,
          email,
          phone,
          instagram,
          facebook,
          telegram,
          shootType,
          desiredDate,
          preferredSlot,
          location,
          budget,
          moodNotes,
          referencesText,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Error");
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setSubmitted(false);
    setClientName("");
    setEmail("");
    setPhone("");
    setInstagram("");
    setFacebook("");
    setTelegram("");
    setDesiredDate("");
    setPreferredSlot("Flexible");
    setLocation("");
    setBudget("");
    setMoodNotes("");
    setReferencesText("");
    setGdprConsent(false);
    setError(null);
  }

  const effectiveBrandColor =
    studio.brandColor && studio.brandColor !== "#18181b"
      ? studio.brandColor
      : "#FF6600";

  return (
    <div
      className={cn(
        "space-y-6",
        !embedded && "mx-auto max-w-2xl px-4 py-8"
      )}
    >
      {/* Studio Brand + Language Switcher */}
      {!embedded ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {studio.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={studio.logoUrl}
              alt={studio.businessName}
              className="h-9 max-w-[160px] object-contain"
            />
          ) : (
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/bartosh-film-logo_light-bg.png"
                alt="BARTOSH Photography & Film"
                className="h-9 w-auto object-contain"
              />
              <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.28em] text-[#A84300]">
                {t.badge}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 self-start rounded-[4px] border border-[#E6E0D9] bg-white p-1 sm:self-auto">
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
      </div>
      ) : null}

      {submitted ? (
        <Card className="rounded-none border-[#E6E0D9] bg-white shadow-none">
          <CardContent className="space-y-4 py-12 text-center">
            <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-600" />
            <div className="space-y-1.5">
              <h2 className="text-2xl font-light tracking-[-0.02em] text-[#1F1A17]">
                {t.successTitle}
              </h2>
              <p className="mx-auto max-w-md text-sm text-[#6B625B]">
                {t.successBody}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={resetForm}
              className="rounded-[4px] border-[#E6E0D9] text-[#1F1A17] hover:bg-[#F3E6DA]/50"
            >
              {t.submitAnother}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="relative rounded-none border-[#E6E0D9] bg-white shadow-none">
          <span
            className="pointer-events-none absolute right-4 top-4 h-3 w-3 border-r-2 border-t-2"
            style={{ borderColor: effectiveBrandColor }}
          />
          <span
            className="pointer-events-none absolute bottom-4 right-4 h-3 w-3 border-b-2 border-r-2"
            style={{ borderColor: effectiveBrandColor }}
          />

          <CardHeader className="space-y-3 border-b border-[#E6E0D9] pb-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#A84300]">
              {t.badge}
            </p>
            <CardTitle className="text-2xl font-light tracking-[-0.02em] text-[#1F1A17] sm:text-3xl">
              {t.heading}
            </CardTitle>
            <div
              className="h-[2px] w-10"
              style={{ backgroundColor: effectiveBrandColor }}
            />
            <p className="text-sm leading-relaxed text-[#6B625B]">
              {t.subheading}
            </p>
          </CardHeader>

          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="space-y-7">
              {/* Contact */}
              <div className="space-y-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#6B625B]">
                  {t.sectionContact}
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="brief-name">{t.nameLabel}</Label>
                    <Input
                      id="brief-name"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder={t.namePlaceholder}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="brief-phone">{t.phoneLabel}</Label>
                    <Input
                      id="brief-phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+49 170 1234567"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="brief-email">{t.emailLabel}</Label>
                    <Input
                      id="brief-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="brief-ig">{t.instagramLabel}</Label>
                    <Input
                      id="brief-ig"
                      value={instagram}
                      onChange={(e) => setInstagram(e.target.value)}
                      placeholder="@username"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="brief-fb">{t.facebookLabel}</Label>
                    <Input
                      id="brief-fb"
                      value={facebook}
                      onChange={(e) => setFacebook(e.target.value)}
                      placeholder="https://facebook.com/username"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="brief-tg">{t.telegramLabel}</Label>
                    <Input
                      id="brief-tg"
                      value={telegram}
                      onChange={(e) => setTelegram(e.target.value)}
                      placeholder="@username"
                    />
                  </div>
                </div>
              </div>

              {/* Shoot Details */}
              <div className="space-y-3 border-t pt-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t.sectionShoot}
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>{t.shootTypeLabel}</Label>
                    <Select value={shootType} onValueChange={setShootType}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {t.shootTypes.map((st) => (
                          <SelectItem key={st.value} value={st.value}>
                            {st.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{t.preferredSlotLabel}</span>
                    </Label>
                    <Select value={preferredSlot} onValueChange={setPreferredSlot}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {t.preferredSlots.map((slot) => (
                          <SelectItem key={slot.value} value={slot.value}>
                            {slot.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {availability?.enabled ? (
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{t.desiredDateLabel}</span>
                      </Label>
                      <PublicAvailabilityCalendar
                        lang={lang}
                        selectedYmd={desiredDate}
                        onSelectYmd={setDesiredDate}
                        todayYmd={availability.todayYmd}
                        busyDates={availability.busyDates}
                        brandColor={effectiveBrandColor}
                        locationText={location}
                        studioAddress={availability.studioAddress}
                        timeZone={availability.timeZone}
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="brief-date" className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{t.desiredDateLabel}</span>
                      </Label>
                      <Input
                        id="brief-date"
                        type="date"
                        value={desiredDate}
                        onChange={(e) => setDesiredDate(e.target.value)}
                      />
                      {desiredDate ? (
                        <PublicGoldenHourHint
                          lang={lang}
                          ymd={desiredDate}
                          locationText={location}
                          studioAddress={availability?.studioAddress}
                          timeZone={availability?.timeZone || "Europe/Berlin"}
                        />
                      ) : null}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="brief-loc" className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{t.locationLabel}</span>
                    </Label>
                    <Input
                      id="brief-loc"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder={t.locationPlaceholder}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="brief-budget">{t.budgetLabel}</Label>
                    <Input
                      id="brief-budget"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      placeholder={t.budgetPlaceholder}
                    />
                  </div>
                </div>
              </div>

              {/* Vision */}
              <div className="space-y-3.5 border-t border-[#E6E0D9] pt-6">
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#6B625B]">
                  {t.sectionVision}
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="brief-mood">{t.moodLabel}</Label>
                  <Textarea
                    id="brief-mood"
                    rows={4}
                    value={moodNotes}
                    onChange={(e) => setMoodNotes(e.target.value)}
                    placeholder={t.moodPlaceholder}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="brief-refs">{t.referencesLabel}</Label>
                  <Textarea
                    id="brief-refs"
                    rows={2}
                    value={referencesText}
                    onChange={(e) => setReferencesText(e.target.value)}
                    placeholder={t.referencesPlaceholder}
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 border bg-[#FAF8F5] p-3 text-xs leading-relaxed text-[#1F1A17]">
                <input
                  type="checkbox"
                  checked={gdprConsent}
                  onChange={(e) => setGdprConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <span>{t.gdprConsentLabel}</span>
              </label>

              {error ? (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}

              <Button
                type="submit"
                size="lg"
                className="w-full gap-2 rounded-[4px] bg-[#1F1A17] font-medium text-[#FAF8F5] hover:bg-[#171310]"
                disabled={submitting}
              >
                <Send className="h-4 w-4" />
                <span>{submitting ? t.submitting : t.submit}</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {!embedded && legal ? (
        <PublicLegalFooter lang={lang} legal={legal} />
      ) : null}
    </div>
  );
}
