"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Lock, Mail } from "lucide-react";
import { loginAction, type LoginActionState } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uk } from "@/lib/i18n/uk";

const initialState: LoginActionState = {};

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const [state, formAction, isPending] = useActionState(loginAction, initialState);

  return (
    <Card className="w-full max-w-md border shadow-none">
      <CardHeader className="space-y-4 text-center">
        <div className="mx-auto flex flex-col items-center gap-1.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/bartosh-logo_light-bg.svg"
            alt="BARTOSH photography"
            className="h-10 w-auto dark:hidden"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/bartosh-logo_dark-bg.svg"
            alt="BARTOSH photography"
            className="hidden h-10 w-auto dark:block"
          />
          <span className="text-[10px] font-medium uppercase tracking-[0.32em] text-muted-foreground">
            Die Kunst echter Momente
          </span>
        </div>
          <div className="space-y-1">
          <CardTitle className="text-xl font-light tracking-tight">
            {uk.auth.title}
          </CardTitle>
          <CardDescription>
            Увійдіть по Email + паролю вашої студії або введіть майстер-пароль суперадміна
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}
          <div className="space-y-2">
            <Label htmlFor="email">Email студії (опціонально для SuperAdmin)</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="studio@example.com або залиште порожнім"
                className="h-11 pl-9"
                autoComplete="email"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Пароль</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                name="password"
                type="password"
                required
                autoFocus
                autoComplete="current-password"
                placeholder={uk.auth.passwordPlaceholder}
                className="h-11 pl-9"
              />
            </div>
          </div>

          {state.error ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {state.error}
            </div>
          ) : null}

          <Button type="submit" className="h-11 w-full" disabled={isPending}>
            {isPending ? uk.auth.submitting : uk.auth.submit}
          </Button>
          <div className="border-t pt-4 text-center text-xs text-muted-foreground">
            Ще не маєте акаунту студії?{" "}
            <Link
              href="/register"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              Зареєструвати фотостудію →
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
