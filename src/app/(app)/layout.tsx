import { AppShell } from "@/components/layout/app-shell";
import { getAdminSession } from "@/lib/server-auth";
import { getStudioTimezone } from "@/lib/studio-timezone";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  const studioTimezone = await getStudioTimezone(session?.studioId);

  return (
    <AppShell
      studioTimezone={studioTimezone}
      userRole={session?.role}
      studioName={session?.studioName}
      studioSlug={session?.studioSlug}
      isImpersonating={session?.isImpersonating}
    >
      {children}
    </AppShell>
  );
}
