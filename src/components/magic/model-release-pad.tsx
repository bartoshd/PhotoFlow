"use client";

import { useRef, useState, useTransition } from "react";
import { CheckCircle2, Eraser, PenLine } from "lucide-react";
import {
  signModelReleaseAdminAction,
  signModelReleaseClientAction,
} from "@/app/actions/documents";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uk } from "@/lib/i18n/uk";
import { formatDateTimeUk } from "@/lib/utils";

export function ModelReleasePad({
  mode,
  shootId,
  clientToken,
  defaultSignerName,
  initialSigned,
}: {
  mode: "admin" | "client";
  shootId?: string;
  clientToken?: string;
  defaultSignerName?: string;
  initialSigned?: {
    signerName: string;
    signedAt: string;
  } | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [signerName, setSignerName] = useState(defaultSignerName ?? "");
  const [signerDocument, setSignerDocument] = useState("");
  const [signedInfo, setSignedInfo] = useState(initialSigned ?? null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const { x, y } = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#18181b";
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasStroke(true);
  }

  function handlePointerUp() {
    drawingRef.current = false;
  }

  function handleClear() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const canvas = canvasRef.current;
    if (!canvas || !hasStroke) {
      setError("Намалюйте підпис у полі нижче");
      return;
    }

    const signatureDataUrl = canvas.toDataURL("image/png");
    startTransition(async () => {
      const res =
        mode === "admin" && shootId
          ? await signModelReleaseAdminAction({
              shootId,
              signerName,
              signerDocument,
              signatureDataUrl,
            })
          : clientToken
            ? await signModelReleaseClientAction({
                clientToken,
                signerName,
                signerDocument,
                signatureDataUrl,
              })
            : { ok: false as const, error: "Відсутній ідентифікатор зйомки" };

      if (!res.ok) {
        setError(res.error);
        return;
      }

      setSignedInfo({
        signerName,
        signedAt: new Date().toISOString(),
      });
    });
  }

  if (signedInfo) {
    return (
      <Card>
        <CardContent className="flex items-center gap-3 p-4 text-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-semibold text-emerald-900 dark:text-emerald-200">
              {uk.documents.releaseSigned}
            </p>
            <p className="text-xs text-muted-foreground">
              {signedInfo.signerName} • {formatDateTimeUk(signedInfo.signedAt)}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <PenLine className="h-4 w-4 text-muted-foreground" />
          <span>{uk.documents.signReleaseTitle}</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="mr-name" className="text-xs">
                ПІБ підписанта *
              </Label>
              <Input
                id="mr-name"
                required
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Олена Коваленко"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="mr-doc" className="text-xs">
                Документ (опціонально)
              </Label>
              <Input
                id="mr-doc"
                value={signerDocument}
                onChange={(e) => setSignerDocument(e.target.value)}
                placeholder="Паспорт / ID"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Підпис пальцем або мишкою</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClear}
                className="h-7 gap-1 text-xs"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Очистити</span>
              </Button>
            </div>
            <canvas
              ref={canvasRef}
              width={560}
              height={180}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full touch-none rounded-lg border bg-white cursor-crosshair"
            />
          </div>

          <p className="text-[11px] text-muted-foreground">
            Підписуючи цей документ, ви надаєте фотографу згоду на обробку та публікацію фотографій зі зйомки у портфоліо та соцмережах.
          </p>

          {error ? (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          <Button type="submit" disabled={isPending} className="w-full">
            {isPending ? uk.common.saving : uk.documents.signReleaseTitle}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
