import { AlbumsListWorkspace } from "@/components/albums/albums-list-workspace";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

export default async function AlbumsPage() {
  const session = await requireAdminSession();
  const studioId = session.studioId;

  const [projects, clients, shoots] = await Promise.all([
    db.albumProject.findMany({
      where: { studioId },
      orderBy: [{ createdAt: "desc" }],
      include: {
        shoot: { select: { id: true, title: true } },
        client: { select: { id: true, name: true, companyName: true } },
        students: { select: { id: true, status: true } },
        photos: {
          select: {
            id: true,
            kind: true,
            choices: { select: { isLiked: true } },
          },
        },
      },
    }),
    db.client.findMany({
      where: { studioId },
      select: { id: true, name: true, companyName: true },
      orderBy: { name: "asc" },
    }),
    db.shoot.findMany({
      where: { studioId, status: { not: "CANCELLED" } },
      select: { id: true, title: true, shootType: true },
      orderBy: { startTime: "desc" },
      take: 60,
    }),
  ]);

  const rows = projects.map((p) => {
    const commonPhotos = p.photos.filter((ph) => ph.kind === "COMMON");
    const individualPhotos = p.photos.filter((ph) => ph.kind === "INDIVIDUAL");
    const totalVotes = commonPhotos.reduce(
      (sum, ph) => sum + ph.choices.filter((c) => c.isLiked).length,
      0
    );

    return {
      id: p.id,
      classToken: p.classToken,
      title: p.title,
      schoolName: p.schoolName,
      className: p.className,
      deadline: p.deadline ? p.deadline.toISOString() : null,
      maxPortraitsPerChild: p.maxPortraitsPerChild,
      maxCommonLikes: p.maxCommonLikes,
      shoot: p.shoot,
      client: p.client,
      studentsTotal: p.students.length,
      studentsConfirmed: p.students.filter((s) => s.status === "CONFIRMED").length,
      commonPhotosCount: commonPhotos.length,
      individualPhotosCount: individualPhotos.length,
      totalVotes,
    };
  });

  return <AlbumsListWorkspace projects={rows} clients={clients} shoots={shoots} />;
}
