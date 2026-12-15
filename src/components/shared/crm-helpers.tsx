"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  AtSign,
  CalendarClock,
  Check,
  Copy,
  History,
  Mail,
  MessageCircle,
  Phone,
  Send,
  Trash2,
  X,
} from "lucide-react";
import {
  createClientActivityAction,
  deleteClientActivityAction,
} from "@/app/actions/clients";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, formatDateTimeUk, toDateInputValue } from "@/lib/utils";

export interface ActivityFeedItem {
  id: string;
  type: string;
  content: string;
  createdAt: string;
}

export const TAG_PRESETS = [
  "VIP",
  "Весілля",
  "Портрет",
  "B2B",
  "Постійний",
  "Репортаж",
];

export const LANGUAGE_OPTIONS = [
  "Українська",
  "Deutsch",
  "English",
  "Polski",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function ClientAvatar({
  name,
  avatarUrl,
  size = "md",
}: {
  name: string;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const [failed, setFailed] = useState(false);
  const sizeClass =
    size === "sm"
      ? "h-8 w-8 text-xs"
      : size === "lg"
        ? "h-12 w-12 text-base"
        : "h-10 w-10 text-sm";

  if (avatarUrl && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={name}
        onError={() => setFailed(true)}
        className={cn(
          "shrink-0 rounded-full border object-cover bg-muted",
          sizeClass
        )}
      />
    );
  }

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border bg-primary/10 font-semibold text-primary",
        sizeClass
      )}
    >
      {getInitials(name)}
    </div>
  );
}

export function getTelegramHref(handle: string | null | undefined): string | null {
  if (!handle) return null;
  const clean = handle
    .trim()
    .replace(/^https?:\/\/(t\.me|telegram\.me)\//i, "")
    .replace(/^@/, "");
  return clean ? `https://t.me/${clean}` : null;
}

export function getInstagramHref(handle: string | null | undefined): string | null {
  if (!handle) return null;
  const clean = handle
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/\/.*$/, "")
    .replace(/^@/, "");
  return clean ? `https://instagram.com/${clean}` : null;
}

export function getFacebookHref(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(www\.|m\.)?(facebook\.com|fb\.com)\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  const clean = trimmed.replace(/^@/, "");
  return clean ? `https://www.facebook.com/${clean}` : null;
}

export function getWhatsAppHref(phoneOrWa: string | null | undefined): string | null {
  if (!phoneOrWa) return null;
  const digits = phoneOrWa.replace(/[^\d]/g, "");
  return digits.length >= 7 ? `https://wa.me/${digits}` : null;
}

export function QuickContactLinks({
  phone,
  whatsapp,
  telegram,
  instagram,
  facebook,
  email,
  compact = false,
}: {
  phone?: string | null;
  whatsapp?: string | null;
  telegram?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  email?: string | null;
  compact?: boolean;
}) {
  const tgUrl = getTelegramHref(telegram);
  const igUrl = getInstagramHref(instagram);
  const fbUrl = getFacebookHref(facebook);
  const waUrl = getWhatsAppHref(whatsapp || phone);

  const items = [
    tgUrl
      ? {
          key: "tg",
          label: "TG",
          href: tgUrl,
          icon: Send,
          title: `Telegram: ${telegram}`,
          className: "border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
        }
      : null,
    igUrl
      ? {
          key: "ig",
          label: "IG",
          href: igUrl,
          icon: AtSign,
          title: `Instagram: ${instagram}`,
          className: "border-pink-200 bg-pink-50 text-pink-700 hover:bg-pink-100 dark:border-pink-800 dark:bg-pink-950/60 dark:text-pink-300",
        }
      : null,
    fbUrl
      ? {
          key: "fb",
          label: "FB",
          href: fbUrl,
          icon: AtSign,
          title: `Facebook: ${facebook}`,
          className: "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
        }
      : null,
    waUrl
      ? {
          key: "wa",
          label: "WA",
          href: waUrl,
          icon: MessageCircle,
          title: `WhatsApp: ${whatsapp || phone}`,
          className: "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
        }
      : null,
    phone
      ? {
          key: "tel",
          label: compact ? "Tel" : phone,
          href: `tel:${phone.replace(/[^\d+]/g, "")}`,
          icon: Phone,
          title: phone,
          className: "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200",
        }
      : null,
    email && !compact
      ? {
          key: "mail",
          label: "Email",
          href: `mailto:${email}`,
          icon: Mail,
          title: email,
          className: "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200",
        }
      : null,
  ].filter(Boolean) as Array<{
    key: string;
    label: string;
    href: string;
    icon: typeof Send;
    title: string;
    className: string;
  }>;

  if (items.length === 0) return null;

  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      onClick={(e) => e.stopPropagation()}
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <a
            key={item.key}
            href={item.href}
            target={item.key === "tel" || item.key === "mail" ? undefined : "_blank"}
            rel="noopener noreferrer"
            title={item.title}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors",
              item.className
            )}
          >
            <Icon className="h-3 w-3" />
            <span>{item.label}</span>
          </a>
        );
      })}
    </div>
  );
}

