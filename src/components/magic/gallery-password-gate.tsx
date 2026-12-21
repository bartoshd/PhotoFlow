"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock } from "lucide-react";
import { unlockGalleryAction } from "@/app/actions/proofing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function GalleryPasswordGate({
  clientToken,
  shootTitle,
  clientName,
}: {
  clientToken: string;
  shootTitle: string;
  clientName?: string | null;
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!password.trim()) {
      setError("Введіть пароль до галереї");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await unlockGalleryAction(clientToken, password);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <section className="relative mx-auto max-w-md overflow-hidden rounded-[6px] border bg-card p-6 sm:p-8">
      <span className="pointer-events-none absolute right-4 top-4 h-3 w-3 border-r-2 border-t-2 border-[#FF6600]" />
      <span className="pointer-events-none absolute bottom-4 right-4 h-3 w-3 border-b-2 border-r-2 border-[#FF6600]" />

      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border bg-secondary text-[var(--brand-orange-text)]">
            <Lock className="h-4 w-4" />
          </span>
          <div>
            <p className="t-label text-[10px] text-[var(--brand-orange-text)]">
              Private Gallery
            </p>
            <p className="text-xs text-muted-foreground">
              Доступ захищено паролем
            </p>
          </div>
        </div>

        <div className="space-y-1">
          <h2 className="font-display text-2xl font-light tracking-[-0.015em]">
            {shootTitle}
          </h2>
          {clientName ? (
            <p className="text-xs text-muted-foreground">{clientName}</p>
          ) : null}
        </div>

        <div className="h-[2px] w-10 bg-[#FF6600]" />

        <p className="text-xs leading-relaxed text-muted-foreground">
          Щоб переглянути фотографії, обрати кадри для ретуші або завантажити архів, введіть пароль, який надіслав фотограф.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Пароль до галереї..."
              autoFocus
              className="pr-9"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? "Сховати пароль" : "Показати пароль"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>

          {error ? (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          <Button
            type="submit"
            variant="accent"
            disabled={isPending || !password.trim()}
            className="w-full"
          >
            {isPending ? "Перевірка..." : "Відкрити галерею"}
          </Button>
        </form>
      </div>
    </section>
  );
}
