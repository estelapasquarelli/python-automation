import { NextResponse } from "next/server";
import { COOKIE, cookieOpcoes } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE, "", cookieOpcoes(0));
  return response;
}