export type TemplateLang = "uk" | "de" | "en";

interface TemplateBuildContext {
  name: string;
  shootTitle?: string | null;
  shootDateLabel?: string | null;
  depositLabel?: string | null;
  galleryUrl?: string | null;
  portalUrl?: string | null;
}

const RESPONSE_TEMPLATES: Array<{
  id: "price" | "deposit" | "decline" | "gallery" | "review" | "birthday" | "anniversary";
  labels: Record<TemplateLang, string>;
  subjects: Record<TemplateLang, string>;
  build: Record<TemplateLang, (ctx: TemplateBuildContext) => string>;
}> = [
  {
    id: "price",
    labels: {
      uk: "Перша відповідь",
      de: "Erste Antwort",
      en: "Initial Reply",
    },
    subjects: {
      uk: "Фотозйомка — вільні дати та умови",
      de: "Fotoshooting — freie Termine & Pakete",
      en: "Photoshoot — availability & packages",
    },
    build: {
      uk: ({ name }) =>
        `Вітаю, ${name}! Дякую за звернення. Із радістю проведу для вас зйомку. Підкажіть, будь ласка, на яку дату ви орієнтуєтесь і який формат цікавить — надішлю доступні пакети та вільні віконця.`,
      de: ({ name }) =>
        `Hallo ${name}, vielen Dank für Ihre Anfrage! Sehr gerne übernehme ich das Fotoshooting für Sie. Teilen Sie mir bitte Ihr Wunschdatum und die Art des Shootings mit — ich sende Ihnen umgehend freie Termine und passende Pakete zu.`,
      en: ({ name }) =>
        `Hi ${name}, thank you for reaching out! I would be delighted to photograph your session. Could you let me know your preferred date and shoot style so I can share available slots and packages?`,
    },
  },
  {
    id: "deposit",
    labels: {
      uk: "Бронювання + завдаток",
      de: "Termin & Anzahlung",
      en: "Booking & Deposit",
    },
    subjects: {
      uk: "Підтвердження бронювання зйомки",
      de: "Terminbestätigung & Anzahlung — Fotoshooting",
      en: "Photoshoot booking confirmation",
    },
    build: {
      uk: ({ name, shootDateLabel, depositLabel, portalUrl }) =>
        `${name}, дату${shootDateLabel ? ` (${shootDateLabel})` : ""} за вами попередньо зафіксував! Щоб остаточно підтвердити бронювання, потрібно внести завдаток${depositLabel ? ` (${depositLabel})` : ""}.${portalUrl ? ` Деталі зйомки та локація доступні за вашим персональним посиланням: ${portalUrl}` : " Після оплати одразу надішлю персональне посилання з локацією та деталями."}`,
      de: ({ name, shootDateLabel, depositLabel, portalUrl }) =>
        `Hallo ${name}, den Termin${shootDateLabel ? ` (${shootDateLabel})` : ""} habe ich für Sie reserviert! Zur verbindlichen Buchung bitte ich um die Anzahlung${depositLabel ? ` in Höhe von ${depositLabel}` : ""}.${portalUrl ? ` Alle Details und den Standort finden Sie in Ihrem Kundenportal: ${portalUrl}` : " Direkt nach Zahlungseingang sende ich Ihnen Ihren persönlichen Portal-Link mit allen Details."}`,
      en: ({ name, shootDateLabel, depositLabel, portalUrl }) =>
        `Hi ${name}, I have tentatively reserved your date${shootDateLabel ? ` (${shootDateLabel})` : ""}! To finalize the booking, please submit the deposit${depositLabel ? ` (${depositLabel})` : ""}.${portalUrl ? ` You can view all shoot details and location in your client portal: ${portalUrl}` : " Once received, I will send your personal client portal link with all details."}`,
    },
  },
  {
    id: "decline",
    labels: {
      uk: "Дата зайнята",
      de: "Termin belegt",
      en: "Date Booked",
    },
    subjects: {
      uk: "Щодо вашого запиту на фотозйомку",
      de: "Bezüglich Ihrer Fotoshooting-Anfrage",
      en: "Regarding your photoshoot inquiry",
    },
    build: {
      uk: ({ name }) =>
        `Вітаю, ${name}! Щиро дякую за інтерес до моїх робіт. На жаль, обрана вами дата вже зайнята. Якщо є можливість розглянути сусідні дні — із задоволенням запропоную найближчі вільні віконця!`,
      de: ({ name }) =>
        `Hallo ${name}, herzlichen Dank für Ihre Anfrage und Ihr Vertrauen! Leider ist Ihr Wunschtermin bereits vergeben. Falls Sie zeitlich flexibel sind, schlage ich Ihnen sehr gerne alternative freie Termine in derselben Woche vor.`,
      en: ({ name }) =>
        `Hi ${name}, thank you so much for your inquiry! Unfortunately, your requested date is already booked. If your schedule is flexible, I would be happy to suggest nearby available dates.`,
    },
  },
  {
    id: "gallery",
    labels: {
      uk: "Галерея готова",
      de: "Galerie fertig",
      en: "Gallery Ready",
    },
    subjects: {
      uk: "Ваша онлайн-галерея фотографій готова!",
      de: "Ihre Online-Fotogalerie ist fertig!",
      en: "Your online photo gallery is ready!",
    },
    build: {
      uk: ({ name, shootTitle, galleryUrl, portalUrl }) =>
        `Вітаю, ${name}! Фотографії зі зйомки${shootTitle ? ` «${shootTitle}»` : ""} вже готові 🎉 Переглянути галерею, відмітити улюблені кадри (на ретуш / друк / фотокнигу) або завантажити фото можна за посиланням: ${galleryUrl || portalUrl || ""}`.trim(),
      de: ({ name, shootTitle, galleryUrl, portalUrl }) =>
        `Hallo ${name}, Ihre Fotos vom Shooting${shootTitle ? ` „${shootTitle}“` : ""} sind fertig! 🎉 Unter folgendem Link können Sie Ihre Galerie ansehen, Favoriten für Retusche oder Druck auswählen und Fotos herunterladen: ${galleryUrl || portalUrl || ""}`.trim(),
      en: ({ name, shootTitle, galleryUrl, portalUrl }) =>
        `Hi ${name}, your photos${shootTitle ? ` from "${shootTitle}"` : ""} are ready! 🎉 You can view your online gallery, mark favorites for retouching or print, and download images here: ${galleryUrl || portalUrl || ""}`.trim(),
    },
  },
  {
    id: "review",
    labels: {
      uk: "Відгук",
      de: "Feedback",
      en: "Review",
    },
    subjects: {
      uk: "Дякую за чудову зйомку!",
      de: "Vielen Dank für das tolle Fotoshooting!",
      en: "Thank you for a wonderful photoshoot!",
    },
    build: {
      uk: ({ name }) =>
        `${name}, дякую за чудову зйомку та легку атмосферу! Буду щиро вдячний за кілька слів відгуку або відмітку в Instagram, коли переглянете кадри.`,
      de: ({ name }) =>
        `Hallo ${name}, vielen Dank für das wunderbare Shooting! Ich würde mich sehr über ein kurzes Feedback oder eine Markierung auf Instagram freuen, sobald Sie die Bilder durchgesehen haben.`,
      en: ({ name }) =>
        `Hi ${name}, thank you again for a wonderful shoot! Once you have had a chance to view the photos, I would really appreciate a short review or an Instagram tag.`,
    },
  },
  {
    id: "birthday",
    labels: {
      uk: "День народження",
      de: "Geburtstag",
      en: "Birthday",
    },
    subjects: {
      uk: "З Днем народження! Подарунок від фотостудії",
      de: "Herzlichen Glückwunsch zum Geburtstag!",
      en: "Happy Birthday! A special gift from our studio",
    },
    build: {
      uk: ({ name }) =>
        `Вітаю з Днем народження, ${name}! 🎉 Нехай рік буде сповнений теплих митей та щирих емоцій. Із нагоди свята дарую вам бонус на нову портретну чи сімейну зйомку або подарунковий сертифікат — буду радий побачитись у кадрі!`,
      de: ({ name }) =>
        `Herzlichen Glückwunsch zum Geburtstag, ${name}! 🎉 Ich wünsche Ihnen ein wunderbares neues Lebensjahr voller unvergesslicher Momente. Als kleines Geburtstagsgeschenk erhalten Sie bei Ihrem nächsten Fotoshooting ein persönliches Extra-Paket von mir!`,
      en: ({ name }) =>
        `Happy Birthday, ${name}! 🎉 Wishing you a joyful year filled with unforgettable moments. To celebrate, I would love to offer you a special birthday bonus on your next portrait or family session!`,
    },
  },
  {
    id: "anniversary",
    labels: {
      uk: "Нова сесія",
      de: "Erneutes Shooting",
      en: "Return Session",
    },
    subjects: {
      uk: "Час оновити фотоісторію — пропозиція для вас",
      de: "Zeit für neue Bilder — kleines Dankeschön für Stammkunden",
      en: "Time for new memories — a returning-client invitation",
    },
    build: {
      uk: ({ name }) =>
        `Вітаю, ${name}! Уже майже рік минув від нашої минулої зйомки — буде чудово знову зустрітися в кадрі й зафіксувати новий етап (або доповнити сімейну фотокнигу). Якщо плануєте сесію найближчим часом, підкажіть зручний місяць — підберу гарне світло та локацію.`,
      de: ({ name }) =>
        `Hallo ${name}, unser letztes Shooting ist bald ein Jahr her! Falls Sie Lust auf neue, ruhige Momente vor der Kamera oder ein Update für Ihr Familienalbum haben, melden Sie sich gerne — für Stammkunden halte ich immer besonders schöne Termine frei.`,
      en: ({ name }) =>
        `Hi ${name}, it has been nearly a year since our last session! Whenever you feel ready for new portraits or an update to your photo book, let me know — I would love to welcome you back in front of the lens.`,
    },
  },
];

