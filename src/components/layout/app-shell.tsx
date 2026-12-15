"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  CalendarDays,
  FileCheck2,
  GraduationCap,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { switchActiveStudioAction } from "@/app/actions/superadmin";
import { CommandPalette } from "@/components/layout/command-palette";
import { OfflineFieldSync } from "@/components/layout/offline-field-sync";
import { Button } from "@/components/ui/button";
import { uk } from "@/lib/i18n/uk";
import { setRuntimeStudioTimezone } from "@/lib/timezone";
import { cn } from "@/lib/utils";

const DESKTOP_NAV_ITEMS = [
  { href: "/", label: uk.nav.dashboard, icon: LayoutDashboard },
  { href: "/leads", label: uk.nav.leads, icon: KanbanSquare },
  { href: "/clients", label: uk.nav.clients, icon: Users },
  { href: "/shoots", label: uk.nav.shoots, icon: CalendarDays },
  { href: "/albums", label: uk.nav.albums, icon: GraduationCap },
  { href: "/offers", label: "Пропозиції", icon: FileCheck2 },
  { href: "/finances", label: uk.nav.finances, icon: Wallet },
  { href: "/contractors", label: uk.nav.contractors, icon: Briefcase },
  { href: "/gear", label: uk.nav.gear, icon: Package },
  { href: "/settings", label: uk.nav.settings, icon: Settings },
] as const;

const MOBILE_PRIMARY_ITEMS = [
  { href: "/", label: uk.nav.dashboard, icon: LayoutDashboard },
  { href: "/leads", label: uk.nav.leads, icon: KanbanSquare },
  { href: "/clients", label: uk.nav.clients, icon: Users },
  { href: "/shoots", label: uk.nav.shoots, icon: CalendarDays },
] as const;

const MOBILE_MORE_ITEMS = [
  { href: "/albums", label: uk.nav.albums, icon: GraduationCap },
  { href: "/offers", label: "Пропозиції", icon: FileCheck2 },
  { href: "/finances", label: uk.nav.finances, icon: Wallet },
  { href: "/contractors", label: uk.nav.contractors, icon: Briefcase },
  { href: "/gear", label: uk.nav.gear, icon: Package },
  { href: "/settings", label: uk.nav.settings, icon: Settings },
] as const;

