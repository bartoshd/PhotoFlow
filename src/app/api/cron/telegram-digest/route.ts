import { NextResponse } from "next/server";
import { isAuthenticatedAdmin } from "@/lib/server-auth";
import {
  constantTimeEqual,
  getTelegramConfig,
  runTelegramSchedulerTick,
} from "@/lib/telegram";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const config = getTelegramConfig();
  const authHeader = request.headers.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : "";

  const isCronAuthorized =
    Boolean(config.cronSecret) &&
    Boolean(bearerToken) &&
    constantTimeEqual(bearerToken, config.cronSecret);

  const isAdminSession = isCronAuthorized ? false : await isAuthenticatedAdmin();

  if (!isCronAuthorized && !isAdminSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const forceDigest = url.searchParams.get("force") === "1";

  const result = await runTelegramSchedulerTick({ forceDigest });

  if (!result.ok) {
    const status = !config.configured ? 400 : 502;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json(result);
}
