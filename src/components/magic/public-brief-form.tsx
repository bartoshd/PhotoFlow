"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Globe,
  MapPin,
  Send,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
    locationLabel: string;
    locationPlaceholder: string;
    budgetLabel: string;
    budgetPlaceholder: string;
    moodLabel: string;
    moodPlaceholder: string;
    referencesLabel: string;
    referencesPlaceholder: string;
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
    locationLabel: "Місто або локація",
    locationPlaceholder: "Кельн / студія / на природі",
    budgetLabel: "Орієнтовний бюджет",
    budgetPlaceholder: "напр. 300 EUR",
    moodLabel: "Ідея, побажання та настрій кадрів",
    moodPlaceholder:
      "Опишіть, для чого потрібні фото (особистий бренд, лавсторі, сайт), образи, настрій...",
    referencesLabel: "Посилання на референси (Pinterest / Instagram / Drive)",
    referencesPlaceholder: "https://pinterest.com/...",
    submit: "Надіслати бріф",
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
    locationLabel: "Stadt oder Location",
    locationPlaceholder: "Köln / Studio / Outdoor",
    budgetLabel: "Ungefähres Budget",
    budgetPlaceholder: "z. B. 300 EUR",
    moodLabel: "Idee, Wünsche & Bildstil",
    moodPlaceholder:
      "Wofür sind die Fotos gedacht (Personal Branding, Paarshooting, Website), welche Outfits oder Stimmung wünschen Sie sich?",
    referencesLabel: "Referenz-Links (Pinterest / Instagram / Drive)",
    referencesPlaceholder: "https://pinterest.com/...",
    submit: "Briefing absenden",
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
    locationLabel: "City or Location",
    locationPlaceholder: "Cologne / Studio / Outdoors",
    budgetLabel: "Estimated Budget",
    budgetPlaceholder: "e.g. 300 EUR",
    moodLabel: "Concept, wishes & vibe",
    moodPlaceholder:
      "What are the photos for (personal brand, couple, editorial), preferred outfits, lighting, mood...",
    referencesLabel: "Reference Links (Pinterest / Instagram / Drive)",
    referencesPlaceholder: "https://pinterest.com/...",
    submit: "Send Brief",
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
}: {
  initialLang: BriefLang;
  studioSlug?: string;
  studio: {
    businessName: string;
    logoUrl: string | null;
    brandColor: string;
  };
}) {
  const [lang, setLang] = useState<BriefLang>(initialLang);
  const [clientName, setClientName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [instagram, setInstagram] = useState("");
  const [facebook, setFacebook] = useState("");
  const [telegram, setTelegram] = useState("");
  const [shootType, setShootType] = useState("Portrait");
  const [desiredDate, setDesiredDate] = useState("");
  const [location, setLocation] = useState("");
  const [budget, setBudget] = useState("");
  const [moodNotes, setMoodNotes] = useState("");
  const [referencesText, setReferencesText] = useState("");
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

    setSubmitting(true);
    try {
      const res = await fetch("/api/briefs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studioSlug,
          language: lang,
          clientName,
          email,
          phone,
          instagram,
          facebook,
          telegram,
          shootType,
          desiredDate,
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
    setLocation("");
    setBudget("");
    setMoodNotes("");
    setReferencesText("");
    setError(null);
  }

  const effectiveBrandColor =
    studio.brandColor && studio.brandColor !== "#18181b"
      ? studio.brandColor
      : "#FF6600";

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      {/* Studio Brand + Language Switcher */}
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
                src="/brand/bartosh-logo_light-bg.svg"
                alt="BARTOSH photography"
                className="h-8 w-auto"
              />
              <p className="mt-0.5 text-[9px] font-medium uppercase tracking-[0.28em] text-muted-foreground">
                {t.badge}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 self-start border bg-card p-1 sm:self-auto">
          <Globe className="ml-1.5 h-3.5 w-3.5 text-muted-foreground" />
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
                "px-2.5 py-1 text-xs font-medium transition-colors",
                lang === code
                  ? "text-[#1F1A17]"
                  : "text-muted-foreground hover:text-foreground"
              )}
              style={
                lang === code
                  ? { backgroundColor: effectiveBrandColor }
                  : undefined
              }
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {submitted ? (
        <Card className="border-emerald-300 dark:border-emerald-800">
          <CardContent className="space-y-4 py-10 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <div className="space-y-1">
              <h2 className="text-xl font-bold">{t.successTitle}</h2>
              <p className="mx-auto max-w-md text-sm text-muted-foreground">
                {t.successBody}
              </p>
            </div>
            <Button type="button" variant="outline" onClick={resetForm}>
              {t.submitAnother}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="space-y-1.5">
            <Badge variant="secondary" className="w-fit gap-1 text-xs">
              <Sparkles className="h-3 w-3" />
              <span>{t.badge}</span>
            </Badge>
            <CardTitle className="text-2xl font-bold tracking-tight">
              {t.heading}
            </CardTitle>
            <p className="text-sm text-muted-foreground">{t.subheading}</p>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Contact */}
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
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
                  </div>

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
              <div className="space-y-3 border-t pt-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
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

              {error ? (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}

              <Button
                type="submit"
                size="lg"
                className="w-full gap-2 font-medium text-[#1F1A17]"
                style={{ backgroundColor: effectiveBrandColor }}
                disabled={submitting}
              >
                <Send className="h-4 w-4" />
                <span>{submitting ? t.submitting : t.submit}</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
