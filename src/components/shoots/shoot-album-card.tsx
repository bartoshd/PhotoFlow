"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ExternalLink, GraduationCap, Plus } from "lucide-react";
import { createAlbumProjectAction } from "@/app/actions/albums";
import { CopyLinkButton } from "@/components/shared/copy-link-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function ShootAlbumCard({
  shootId,
  shootTitle,
  clientId,
  clientName,
  albums,
}: {
  shootId: string;
  shootTitle: string;
  clientId: string;
  clientName: string;
  albums: Array<{
    id: string;
    title: string;
    classToken: string;
    studentsTotal: number;
    studentsConfirmed: number;
  }>;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleQuickCreate() {
    setError(null);
    startTransition(async () => {
      const res = await createAlbumProjectAction({
        title: shootTitle,
        schoolName: clientName,
        shootId,
        clientId,
        maxPortraitsPerChild: 4,
        maxCommonLikes: 15,
        allowDownload: true,
      });
      if (!res.ok || !res.data?.id) {
        setError(res.ok ? "Помилка створення альбому" : res.error);
        return;
      }
      router.push(`/albums/${res.data.id}`);
    });
  }

  return (
    <Card className="border-primary/40 bg-primary/5">
      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-primary" />
            <span className="font-medium">Рушій «Випускні альбоми»</span>
          </div>
          {albums.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Запустіть окремий шкільний портал: індивідуальні кабінети для кожного учня за PIN-кодом та рейтинг спільних фото класу.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {albums.map((alb) => (
                <div key={alb.id} className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline">
                    {alb.title} ({alb.studentsConfirmed}/{alb.studentsTotal})
                  </Badge>
                  <Button asChild size="sm" className="h-7 gap-1 px-2.5 text-xs">
                    <Link href={`/albums/${alb.id}`}>
                      <span>Відкрити альбом</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </Button>
                  <CopyLinkButton
                    path={`/s/album/${alb.classToken}`}
                    label="Лінк класу"
                    variant="outline"
                  />
                  <Button asChild variant="outline" size="icon" className="h-7 w-7">
                    <Link href={`/s/album/${alb.classToken}`} target="_blank">
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
        </div>

        <Button
          type="button"
          size="sm"
          variant={albums.length === 0 ? "default" : "outline"}
          className="shrink-0 gap-1.5"
          onClick={handleQuickCreate}
          disabled={isPending}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{isPending ? "Створення..." : "Створити клас / альбом"}</span>
        </Button>
      </CardContent>
    </Card>
  );
}
