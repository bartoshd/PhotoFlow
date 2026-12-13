"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  Building2,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Mail,
  Phone,
  Send,
  User,
  X,
} from "lucide-react";
import { registerStudioAction, type RegisterActionState } from "@/app/actions/auth";
import { TimezoneSelect } from "@/components/shared/timezone-select";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  PASSWORD_MIN_LENGTH,
  evaluatePasswordStrength,
} from "@/lib/password-policy";

const initialState: RegisterActionState = {};

export function RegisterForm() {
  const [state, formAction, isPending] = useActionState(registerStudioAction, initialState);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const strength = evaluatePasswordStrength(password);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const passwordMismatch = confirmPassword.length > 0 && password !== confirmPassword;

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
                <TimezoneSelect
                  id="digestTimezone"
                  name="digestTimezone"
                  defaultValue="Europe/Berlin"
                  className="pl-9"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="password">Пароль (мін. {PASSWORD_MIN_LENGTH} символів) *</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Напр. Studio#2026!"
                    className="h-10 pl-9 pr-9"
                    required
                    minLength={PASSWORD_MIN_LENGTH}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Сховати пароль" : "Показати пароль"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">Повторіть пароль *</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Повторіть пароль"
                    className="h-10 pl-9"
                    required
                    minLength={PASSWORD_MIN_LENGTH}
                  />
                </div>
                {passwordMismatch ? (
                  <p className="text-[11px] text-destructive">Паролі не співпадають</p>
                ) : passwordsMatch ? (
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                    Паролі збігаються
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-2 border bg-muted/30 p-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-muted-foreground">Надійність пароля</span>
                <span className="font-mono text-muted-foreground">
                  {strength.passedCount}/{strength.totalCount}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {strength.checks.map((rule, idx) => (
                  <div
                    key={rule.id}
                    className={
                      idx < strength.passedCount
                        ? strength.allPassed
                          ? "h-1 bg-emerald-600"
                          : "h-1 bg-primary"
                        : "h-1 bg-border"
                    }
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 gap-1 pt-0.5 text-[11px] sm:grid-cols-2">
                {strength.checks.map((rule) => (
                  <div
                    key={rule.id}
                    className={
                      rule.passed
                        ? "flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400"
                        : "flex items-center gap-1.5 text-muted-foreground"
                    }
                  >
                    {rule.passed ? (
                      <Check className="h-3 w-3 shrink-0" />
                    ) : (
                      <X className="h-3 w-3 shrink-0 opacity-50" />
                    )}
                    <span>{rule.label}</span>
                  </div>
                ))}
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
