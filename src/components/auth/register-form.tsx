"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Building2, CheckCircle2, Globe, Lock, Mail, Phone, Send, User } from "lucide-react";
import { registerStudioAction, type RegisterActionState } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const initialState: RegisterActionState = {};

const COMMON_TIMEZONES = [
  "Europe/Berlin",
  "Europe/Kyiv",
  "Europe/Warsaw",
  "Europe/Prague",
  "Europe/Vienna",
  "Europe/London",
  "America/New_York",
];

export function RegisterForm() {
  const [state, formAction, isPending] = useActionState(registerStudioAction, initialState);

  if (state.success) {
    return (
      <Card className="w-full max-w-lg border shadow-none">
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center border border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <CardTitle className="text-xl font-light tracking-tight">
            Заявку на реєстрацію надіслано
          </CardTitle>
          <CardDescription>
            Студія <strong className="text-foreground">{state.studioName}</strong>{" "}
            (slug: <code>{state.studioSlug}</code>) створена зі статусом очікування аппруву.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <div className="border bg-muted/30 p-4 leading-relaxed">
            Адміністратор платформи вже отримав сповіщення. Щойно доступ буде підтверджено
            (наприклад, після активації підписки чи тестового періоду), ви зможете увійти за
            своїм Email та паролем.
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild className="h-10 flex-1">
              <Link href="/login">Перейти на сторінку входу</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-lg border shadow-none">
      <CardHeader className="space-y-3 text-center">
        <div className="mx-auto flex flex-col items-center gap-1">
          <span className="text-xs font-semibold uppercase tracking-[0.28em] text-primary">
            PhotoFlow SaaS
          </span>
          <span className="text-[10px] font-medium uppercase tracking-[0.28em] text-muted-foreground">
            CRM та продакшн-система для фотостудій
          </span>
        </div>
        <div className="space-y-1">
          <CardTitle className="text-xl font-light tracking-tight">
            Реєстрація нової фотостудії
          </CardTitle>
          <CardDescription>
            Отримайте ізольований простір для лідів, клієнтів, зйомок, фінансів і галерей
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="studioName">Назва студії / бренду *</Label>
              <div className="relative">
                <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="studioName"
                  name="studioName"
                  placeholder="Напр. LUMINA Studio"
                  className="h-10 pl-9"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ownerName">Ім’я власника *</Label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="ownerName"
                  name="ownerName"
                  placeholder="Олена Коваль"
                  className="h-10 pl-9"
                  required
                />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="email">Робочий Email (для входу) *</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="hello@studio.com"
                  className="h-10 pl-9"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone">Телефон</Label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="phone"
                  name="phone"
                  placeholder="+49 / +380..."
                  className="h-10 pl-9"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="telegramHandle">Telegram @username</Label>
              <div className="relative">
                <Send className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="telegramHandle"
                  name="telegramHandle"
                  placeholder="@studio_admin"
                  className="h-10 pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="digestTimezone">Часовий пояс (IANA)</Label>
              <div className="relative">
                <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <select
                  id="digestTimezone"
                  name="digestTimezone"
                  defaultValue="Europe/Berlin"
                  className="h-10 w-full border border-input bg-background pl-9 pr-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="password">Пароль (мін. 6 символів) *</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="••••••••"
                  className="h-10 pl-9"
                  required
                  minLength={6}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Повторіть пароль *</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  placeholder="••••••••"
                  className="h-10 pl-9"
                  required
                  minLength={6}
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="note">Коротко про студію / місто (опціонально)</Label>
            <Textarea
              id="note"
              name="note"
              rows={2}
              placeholder="Напр. Весільна та комерційна фотографія, Берлін / Київ..."
            />
          </div>

          {state?.error ? (
            <p className="border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {state.error}
            </p>
          ) : null}

          <Button type="submit" className="h-11 w-full" disabled={isPending}>
            {isPending ? "Створення заявки..." : "Подати заявку на підключення"}
          </Button>

          <div className="border-t pt-4 text-center text-xs text-muted-foreground">
            Вже зареєстровані та підтверджені?{" "}
            <Link
              href="/login"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              Увійти в акаунт →
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
