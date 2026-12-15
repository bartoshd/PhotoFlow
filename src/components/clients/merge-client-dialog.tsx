"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { GitMerge, Search } from "lucide-react";
import { mergeClientsAction } from "@/app/actions/clients";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface SimpleMergeClientOption {
  id: string;
  name: string;
  companyName?: string | null;
}

export function MergeClientDialog({
  sourceClient,
  otherClients,
  trigger,
  onMerged,
}: {
  sourceClient: {
    id: string;
    name: string;
    companyName?: string | null;
    shootsCount?: number;
  };
  otherClients: SimpleMergeClientOption[];
  trigger?: React.ReactNode;
  onMerged?: (targetClientId: string) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return otherClients
      .filter((c) => c.id !== sourceClient.id)
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          (c.companyName?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name, "uk"));
  }, [otherClients, search, sourceClient.id]);

  function handleSubmit() {
    if (!selectedId) {
      setError("Оберіть клієнта, на якого перенести дані");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await mergeClientsAction({
        sourceClientId: sourceClient.id,
        targetClientId: selectedId,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      setSearch("");
      setSelectedId("");
      onMerged?.(selectedId);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
            <GitMerge className="h-3.5 w-3.5" />
            <span>Обʼєднати</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Обʼєднати клієнта та перенести зйомки</DialogTitle>
          <DialogDescription>
            Усі зйомки{typeof sourceClient.shootsCount === "number" ? ` (${sourceClient.shootsCount})` : ""}, ліди, пропозиції та нотатки з{" "}
            <span className="font-semibold text-foreground">«{sourceClient.name}»</span>{" "}
            будуть перенесені на обраного клієнта, після чого цей дубль буде видалено.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Пошук клієнта за імʼям або компанією..."
              className="pl-8"
            />
          </div>

          <div className="max-h-56 overflow-y-auto rounded-md border border-border divide-y divide-border">
            {candidates.length === 0 ? (
              <p className="p-3 text-center text-xs text-muted-foreground">
                Не знайдено інших клієнтів
              </p>
            ) : (
              candidates.map((c) => {
                const isSelected = c.id === selectedId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={cn(
                      "flex w-full items-center justify-between px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60",
                      isSelected &&
                        "bg-secondary font-medium text-[var(--brand-orange-text)]"
                    )}
                  >
                    <span className="truncate">
                      {c.name}
                      {c.companyName ? (
                        <span className="ml-1.5 text-xs text-muted-foreground">
                          ({c.companyName})
                        </span>
                      ) : null}
                    </span>
                    {isSelected ? (
                      <span className="ml-2 shrink-0 text-xs font-semibold">Обрано</span>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>

          {error ? <p className="text-xs text-destructive">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setOpen(false)}
            disabled={isPending}
          >
            Скасувати
          </Button>
          <Button
            type="button"
            disabled={!selectedId || isPending}
            onClick={handleSubmit}
          >
            {isPending ? "Перенесення..." : "Обʼєднати і видалити дубль"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