function detectInitialTemplateLang(clientLanguage?: string | null): TemplateLang {
  const norm = (clientLanguage ?? "").trim().toLowerCase();
  if (norm.startsWith("de") || norm.includes("нім")) return "de";
  if (norm.startsWith("en") || norm.includes("англ")) return "en";
  return "uk";
}

export function MessageTemplatesCard({
  clientName,
  clientLanguage,
  telegram,
  whatsapp,
  instagram,
  email,
  phone,
  clientId,
  leadId,
  shootTitle,
  shootDateLabel,
  depositLabel,
  galleryPath,
  portalPath,
  defaultTemplateId = "price",
  onActivityAdded,
}: {
  clientName: string;
  clientLanguage?: string | null;
  telegram?: string | null;
  whatsapp?: string | null;
  instagram?: string | null;
  email?: string | null;
  phone?: string | null;
  clientId?: string;
  leadId?: string;
  shootTitle?: string | null;
  shootDateLabel?: string | null;
  depositLabel?: string | null;
  galleryPath?: string | null;
  portalPath?: string | null;
  defaultTemplateId?: "price" | "deposit" | "decline" | "gallery" | "review" | "birthday" | "anniversary";
  onActivityAdded?: (item: ActivityFeedItem) => void;
}) {
  const [lang, setLang] = useState<TemplateLang>(() =>
    detectInitialTemplateLang(clientLanguage)
  );
  const [selectedId, setSelectedId] = useState(defaultTemplateId);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (clientLanguage) {
      setLang(detectInitialTemplateLang(clientLanguage));
    }
  }, [clientLanguage]);

  const firstName =
    clientName.trim().split(/\s+/)[0] ||
    (lang === "de" ? "Guten Tag" : lang === "en" ? "there" : "вітаю");
  const activeTemplate =
    RESPONSE_TEMPLATES.find((t) => t.id === selectedId) ?? RESPONSE_TEMPLATES[0];

  const galleryUrl = galleryPath
    ? origin
      ? `${origin}${galleryPath}`
      : galleryPath
    : null;
  const portalUrl = portalPath
    ? origin
      ? `${origin}${portalPath}`
      : portalPath
    : null;

  const messageText = activeTemplate.build[lang]({
    name: firstName,
    shootTitle,
    shootDateLabel,
    depositLabel,
    galleryUrl,
    portalUrl,
  });

  async function handleCopy(openUrl?: string | null) {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      if (clientId || leadId) {
        const label = `${activeTemplate.labels[lang]} (${lang.toUpperCase()})`;
        const res = await createClientActivityAction({
          clientId,
          leadId,
          type: "MESSAGE",
          content: `Шаблон «${label}» скопійовано`,
        });
        if (res.ok && res.data && onActivityAdded) {
          onActivityAdded({
            id: res.data.id,
            type: "MESSAGE",
            content: `Шаблон «${label}» скопійовано`,
            createdAt: res.data.createdAt,
          });
        }
      }
      if (openUrl) {
        window.open(openUrl, "_blank", "noopener,noreferrer");
      }
    } catch {
      // ignore
    }
  }

  const tgUrl = getTelegramHref(telegram);
  const waUrl = getWhatsAppHref(whatsapp || phone);
  const igUrl = getInstagramHref(instagram);
  const mailUrl = email
    ? `mailto:${email}?subject=${encodeURIComponent(activeTemplate.subjects[lang])}&body=${encodeURIComponent(messageText)}`
    : null;

  return (
    <div className="space-y-2.5 border bg-muted/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          Швидкі шаблони відповідей (UA / DE / EN)
        </span>
        <div className="inline-flex border bg-background">
          {(["uk", "de", "en"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              className={cn(
                "rounded-[3px] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase transition-colors",
                lang === code
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {code === "uk" ? "UA" : code.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        {RESPONSE_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => setSelectedId(tpl.id)}
            className={cn(
              "border px-2 py-0.5 text-[11px] font-medium transition-colors",
              selectedId === tpl.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            )}
          >
            {tpl.labels[lang]}
          </button>
        ))}
      </div>

      <p className="border bg-background p-2.5 text-xs leading-relaxed text-foreground">
        {messageText}
      </p>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 gap-1.5 text-xs"
          onClick={() => void handleCopy()}
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          <span>{copied ? "Скопійовано" : "Копіювати"}</span>
        </Button>
        {tgUrl ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1.5 text-xs"
            onClick={() => void handleCopy(tgUrl)}
          >
            <Send className="h-3.5 w-3.5 text-sky-600" />
            <span>Копіювати + TG</span>
          </Button>
        ) : null}
        {waUrl ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1.5 text-xs"
            onClick={() =>
              void handleCopy(`${waUrl}?text=${encodeURIComponent(messageText)}`)
            }
          >
            <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
            <span>WhatsApp</span>
          </Button>
        ) : null}
        {igUrl ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1.5 text-xs"
            onClick={() => void handleCopy(igUrl)}
          >
            <AtSign className="h-3.5 w-3.5 text-pink-600" />
            <span>Копіювати + IG</span>
          </Button>
        ) : null}
        {mailUrl ? (
          <Button
            asChild
            size="sm"
            variant="outline"
            className="h-7 gap-1.5 text-xs"
          >
            <a href={mailUrl}>
              <Mail className="h-3.5 w-3.5" />
              <span>Email</span>
            </a>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export interface TimelineSystemEvent {
  id: string;
  badge: string;
  content: string;
  createdAt: string;
  href?: string;
}

const ACTIVITY_LABELS: Record<string, string> = {
  NOTE: "Нотатка",
  CALL: "Дзвінок",
  MESSAGE: "Повідомлення",
  STATUS_CHANGE: "Етап",
  IMPORT: "Імпорт",
};

function addDaysYmd(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return toDateInputValue(d);
}

export function QuickFollowUpBar({
  title = "Швидке нагадування (Follow-up)",
  initialDate,
  initialNote,
  onSave,
}: {
  title?: string;
  initialDate?: string | null;
  initialNote?: string | null;
  onSave: (
    dateYmd: string | null,
    note: string
  ) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [dateVal, setDateVal] = useState<string>(toDateInputValue(initialDate));
  const [noteVal, setNoteVal] = useState<string>(initialNote ?? "");
  const [savedFlag, setSavedFlag] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setDateVal(toDateInputValue(initialDate));
    setNoteVal(initialNote ?? "");
  }, [initialDate, initialNote]);

  function commit(nextDate: string | null, nextNote: string) {
    setError(null);
    startTransition(async () => {
      const res = await onSave(nextDate, nextNote);
      if (!res.ok) {
        setError(res.error ?? "Не вдалося зберегти нагадування");
        return;
      }
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 1800);
    });
  }

  return (
    <div className="space-y-2 rounded-[6px] border bg-muted/35 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
          <CalendarClock className="h-3.5 w-3.5 text-[var(--brand-orange-text)]" />
          <span>{title}</span>
        </span>
        <div className="flex flex-wrap items-center gap-1">
          {[
            { label: "Сьогодні", days: 0 },
            { label: "+3д", days: 3 },
            { label: "+7д", days: 7 },
            { label: "+30д", days: 30 },
          ].map((preset) => {
            const targetYmd = addDaysYmd(preset.days);
            const isActive = dateVal === targetYmd;
            return (
              <button
                key={preset.label}
                type="button"
                disabled={isPending}
                onClick={() => {
                  setDateVal(targetYmd);
                  commit(targetYmd, noteVal);
                }}
                className={cn(
                  "rounded-[4px] border px-2 py-0.5 font-mono text-[10px] transition-colors",
                  isActive
                    ? "border-[var(--brand-orange-text)] bg-secondary font-semibold text-[var(--brand-orange-text)]"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                )}
              >
                {preset.label}
              </button>
            );
          })}
          {dateVal ? (
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                setDateVal("");
                setNoteVal("");
                commit(null, "");
              }}
              className="rounded-[4px] px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-destructive"
              title="Зняти нагадування"
            >
              Скинути
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          type="date"
          value={dateVal}
          onChange={(e) => setDateVal(e.target.value)}
          className="h-8 text-xs sm:w-36"
        />
        <Input
          value={noteVal}
          onChange={(e) => setNoteVal(e.target.value)}
          placeholder="Коротка нотатка: про що нагадати..."
          className="h-8 flex-1 text-xs"
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isPending}
          onClick={() => commit(dateVal || null, noteVal)}
          className="h-8 gap-1 px-2.5 text-xs"
        >
          {savedFlag ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              <span>Збережено</span>
            </>
          ) : (
            <span>Зберегти</span>
          )}
        </Button>
      </div>

      {error ? <p className="text-[11px] text-destructive">{error}</p> : null}
    </div>
  );
}

