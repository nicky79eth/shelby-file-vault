import { NextRequest, NextResponse } from "next/server";
import { getSessionAddress } from "@/lib/session";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  const address = await getSessionAddress(request);
  return NextResponse.json({ authenticated: Boolean(address), address }, { headers: { "Cache-Control": "no-store" } });
}
