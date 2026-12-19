import type { NextRequest } from "next/server";
import { jsonError } from "@/lib/http";
import { isGmiRequestId } from "@/lib/validation";
import { pollRequests } from "@/lib/poll";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isGmiRequestId(id)) return jsonError(400, "bad_id", "Request id must be a UUID.");
  return pollRequests(req.headers, [id.toLowerCase()]);
}
