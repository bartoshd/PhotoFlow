import { AppShell } from "@/components/layout/app-shell";
import { getStudioTimezone } from "@/lib/studio-timezone";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const studioTimezone = await getStudioTimezone();
  return <AppShell studioTimezone={studioTimezone}>{children}</AppShell>;
}
