import { NextRequest, NextResponse } from "next/server";
import dados from "@/data/registros.json";
import { autenticado } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!autenticado(request)) {
    return NextResponse.json({ ok: false, erro: "Não autenticado." }, { status: 401 });
  }
  return NextResponse.json(dados, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
