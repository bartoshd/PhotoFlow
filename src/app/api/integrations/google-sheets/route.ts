import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { isAuthenticatedAdmin } from "@/lib/server-auth";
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
  const isAdmin = await isAuthenticatedAdmin();
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const settings = await getOrCreateGoogleSheetsSettings();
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
  const isSheetsAuthed = await verifyGoogleSheetsSecret(headerSecret);
  const isAdmin = isSheetsAuthed ? false : await isAuthenticatedAdmin();

  if (!isSheetsAuthed && !isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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
      where: { id: "default" },
      create: {
        id: "default",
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
    const result = await pushAllClientsToGoogleSheets();
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }

  if (body.action === "ping") {
    const count = await db.client.count();
    return NextResponse.json({ ok: true, clientsCount: count });
  }

  if (body.action === "upsert_from_sheet" && body.row) {
    const syncedRow = await upsertClientFromGoogleSheetRow(body.row);
    await db.studioSettings.update({
      where: { id: "default" },
      data: { googleSheetsLastSyncAt: new Date() },
    });
    revalidatePath("/clients");
    return NextResponse.json({ ok: true, row: syncedRow });
  }

  if (body.action === "batch_sync") {
    const incoming = Array.isArray(body.rows) ? body.rows : [];
    for (const item of incoming) {
      await upsertClientFromGoogleSheetRow(item);
    }
    await db.studioSettings.update({
      where: { id: "default" },
      data: { googleSheetsLastSyncAt: new Date() },
    });
    const allRows = await listAllClientsForGoogleSheet();
    revalidatePath("/clients");
    return NextResponse.json({ ok: true, rows: allRows });
  }

  return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
}
