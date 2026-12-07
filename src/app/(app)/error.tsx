"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("PhotoFlow route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-4 p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Щось пішло не так</h2>
            <p className="text-sm text-muted-foreground">
              Не вдалося завантажити сторінку. Спробуйте оновити дані ще раз.
            </p>
          </div>
          <Button onClick={reset} className="gap-2">
            <RotateCcw className="h-4 w-4" />
            <span>Спробувати знову</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
