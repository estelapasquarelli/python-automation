import { readFileSync } from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { autenticado } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function carregarPainel(): string {
  const html = readFileSync(path.join(process.cwd(), "private", "dashboard.html"), "utf8");
  const appJs = readFileSync(path.join(process.cwd(), "private", "app.js"), "utf8");
  return html.replace('<script src="/assets/app.js"></script>', `<script>${appJs}</script>`);
}

export async function GET(request: NextRequest) {
  if (!autenticado(request)) {
    return new NextResponse(null, {
      status: 307,
      headers: { Location: "/login", "Cache-Control": "private, no-store" },
    });
  }
  return new NextResponse(carregarPainel(), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}
