"use client";

import { useState } from "react";
import { CheckCircle2, FileText, PenLine } from "lucide-react";
import { ModelReleasePad } from "@/components/magic/model-release-pad";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { uk } from "@/lib/i18n/uk";
import { formatDateTimeUk } from "@/lib/utils";

export function ShootDocumentsPanel({
  shootId,
  clientName,
  invoiceNumber,
  defaultInvoiceLocale = "de",
  modelRelease,
}: {
  shootId: string;
  clientName: string;
  invoiceNumber: string | null;
  defaultInvoiceLocale?: "de" | "uk";
  modelRelease: { signerName: string; signedAt: string } | null;
}) {
  const [signOpen, setSignOpen] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <FileText className="h-4 w-4 text-muted-foreground" />
          <span>{uk.documents.title}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1 text-sm">
          <div className="flex items-center gap-2">
            {modelRelease ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>
                  {uk.documents.releaseSigned}:{" "}
                  <strong>{modelRelease.signerName}</strong> (
                  {formatDateTimeUk(modelRelease.signedAt)})
                </span>
              </>
            ) : (
              <span className="text-muted-foreground">
                Model Release: {uk.documents.releasePending}
              </span>
            )}
          </div>
          {invoiceNumber ? (
            <p className="font-mono text-xs text-muted-foreground">
              Номер інвойсу: {invoiceNumber}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <a href={`/api/shoots/${shootId}/invoice`} download>
              <FileText className="h-4 w-4" />
              <span>
                {uk.documents.downloadInvoice} (
                {defaultInvoiceLocale === "uk" ? "UA" : "DE"})
              </span>
            </a>
          </Button>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="gap-1 px-2 text-xs text-muted-foreground"
            title={
              defaultInvoiceLocale === "uk"
                ? "Завантажити рахунок німецькою (DE)"
                : "Завантажити рахунок українською (UA)"
            }
          >
            <a
              href={`/api/shoots/${shootId}/invoice?lang=${defaultInvoiceLocale === "uk" ? "de" : "uk"}`}
              download
            >
              <span>{defaultInvoiceLocale === "uk" ? "DE" : "UA"}</span>
            </a>
          </Button>

          {modelRelease ? (
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <a href={`/api/shoots/${shootId}/model-release`} download>
                <FileText className="h-4 w-4" />
                <span>{uk.documents.downloadRelease}</span>
              </a>
            </Button>
          ) : (
            <Dialog open={signOpen} onOpenChange={setSignOpen}>
              <DialogTrigger asChild>
                <Button variant="secondary" size="sm" className="gap-1.5">
                  <PenLine className="h-4 w-4" />
                  <span>{uk.documents.signReleaseTitle}</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>{uk.documents.signReleaseTitle}</DialogTitle>
                </DialogHeader>
                <ModelReleasePad
                  mode="admin"
                  shootId={shootId}
                  defaultSignerName={clientName}
                />
              </DialogContent>
            </Dialog>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
