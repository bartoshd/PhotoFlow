"use client";

import { useEffect, useState, useTransition } from "react";
import {
  AtSign,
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
import { cn, formatDateTimeUk } from "@/lib/utils";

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

const RESPONSE_TEMPLATES = [
  {
    id: "price",
    label: "Перша відповідь + прайс",
    build: (name: string) =>
      `Вітаю, ${name}! Дякую за звернення. Із радістю проведу для вас зйомку. Підкажіть, будь ласка, на яку приблизно дату ви орієнтуєтесь і який формат цікавить — надішлю доступні пакети та вільні віконця.`,
  },
  {
    id: "deposit",
    label: "Бронювання + завдаток",
    build: (name: string) =>
      `${name}, дату за вами попередньо зафіксував! Щоб остаточно підтвердити бронювання, потрібно внести завдаток. Після оплати одразу надішлю вам персональне посилання з підготовкою та локацією.`,
  },
  {
    id: "reactivate",
    label: "Повторна зйомка",
    build: (name: string) =>
      `Привіт, ${name}! Давно не бачились на зйомці. Зараз планую графік на найближчі тижні — якщо захочете оновити портрети чи зробити нову серію, із задоволенням підберу зручний час.`,
  },
  {
    id: "review",
    label: "Після здачі фото",
    build: (name: string) =>
      `${name}, дякую за чудову зйомку! Буду вдячний за пару слів відгуку або відмітку в Instagram, коли отримаєте й переглянете кадри.`,
  },
];

export function MessageTemplatesCard({
  clientName,
  telegram,
  whatsapp,
  phone,
  clientId,
  leadId,
  onActivityAdded,
}: {
  clientName: string;
  telegram?: string | null;
  whatsapp?: string | null;
  phone?: string | null;
  clientId?: string;
  leadId?: string;
  onActivityAdded?: (item: ActivityFeedItem) => void;
}) {
  const [selectedId, setSelectedId] = useState(RESPONSE_TEMPLATES[0].id);
  const [copied, setCopied] = useState(false);

  const firstName = clientName.trim().split(/\s+/)[0] || "вітаю";
  const activeTemplate =
    RESPONSE_TEMPLATES.find((t) => t.id === selectedId) ?? RESPONSE_TEMPLATES[0];
  const messageText = activeTemplate.build(firstName);

  async function handleCopy(openUrl?: string | null) {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      if (clientId || leadId) {
        const res = await createClientActivityAction({
          clientId,
          leadId,
          type: "MESSAGE",
          content: `Шаблон «${activeTemplate.label}» скопійовано`,
        });
        if (res.ok && res.data && onActivityAdded) {
          onActivityAdded({
            id: res.data.id,
            type: "MESSAGE",
            content: `Шаблон «${activeTemplate.label}» скопійовано`,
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

  return (
    <div className="space-y-2.5 rounded-lg border bg-muted/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          Швидкі шаблони відповідей
        </span>
        <div className="flex flex-wrap gap-1">
          {RESPONSE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => setSelectedId(tpl.id)}
              className={cn(
                "rounded px-2 py-0.5 text-[11px] font-medium transition-colors",
                selectedId === tpl.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:text-foreground"
              )}
            >
              {tpl.label}
            </button>
          ))}
        </div>
      </div>

      <p className="rounded border bg-background p-2.5 text-xs leading-relaxed text-foreground">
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
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? "Скопійовано" : "Копіювати текст"}</span>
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
            <span>Копіювати і в TG</span>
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
            <span>Відкрити в WhatsApp</span>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

const ACTIVITY_LABELS: Record<string, string> = {
  NOTE: "Нотатка",
  CALL: "Дзвінок",
  MESSAGE: "Повідомлення",
  STATUS_CHANGE: "Етап",
  IMPORT: "Імпорт",
};

export function ActivityTimeline({
  items,
  clientId,
  leadId,
}: {
  items: ActivityFeedItem[];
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
        <span>Стрічка активності ({list.length})</span>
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

      {list.length === 0 ? (
        <p className="py-2 text-xs text-muted-foreground">
          Поки що записів активності немає.
        </p>
      ) : (
        <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
          {list.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-2 rounded-md border bg-background px-3 py-2 text-xs"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                    {ACTIVITY_LABELS[item.type] ?? item.type}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">
                    {formatDateTimeUk(item.createdAt)}
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-foreground">{item.content}</p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                disabled={isPending}
                className="text-muted-foreground hover:text-destructive"
                title="Видалити запис"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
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
