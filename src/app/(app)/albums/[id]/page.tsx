import { notFound } from "next/navigation";
import { AlbumProjectWorkspace } from "@/components/albums/album-project-workspace";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

export default async function AlbumProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAdminSession();
  const { id } = await params;

  const project = await db.albumProject.findFirst({
    where: { id, studioId: session.studioId },
    include: {
      shoot: { select: { id: true, title: true } },
      client: { select: { id: true, name: true, companyName: true } },
      students: {
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: {
          photos: {
            where: { kind: "INDIVIDUAL" },
            orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
          },
          choices: {
            include: {
              photo: { select: { id: true, kind: true } },
            },
          },
        },
      },
      photos: {
        where: { kind: "COMMON" },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        include: {
          choices: {
            include: {
              student: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  });

  if (!project) {
    notFound();
  }

  const data = {
    id: project.id,
    classToken: project.classToken,
    title: project.title,
    schoolName: project.schoolName,
    className: project.className,
    shootId: project.shootId,
    shootTitle: project.shoot?.title ?? null,
    clientId: project.clientId,
    clientName: project.client
      ? project.client.companyName || project.client.name
      : null,
    maxPortraitsPerChild: project.maxPortraitsPerChild,
    maxCommonLikes: project.maxCommonLikes,
    allowDownload: project.allowDownload,
    commonDriveUrl: project.commonDriveUrl,
    deadline: project.deadline ? project.deadline.toISOString() : null,
    notes: project.notes,
    students: project.students.map((s) => {
      const choiceByPhotoId = new Map(s.choices.map((c) => [c.photoId, c]));
      const commonLikesCount = s.choices.filter(
        (c) => c.photo.kind === "COMMON" && c.isLiked
      ).length;

      return {
        id: s.id,
        name: s.name,
        bookCaption: s.bookCaption || s.name,
        pinCode: s.pinCode,
        accessToken: s.accessToken,
        parentName: s.parentName,
        parentContact: s.parentContact,
        parentComment: s.parentComment,
        status: s.status,
        confirmedAt: s.confirmedAt ? s.confirmedAt.toISOString() : null,
        photos: s.photos.map((p) => {
          const ch = choiceByPhotoId.get(p.id);
          return {
            id: p.id,
            filename: p.filename,
            previewUrl: p.previewUrl,
            tags: ch?.tags ?? [],
            comment: ch?.comment ?? null,
          };
        }),
        commonLikesCount,
      };
    }),
    commonPhotos: project.photos.map((p) => {
      const likedChoices = p.choices.filter((c) => c.isLiked);
      return {
        id: p.id,
        filename: p.filename,
        previewUrl: p.previewUrl,
        likesCount: likedChoices.length,
        likedByNames: likedChoices.map((c) => c.student.name),
        comments: p.choices
          .filter((c) => c.comment?.trim())
          .map((c) => `${c.student.name}: ${c.comment?.trim()}`),
      };
    }),
  };

  return <AlbumProjectWorkspace project={data} />;
}
