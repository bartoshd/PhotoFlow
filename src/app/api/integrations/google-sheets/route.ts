import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getAdminSession } from "@/lib/server-auth";
import {
  getOrCreateGoogleSheetsSettings,
  listAllClientsForGoogleSheet,
  pushAllClientsToGoogleSheets,
  upsertClientFromGoogleSheetRow,
  verifyGoogleSheetsSecret,
  type IncomingGoogleSheetRow,
} from "@/lib/google-sheets";

export const runtime = "nodejs";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const settings = await getOrCreateGoogleSheetsSettings(session.studioId);
  return NextResponse.json({
    ok: true,
    enabled: settings.googleSheetsEnabled,
    webAppUrl: settings.googleSheetsWebAppUrl ?? "",
    syncSecret: settings.googleSheetsSyncSecret ?? "",
    lastSyncAt: settings.googleSheetsLastSyncAt?.toISOString() ?? null,
  });
}

export async function POST(request: Request) {
  const headerSecret = request.headers.get("x-photoflow-sheets-secret");
  const secretCheck = await verifyGoogleSheetsSecret(headerSecret);
  const adminSession = secretCheck.ok ? null : await getAdminSession();

  const studioId = secretCheck.studioId ?? adminSession?.studioId;
  if (!studioId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const isAdmin = Boolean(adminSession);

  let body: {
    action?: "ping" | "upsert_from_sheet" | "batch_sync" | "push_all" | "save_config";
    row?: IncomingGoogleSheetRow;
    rows?: IncomingGoogleSheetRow[];
    enabled?: boolean;
    webAppUrl?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (body.action === "save_config") {
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const cleanUrl = (body.webAppUrl || "").trim();
    if (cleanUrl && !cleanUrl.startsWith("https://")) {
      return NextResponse.json(
        { ok: false, error: "URL має починатися з https://" },
        { status: 400 }
      );
    }

    await db.studioSettings.upsert({
      where: { studioId },
      create: {
        studioId,
        googleSheetsEnabled: Boolean(body.enabled),
        googleSheetsWebAppUrl: cleanUrl || null,
      },
      update: {
        googleSheetsEnabled: Boolean(body.enabled),
        googleSheetsWebAppUrl: cleanUrl || null,
      },
    });
    revalidatePath("/clients");
    return NextResponse.json({ ok: true });
  }

  if (body.action === "push_all") {
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const result = await pushAllClientsToGoogleSheets(studioId);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }

  if (body.action === "ping") {
    const count = await db.client.count({ where: { studioId } });
    return NextResponse.json({ ok: true, clientsCount: count });
  }

  if (body.action === "upsert_from_sheet" && body.row) {
    const syncedRow = await upsertClientFromGoogleSheetRow(body.row, studioId);
    await db.studioSettings.update({
      where: { studioId },
      data: { googleSheetsLastSyncAt: new Date() },
    });
    revalidatePath("/clients");
    return NextResponse.json({ ok: true, row: syncedRow });
  }

  if (body.action === "batch_sync") {
    const incoming = Array.isArray(body.rows) ? body.rows : [];
    for (const item of incoming) {
      await upsertClientFromGoogleSheetRow(item, studioId);
    }
    await db.studioSettings.update({
      where: { studioId },
      data: { googleSheetsLastSyncAt: new Date() },
    });
    const allRows = await listAllClientsForGoogleSheet(studioId);
    revalidatePath("/clients");
    return NextResponse.json({ ok: true, rows: allRows });
  }

  return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
}
