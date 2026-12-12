"use client";

import { Plus } from "lucide-react";
import {
  LeadFormDialog,
  type SimpleClientOption,
} from "@/components/leads/lead-form-dialog";
import { ShootFormDialog } from "@/components/shoots/shoot-form-dialog";
import { Button } from "@/components/ui/button";
import { uk } from "@/lib/i18n/uk";

export function DashboardQuickActions({
  clients,
}: {
  clients: SimpleClientOption[];
}) {
  return (
    <>
      <LeadFormDialog
        clients={clients}
        trigger={
          <Button size="sm" variant="outline" className="gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            <span>{uk.dashboard.newLead}</span>
          </Button>
        }
      />
      <ShootFormDialog
        clients={clients}
        trigger={
          <Button size="sm" className="gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            <span>{uk.dashboard.newShoot}</span>
          </Button>
        }
      />
    </>
  );
}
