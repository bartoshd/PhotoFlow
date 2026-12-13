"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Calendar,
  CalendarDays,
  FileCheck2,
  GraduationCap,
  KanbanSquare,
  LayoutDashboard,
  Package,
  Search,
  Settings,
  ShieldCheck,
  User,
  Users,
  Wallet,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatDateUk } from "@/lib/utils";

interface SearchResultPayload {
  clients: {
    id: string;
    name: string;
    companyName: string | null;
    instagram: string | null;
    phone: string | null;
  }[];
  leads: {
    id: string;
    title: string;
    status: string;
    client: { name: string } | null;
  }[];
  shoots: {
    id: string;
    title: string;
    startTime: string;
    status: string;
    client: { name: string };
  }[];
}

const NAV_SHORTCUTS = [
  { href: "/", label: "Дашборд", icon: LayoutDashboard },
  { href: "/leads", label: "Ліди / CRM воронка", icon: KanbanSquare },
  { href: "/clients", label: "Клієнти та імпорт", icon: Users },
  { href: "/shoots", label: "Зйомки та календар", icon: CalendarDays },
  { href: "/albums", label: "Випускні альбоми", icon: GraduationCap },
  { href: "/offers", label: "Пакети та пропозиції", icon: FileCheck2 },
  { href: "/finances", label: "Фінанси та інтеграції", icon: Wallet },
  { href: "/contractors", label: "Команда підрядників", icon: Briefcase },
  { href: "/gear", label: "Список техніки", icon: Package },
  { href: "/settings", label: "Налаштування студії та нагадувань", icon: Settings },
];

export function CommandPalette({
  open,
  onOpenChange,
  isSuperAdmin,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  isSuperAdmin?: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResultPayload>({
    clients: [],
    leads: [],
    shoots: [],
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults({ clients: [], leads: [], shoots: [] });
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ clients: [], leads: [], shoots: [] });
      return;
    }

    const handle = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as SearchResultPayload;
          setResults(data);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => clearTimeout(handle);
  }, [query, open]);

  if (!open) return null;

  function go(href: string) {
    onOpenChange(false);
    router.push(href);
  }

  const hasQuery = query.trim().length > 0;
  const hasMatches =
    results.clients.length > 0 ||
    results.leads.length > 0 ||
    results.shoots.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={() => onOpenChange(false)}
      />
      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-2xl">
        <div className="flex items-center border-b px-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Пошук клієнтів, лідів, зйомок або розділів..."
            className="border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
          <kbd className="hidden rounded border bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground sm:inline">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 text-sm">
          {!hasQuery ? (
            <div className="space-y-1">
              <p className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
                Швидкий перехід
              </p>
              {...(isSuperAdmin
                ? [
                    ...NAV_SHORTCUTS,
                    { href: "/superadmin", label: "Консоль SuperAdmin (студії)", icon: ShieldCheck },
                  ]
                : NAV_SHORTCUTS
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => go(item.href)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-muted"
                  >
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ) : loading ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              Пошук...
            </p>
          ) : !hasMatches ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              Нічого не знайдено за запитом «{query}»
            </p>
          ) : (
            <div className="space-y-3">
              {results.clients.length > 0 ? (
                <div>
                  <p className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
                    Клієнти
                  </p>
                  {results.clients.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => go(`/clients/${c.id}`)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-muted"
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <User className="h-3.5 w-3.5 text-muted-foreground" />
                        {c.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {c.instagram || c.phone || c.companyName || ""}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}

              {results.shoots.length > 0 ? (
                <div>
                  <p className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
                    Зйомки
                  </p>
                  {results.shoots.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => go(`/shoots/${s.id}`)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-muted"
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                        {s.title}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDateUk(s.startTime)} · {s.client.name}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}

              {results.leads.length > 0 ? (
                <div>
                  <p className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
                    Ліди (CRM)
                  </p>
                  {results.leads.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => go("/leads")}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-muted"
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <KanbanSquare className="h-3.5 w-3.5 text-muted-foreground" />
                        {l.title}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {l.client?.name ?? l.status}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
