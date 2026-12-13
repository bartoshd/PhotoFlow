import { notFound } from "next/navigation";
import { loadStudentPortalData } from "@/app/actions/albums";
import { ParentAlbumPortal } from "@/components/magic/parent-album-portal";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PublicDirectStudentAlbumPage({
  params,
}: {
  params: Promise<{ studentToken: string }>;
}) {
  const { studentToken } = await params;

  const [studentRecord, portal] = await Promise.all([
    db.albumStudent.findUnique({
      where: { accessToken: studentToken },
      select: {
        project: {
          select: {
            id: true,
            studioId: true,
            classToken: true,
            title: true,
            schoolName: true,
            className: true,
            deadline: true,
            maxPortraitsPerChild: true,
            maxCommonLikes: true,
            allowDownload: true,
          },
        },
      },
    }),
    loadStudentPortalData(studentToken),
  ]);

  if (!studentRecord || !portal) {
    notFound();
  }

  const p = studentRecord.project;
  const settings = await db.studioSettings.findUnique({
    where: { studioId: p.studioId },
    select: { businessName: true, logoUrl: true, brandColor: true },
  });
  return (
    <ParentAlbumPortal
      studio={{
        businessName: settings?.businessName ?? "PhotoFlow Studio",
        logoUrl: settings?.logoUrl ?? null,
        brandColor: settings?.brandColor ?? "#FF6600",
      }}
      project={{
        id: p.id,
        classToken: p.classToken,
        title: p.title,
        schoolName: p.schoolName,
        className: p.className,
        deadline: p.deadline ? p.deadline.toISOString() : null,
        maxPortraitsPerChild: p.maxPortraitsPerChild,
        maxCommonLikes: p.maxCommonLikes,
        allowDownload: p.allowDownload,
      }}
      initialPortal={portal}
    />
  );
}
