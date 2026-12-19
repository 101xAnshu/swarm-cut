import type { NextRequest } from "next/server";
import { jsonError } from "@/lib/http";
import { parseRequestIds } from "@/lib/validation";
import { pollRequests } from "@/lib/poll";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const parsed = parseRequestIds(req.nextUrl.searchParams.get("ids"));
  if (!parsed.ok) return jsonError(400, "bad_ids", parsed.error);
  return pollRequests(req.headers, parsed.ids);
}
