"use client";

import type { ReactNode } from "react";
import { Camera, FileText, LayoutGrid, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type ShootDetailTabKey = "overview" | "production" | "finances" | "docs";

export function ShootDetailTabs({
  overview,
  production,
  finances,
  documentsAndProofing,
  productionCount,
  proofingCount,
  initialTab = "overview",
}: {
  overview: ReactNode;
  production: ReactNode;
  finances: ReactNode;
  documentsAndProofing: ReactNode;
  productionCount: number;
  proofingCount: number;
  initialTab?: ShootDetailTabKey;
}) {
  return (
    <Tabs defaultValue={initialTab} className="space-y-4">
      <TabsList className="h-auto w-full flex-wrap justify-start gap-1 p-1">
        <TabsTrigger value="overview" className="gap-1.5 text-xs sm:text-sm">
          <LayoutGrid className="h-3.5 w-3.5" />
          <span>Огляд</span>
        </TabsTrigger>
        <TabsTrigger value="production" className="gap-1.5 text-xs sm:text-sm">
          <Camera className="h-3.5 w-3.5" />
          <span>Продакшн</span>
          {productionCount > 0 ? (
            <Badge variant="secondary" className="ml-0.5 h-5 px-1.5 text-[10px]">
              {productionCount}
            </Badge>
          ) : null}
        </TabsTrigger>
        <TabsTrigger value="finances" className="gap-1.5 text-xs sm:text-sm">
          <Wallet className="h-3.5 w-3.5" />
          <span>Фінанси</span>
        </TabsTrigger>
        <TabsTrigger value="docs" className="gap-1.5 text-xs sm:text-sm">
          <FileText className="h-3.5 w-3.5" />
          <span>Proofing і документи</span>
          {proofingCount > 0 ? (
            <Badge variant="secondary" className="ml-0.5 h-5 px-1.5 text-[10px]">
              {proofingCount}
            </Badge>
          ) : null}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="overview" className="space-y-4">
        {overview}
      </TabsContent>
      <TabsContent value="production" className="space-y-4">
        {production}
      </TabsContent>
      <TabsContent value="finances" className="space-y-4">
        {finances}
      </TabsContent>
      <TabsContent value="docs" className="space-y-4">
        {documentsAndProofing}
      </TabsContent>
    </Tabs>
  );
}