export function AppShell({
  children,
  studioTimezone,
  userRole,
  studioName,
  studioSlug,
  isImpersonating,
}: {
  children: React.ReactNode;
  studioTimezone?: string;
  userRole?: string;
  studioName?: string;
  studioSlug?: string;
  isImpersonating?: boolean;
}) {
  setRuntimeStudioTimezone(studioTimezone);

  const isSuperAdmin = userRole === "SUPER_ADMIN";
  const isBartoshDefault = !studioSlug || studioSlug === "bartosh";

  const desktopNavItems = isSuperAdmin
    ? [
        ...DESKTOP_NAV_ITEMS,
        { href: "/superadmin", label: "Суперадмін", icon: ShieldCheck },
      ]
    : DESKTOP_NAV_ITEMS;

  const mobileMoreItems = isSuperAdmin
    ? [
        ...MOBILE_MORE_ITEMS,
        { href: "/superadmin", label: "Суперадмін", icon: ShieldCheck },
      ]
    : MOBILE_MORE_ITEMS;

  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setRuntimeStudioTimezone(studioTimezone);
  }, [studioTimezone]);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggleTheme() {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem("photoflow-theme", nextDark ? "dark" : "light");
    } catch {
      // ignore
    }
  }

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const isMoreActive = mobileMoreItems.some((item) => isActive(item.href));

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:bg-card">
        <div className="flex h-16 items-center border-b px-5">
          <Link href="/" className="min-w-0 space-y-0.5">
            {isBartoshDefault ? (
              <>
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
                <p className="truncate text-[9px] font-medium uppercase tracking-[0.32em] text-muted-foreground">
                  Bonn · Köln · NRW
                </p>
              </>
            ) : (
              <>
                <p className="truncate text-base font-medium tracking-tight text-foreground">
                  {studioName || "PhotoFlow Studio"}
                </p>
                <p className="truncate text-[10px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
                  PhotoFlow · /{studioSlug}
                </p>
              </>
            )}
          </Link>
        </div>

        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="flex w-full items-center justify-between rounded-[4px] border bg-muted/40 px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-foreground/25 hover:bg-muted hover:text-foreground"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              <span>Швидкий пошук...</span>
            </span>
            <kbd className="rounded-[3px] border bg-background px-1.5 py-0.5 font-mono text-[10px]">
              Ctrl+K
            </kbd>
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {desktopNavItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "rounded-r-[4px] border-l-[2.5px] border-[var(--brand-orange-text)] bg-secondary/80 font-semibold text-foreground"
                    : "rounded-[4px] text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active && "text-[var(--brand-orange-text)]"
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1 border-t p-3">
          <Button
            type="button"
            variant="ghost"
            onClick={toggleTheme}
            className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{isDark ? "Світла тема" : "Темна тема"}</span>
          </Button>
          <form action={logoutAction}>
            <Button
              type="submit"
              variant="ghost"
              className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
              <span>{uk.nav.logout}</span>
            </Button>
          </form>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-card/95 px-4 backdrop-blur md:hidden">
        <Link href="/" className="flex min-w-0 items-center">
          {isBartoshDefault ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/bartosh-compact_light-bg.svg"
                alt="BARTOSH"
                className="h-6 w-auto dark:hidden"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/bartosh-compact_dark-bg.svg"
                alt="BARTOSH"
                className="hidden h-6 w-auto dark:block"
              />
            </>
          ) : (
            <span className="truncate text-sm font-medium tracking-tight">
              {studioName || "PhotoFlow"}
            </span>
          )}
        </Link>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              setMoreOpen(false);
              setQuickOpen((v) => !v);
            }}
            aria-label="Швидке створення"
            title="Швидка дія"
          >
            <Plus className="h-4 w-4 text-muted-foreground" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setCommandOpen(true)}
            aria-label="Пошук"
          >
            <Search className="h-4 w-4 text-muted-foreground" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Перемкнути тему"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-muted-foreground" />
            ) : (
              <Moon className="h-4 w-4 text-muted-foreground" />
            )}
          </Button>
          <form action={logoutAction}>
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              aria-label={uk.nav.logout}
              title={uk.nav.logout}
            >
              <LogOut className="h-4 w-4 text-muted-foreground" />
            </Button>
          </form>
        </div>
      </header>

      {/* Main Content */}
      <main className="md:pl-64">
        {isImpersonating ? (
          <div className="border-b border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-800 dark:text-amber-300">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <span>
                Режим SuperAdmin: ви працюєте у просторі студії{" "}
                <strong>{studioName}</strong> (<code>/{studioSlug}</code>)
              </span>
              <form action={switchActiveStudioAction.bind(null, null)}>
                <Button type="submit" size="sm" variant="outline" className="h-7 text-xs">
                  Повернутися в консоль SuperAdmin
                </Button>
              </form>
            </div>
          </div>
        ) : null}
        <div className="mx-auto max-w-7xl px-4 py-5 pb-24 sm:px-6 md:py-8 md:pb-10 lg:px-8">
          <OfflineFieldSync />
          {children}
        </div>
      </main>

      {/* Mobile Quick Create Sheet */}
      {quickOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setQuickOpen(false)}
          />
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-[10px] border-t bg-card p-4 shadow-xl"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 1rem)" }}
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold">Швидка дія</p>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setQuickOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/leads?new=1"
                onClick={() => setQuickOpen(false)}
                className="flex items-center gap-2.5 rounded-[6px] border bg-background p-3 text-xs font-medium transition-colors hover:border-foreground/25 hover:bg-muted"
              >
                <KanbanSquare className="h-4 w-4 text-[var(--brand-orange-text)]" />
                <span>Новий лід</span>
              </Link>
              <Link
                href="/shoots?new=1"
                onClick={() => setQuickOpen(false)}
                className="flex items-center gap-2.5 rounded-[6px] border bg-background p-3 text-xs font-medium transition-colors hover:border-foreground/25 hover:bg-muted"
              >
                <CalendarDays className="h-4 w-4 text-[var(--brand-orange-text)]" />
                <span>Нова зйомка</span>
              </Link>
              <Link
                href="/clients"
                onClick={() => setQuickOpen(false)}
                className="flex items-center gap-2.5 rounded-[6px] border bg-background p-3 text-xs font-medium transition-colors hover:border-foreground/25 hover:bg-muted"
              >
                <Users className="h-4 w-4 text-foreground/80" />
                <span>Клієнти</span>
              </Link>
              <Link
                href="/finances"
                onClick={() => setQuickOpen(false)}
                className="flex items-center gap-2.5 rounded-[6px] border bg-background p-3 text-xs font-medium transition-colors hover:border-foreground/25 hover:bg-muted"
              >
                <Wallet className="h-4 w-4 text-foreground/80" />
                <span>Додати витрату</span>
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile More Menu Drawer */}
      {moreOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMoreOpen(false)}
          />
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-[10px] border-t bg-card p-4 shadow-xl"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 1rem)" }}
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold">{uk.nav.more}</p>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setMoreOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {mobileMoreItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex flex-col items-center justify-center gap-1.5 rounded-[6px] border p-3 text-xs font-medium transition-colors",
                      active
                        ? "border-[var(--brand-orange-text)] bg-secondary text-foreground"
                        : "bg-background text-foreground hover:bg-muted"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-5 w-5",
                        active && "text-[var(--brand-orange-text)]"
                      )}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="grid grid-cols-5">
          {MOBILE_PRIMARY_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                className={cn(
                  "relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] sm:text-[11px] font-medium transition-colors",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active ? (
                  <span className="absolute inset-x-4 top-0 h-[2px] bg-[var(--brand-orange-text)]" />
                ) : null}
                <Icon
                  className={cn(
                    "h-5 w-5",
                    active && "stroke-[2.25] text-[var(--brand-orange-text)]"
                  )}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={cn(
              "relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] sm:text-[11px] font-medium transition-colors",
              isMoreActive || moreOpen
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {isMoreActive || moreOpen ? (
              <span className="absolute inset-x-4 top-0 h-[2px] bg-[var(--brand-orange-text)]" />
            ) : null}
            <Menu className="h-5 w-5" />
            <span>{uk.nav.more}</span>
          </button>
        </div>
      </nav>

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        isSuperAdmin={isSuperAdmin}
      />
    </div>
  );
}
