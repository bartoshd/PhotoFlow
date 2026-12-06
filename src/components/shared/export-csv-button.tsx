import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { uk } from "@/lib/i18n/uk";

export function ExportCsvButton({
  scope = "combined",
  label,
  variant = "outline",
}: {
  scope?: "combined" | "shoots" | "expenses";
  label?: string;
  variant?: "default" | "outline" | "secondary";
}) {
  return (
    <Button asChild variant={variant} size="sm" className="gap-2">
      <a href={`/api/export/csv?scope=${scope}`} download>
        <Download className="h-4 w-4" />
        <span>{label ?? uk.dashboard.exportCsv}</span>
      </a>
    </Button>
  );
}
