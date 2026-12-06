"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteClientAction } from "@/app/actions/clients";
import { Button } from "@/components/ui/button";
import { uk } from "@/lib/i18n/uk";

export function DeleteClientButton({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleDelete() {
    if (!window.confirm(uk.common.confirmDelete)) return;
    setError(null);
    startTransition(async () => {
      const res = await deleteClientAction(clientId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push("/clients");
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={handleDelete}
        disabled={isPending}
      >
        <Trash2 className="h-4 w-4" />
        <span>{uk.common.delete}</span>
      </Button>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
