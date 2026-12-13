import { notFound } from "next/navigation";
import { ParentAlbumPortal } from "@/components/magic/parent-album-portal";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PublicClassAlbumPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const project = await db.albumProject.findUnique({
    where: { classToken: token },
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
      students: {
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          status: true,
        },
      },
    },
  });

  if (!project) {
    notFound();
  }

  const settings = await db.studioSettings.findUnique({
    where: { studioId: project.studioId },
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
        id: project.id,
        classToken: project.classToken,
        title: project.title,
        schoolName: project.schoolName,
        className: project.className,
        deadline: project.deadline ? project.deadline.toISOString() : null,
        maxPortraitsPerChild: project.maxPortraitsPerChild,
        maxCommonLikes: project.maxCommonLikes,
        allowDownload: project.allowDownload,
      }}
      classStudents={project.students}
      initialPortal={null}
    />
  );
}
