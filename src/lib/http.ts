import { NextResponse } from "next/server";
import type { ApiError } from "@/types/live";

export function jsonError(status: number, code: string, error: string, retryAfterSec?: number) {
  const body: ApiError = { error, code, ...(retryAfterSec ? { retryAfterSec } : {}) };
  return NextResponse.json(body, {
    status,
    headers: retryAfterSec ? { "Retry-After": String(retryAfterSec) } : undefined,
  });
}
