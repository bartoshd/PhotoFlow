"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  CalendarDays,
  Camera,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { uk } from "@/lib/i18n/uk";
import { cn } from "@/lib/utils";

const DESKTOP_NAV_ITEMS = [
  { href: "/", label: uk.nav.dashboard, icon: LayoutDashboard },
  { href: "/leads", label: uk.nav.leads, icon: KanbanSquare },
  { href: "/clients", label: uk.nav.clients, icon: Users },
  { href: "/shoots", label: uk.nav.shoots, icon: CalendarDays },
  { href: "/finances", label: uk.nav.finances, icon: Wallet },
  { href: "/contractors", label: uk.nav.contractors, icon: Briefcase },
  { href: "/gear", label: uk.nav.gear, icon: Package },
] as const;

const MOBILE_PRIMARY_ITEMS = [
  { href: "/", label: uk.nav.dashboard, icon: LayoutDashboard },
  { href: "/leads", label: uk.nav.leads, icon: KanbanSquare },
  { href: "/clients", label: uk.nav.clients, icon: Users },
  { href: "/shoots", label: uk.nav.shoots, icon: CalendarDays },
] as const;

const MOBILE_MORE_ITEMS = [
  { href: "/finances", label: uk.nav.finances, icon: Wallet },
  { href: "/contractors", label: uk.nav.contractors, icon: Briefcase },
  { href: "/gear", label: uk.nav.gear, icon: Package },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const isMoreActive = MOBILE_MORE_ITEMS.some((item) => isActive(item.href));

  return (
    <div className="min-h-screen bg-zinc-50/70">
      {/* Desktop Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:bg-card">
        <div className="flex h-16 items-center gap-3 border-b px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-white">
            <Camera className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold tracking-tight">
              {uk.app.name}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {uk.app.tagline}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {DESKTOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-zinc-900 text-white shadow-xs"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t p-3">
          <form action={logoutAction}>
            <Button
              type="submit"
              variant="ghost"
              className="w-full justify-start gap-3 text-zinc-600 hover:text-zinc-900"
            >
              <LogOut className="h-4 w-4" />
              <span>{uk.nav.logout}</span>
            </Button>
          </form>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-card/95 px-4 backdrop-blur md:hidden">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white">
            <Camera className="h-4 w-4" />
          </div>
          <span className="text-base font-semibold tracking-tight">
            {uk.app.name}
          </span>
        </Link>
        <form action={logoutAction}>
          <Button
            type="submit"
            variant="ghost"
            size="icon"
            aria-label={uk.nav.logout}
            title={uk.nav.logout}
          >
            <LogOut className="h-4 w-4 text-zinc-600" />
          </Button>
        </form>
      </header>

      {/* Main Content */}
      <main className="md:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-5 pb-24 sm:px-6 md:py-8 md:pb-10 lg:px-8">
          {children}
        </div>
      </main>

      {/* Mobile More Menu Drawer */}
      {moreOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMoreOpen(false)}
          />
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-2xl border-t bg-card p-4 shadow-xl"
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
            <div className="grid grid-cols-3 gap-2">
              {MOBILE_MORE_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-medium transition-colors",
                      active
                        ? "border-zinc-900 bg-zinc-900 text-white"
                        : "bg-background text-zinc-700 hover:bg-zinc-100"
                    )}
                  >
                    <Icon className="h-5 w-5" />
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
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] sm:text-[11px] font-medium transition-colors",
                  active ? "text-zinc-900" : "text-zinc-500 hover:text-zinc-900"
                )}
              >
                <Icon className={cn("h-5 w-5", active && "stroke-[2.25]")} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={cn(
              "flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] sm:text-[11px] font-medium transition-colors",
              isMoreActive || moreOpen
                ? "text-zinc-900"
                : "text-zinc-500 hover:text-zinc-900"
            )}
          >
            <Menu className="h-5 w-5" />
            <span>{uk.nav.more}</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