export function ActivityTimeline({
  items,
  systemEvents = [],
  clientId,
  leadId,
}: {
  items: ActivityFeedItem[];
  systemEvents?: TimelineSystemEvent[];
  clientId?: string;
  leadId?: string;
}) {
  const [list, setList] = useState<ActivityFeedItem[]>(items);
  const [note, setNote] = useState("");
  const [type, setType] = useState<"NOTE" | "CALL" | "MESSAGE">("NOTE");
  const [isPending, startTransition] = useTransition();

  const [prevItems, setPrevItems] = useState(items);
  if (items !== prevItems) {
    setPrevItems(items);
    setList(items);
  }

  const mergedTimeline = useMemo(() => {
    const manual = list.map((item) => ({
      kind: "manual" as const,
      id: item.id,
      badge: ACTIVITY_LABELS[item.type] ?? item.type,
      content: item.content,
      createdAt: item.createdAt,
      href: undefined as string | undefined,
    }));
    const system = systemEvents.map((ev) => ({
      kind: "system" as const,
      id: `sys-${ev.id}`,
      badge: ev.badge,
      content: ev.content,
      createdAt: ev.createdAt,
      href: ev.href,
    }));
    return [...manual, ...system].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [list, systemEvents]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const content = note.trim();
    if (!content) return;

    startTransition(async () => {
      const res = await createClientActivityAction({
        clientId,
        leadId,
        type,
        content,
      });
      if (res.ok && res.data) {
        setList((prev) => [
          {
            id: res.data!.id,
            type,
            content,
            createdAt: res.data!.createdAt,
          },
          ...prev,
        ]);
        setNote("");
      }
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const res = await deleteClientActivityAction(id, clientId);
      if (res.ok) {
        setList((prev) => prev.filter((item) => item.id !== id));
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <History className="h-3.5 w-3.5" />
        <span>
          {systemEvents.length > 0
            ? `360° Історія клієнта (${mergedTimeline.length})`
            : `Стрічка активності (${mergedTimeline.length})`}
        </span>
      </div>

      <form onSubmit={handleAdd} className="flex flex-col gap-2 sm:flex-row">
        <select
          value={type}
          onChange={(e) => setType(e.target.value as "NOTE" | "CALL" | "MESSAGE")}
          className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
        >
          <option value="NOTE">Нотатка</option>
          <option value="CALL">Дзвінок</option>
          <option value="MESSAGE">Переписка</option>
        </select>
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Додати нотатку про контакт або домовленість..."
          className="h-9 flex-1 text-sm"
        />
        <Button type="submit" size="sm" disabled={isPending || !note.trim()}>
          Додати
        </Button>
      </form>

      {mergedTimeline.length === 0 ? (
        <p className="py-2 text-xs text-muted-foreground">
          Поки що записів активності немає.
        </p>
      ) : (
        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {mergedTimeline.map((item) => (
            <div
              key={item.id}
              className={cn(
                "flex items-start justify-between gap-2 rounded-md border px-3 py-2 text-xs",
                item.kind === "system"
                  ? "bg-secondary/35"
                  : "bg-background"
              )}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant={item.kind === "system" ? "outline" : "secondary"}
                    className="px-1.5 py-0 text-[10px]"
                  >
                    {item.badge}
                  </Badge>
                  <span className="t-num text-[11px] text-muted-foreground">
                    {formatDateTimeUk(item.createdAt)}
                  </span>
                </div>
                {item.href ? (
                  <Link
                    href={item.href}
                    className="block whitespace-pre-wrap font-medium text-foreground hover:text-[var(--brand-orange-text)] hover:underline"
                  >
                    {item.content}
                  </Link>
                ) : (
                  <p className="whitespace-pre-wrap text-foreground">
                    {item.content}
                  </p>
                )}
              </div>
              {item.kind === "manual" ? (
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  disabled={isPending}
                  className="text-muted-foreground hover:text-destructive"
                  title="Видалити запис"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SlideDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string | null;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col border-l bg-background shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold">{title}</h2>
            {subtitle ? (
              <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Закрити"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </aside>
    </div>
  );
}
