import { NextRequest, NextResponse } from "next/server";
import {
  COOKIE,
  SESSION_MS,
  bloqueado,
  cookieOpcoes,
  criarToken,
  ipDe,
  limparFalhas,
  registrarFalha,
  senhaConfere,
  senhaConfigurada,
} from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!senhaConfigurada()) {
    return NextResponse.json(
      { ok: false, erro: "A senha de acesso ainda não foi configurada." },
      { status: 503 }
    );
  }

  const ip = ipDe(request);
  if (bloqueado(ip)) {
    return NextResponse.json(
      { ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." },
      { status: 429 }
    );
  }

  let senha = "";
  const tipo = String(request.headers.get("content-type") || "");
  try {
    if (tipo.includes("application/json")) {
      const body = await request.json();
      senha = String(body?.senha || "");
    } else {
      const bruto = await request.text();
      senha = String(new URLSearchParams(bruto).get("senha") || "");
    }
  } catch {
    return NextResponse.json({ ok: false, erro: "Pedido inválido." }, { status: 400 });
  }

  if (!senhaConfere(senha)) {
    registrarFalha(ip);
    return NextResponse.json({ ok: false, erro: "Senha incorreta." }, { status: 401 });
  }

  const token = criarToken();
  if (!token) {
    return NextResponse.json(
      { ok: false, erro: "A senha de acesso ainda não foi configurada." },
      { status: 503 }
    );
  }

  limparFalhas(ip);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE, token, cookieOpcoes(SESSION_MS / 1000));
  return response;
}
