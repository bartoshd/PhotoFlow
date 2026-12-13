import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { constantTimeEqual } from "@/lib/telegram";
import { webhookLeadSchema } from "@/lib/validations";

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization") ?? "";
  const bearer = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerSecret = request.headers.get("x-webhook-secret")?.trim() ?? "";
  const provided = bearer || headerSecret;

  if (!provided) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const studioSlugParam = request.nextUrl.searchParams.get("studio")?.trim().toLowerCase();
  const candidates = await db.studioSettings.findMany({
    where: studioSlugParam
      ? { studio: { slug: studioSlugParam } }
      : {},
    select: {
      studioId: true,
      webhookSecret: true,
      studio: { select: { status: true } },
    },
  });

  let matchedStudioId: string | null = null;
  for (const row of candidates) {
    const expected = row.webhookSecret?.trim();
    if (expected && constantTimeEqual(provided, expected)) {
      if (row.studio.status === "SUSPENDED") {
        return NextResponse.json({ error: "Studio is suspended" }, { status: 403 });
      }
      matchedStudioId = row.studioId;
      break;
    }
  }

  if (!matchedStudioId && (!studioSlugParam || studioSlugParam === "bartosh")) {
    const envSecret = process.env.WEBHOOK_SECRET?.trim();
    if (envSecret && constantTimeEqual(provided, envSecret)) {
      matchedStudioId = "default";
    }
  }

  if (!matchedStudioId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = webhookLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const studioId = matchedStudioId;

  const createdLead = await db.$transaction(async (tx) => {
    let clientId: string | null = null;

    if (data.email || data.phone) {
      const existing = await tx.client.findFirst({
        where: {
          studioId,
          OR: [
            data.email ? { email: data.email } : undefined,
            data.phone ? { phone: data.phone } : undefined,
          ].filter(Boolean) as { email?: string; phone?: string }[],
        },
        select: { id: true },
      });
      if (existing) clientId = existing.id;
    }

    if (!clientId && data.clientName) {
      const client = await tx.client.create({
        data: {
          studioId,
          name: data.clientName,
          email: data.email,
          phone: data.phone,
        },
        select: { id: true },
      });
      clientId = client.id;
    }

    return tx.lead.create({
      data: {
        studioId,
        title: data.title,
        clientId,
        status: "NEW",
        source: data.source ?? "Website",
        estimatedPrice: data.estimatedPrice,
        currency: data.currency,
        desiredDate: data.desiredDate,
        notes: data.notes,
      },
      select: { id: true, status: true },
    });
  });

  const { notifyNewLead } = await import("@/lib/telegram");
  await notifyNewLead({
    studioId,
    leadId: createdLead.id,
    title: data.title,
    clientName: data.clientName ?? "Невідомий клієнт",
    source: data.source ?? "Website",
    estimatedPrice: data.estimatedPrice,
    currency: data.currency,
  });

  return NextResponse.json({ ok: true, lead: createdLead }, { status: 201 });
}
