"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { uk } from "@/lib/i18n/uk";

export function CopyLinkButton({
  path,
  label,
  size = "sm",
  variant = "outline",
}: {
  path: string;
  label?: string;
  size?: "sm" | "default" | "icon";
  variant?: "outline" | "secondary" | "ghost";
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Скопіюйте посилання:", url);
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={handleCopy}
      className="gap-1.5"
      title={label ?? uk.common.copyLink}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600" />
          {size !== "icon" ? <span>{uk.common.copied}</span> : null}
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          {size !== "icon" ? <span>{label ?? uk.common.copyLink}</span> : null}
        </>
      )}
    </Button>
  );
}
