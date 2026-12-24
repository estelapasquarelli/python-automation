import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const COOKIE = "panorama_sessao";
export const SESSION_MS = 12 * 60 * 60 * 1000;

const attempts = new Map<string, { count: number; resetAt: number }>();

function senhaAmbiente(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (pw && String(pw).length > 0) return String(pw);
  return null;
}

export function senhaConfigurada(): boolean {
  if (senhaAmbiente()) return true;
  return process.env.NODE_ENV !== "production";
}

function signingKey(): Buffer | null {
  const pw = senhaAmbiente();
  const material = pw || (process.env.NODE_ENV === "production" ? null : "local-preview");
  if (!material) return null;
  return createHash("sha256").update(`panorama-greenplat:${material}`, "utf8").digest();
}

export function senhaConfere(informada: string): boolean {
  const esperada = senhaAmbiente();
  if (!esperada) return process.env.NODE_ENV !== "production" && String(informada || "").length > 0;
  const a = createHash("sha256").update(String(informada || ""), "utf8").digest();
  const b = createHash("sha256").update(String(esperada), "utf8").digest();
  return a.length === b.length && timingSafeEqual(a, b);
}

export function criarToken(): string | null {
  const key = signingKey();
  if (!key) return null;
  const exp = Date.now() + SESSION_MS;
  const nonce = randomBytes(16).toString("hex");
  const payload = `${exp}.${nonce}`;
  const sig = createHmac("sha256", key).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function tokenValido(token: string | undefined): boolean {
  if (!token) return false;
  const key = signingKey();
  if (!key) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [exp, nonce, sig] = parts;
  if (!/^\d+$/.test(exp) || !/^[0-9a-f]+$/i.test(nonce) || !/^[0-9a-f]+$/i.test(sig)) {
    return false;
  }
  if (Date.now() > Number(exp)) return false;
  const payload = `${exp}.${nonce}`;
  const expected = createHmac("sha256", key).update(payload).digest("hex");
  try {
    const a = Buffer.from(sig, "hex");
    const b = Buffer.from(expected, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function autenticado(request: NextRequest): boolean {
  return tokenValido(request.cookies.get(COOKIE)?.value);
}

export function cookieOpcoes(maxAgeSec: number) {
  return {
    httpOnly: true,
    path: "/",
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    maxAge: maxAgeSec,
  };
}

export function ipDe(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "local";
  return "local";
}

export function bloqueado(ip: string): boolean {
  const info = attempts.get(ip);
  if (!info) return false;
  if (Date.now() > info.resetAt) {
    attempts.delete(ip);
    return false;
  }
  return info.count >= 8;
}

export function registrarFalha(ip: string): void {
  const agora = Date.now();
  const info = attempts.get(ip) || { count: 0, resetAt: agora + 15 * 60 * 1000 };
  if (agora > info.resetAt) {
    info.count = 0;
    info.resetAt = agora + 15 * 60 * 1000;
  }
  info.count += 1;
  attempts.set(ip, info);
}

export function limparFalhas(ip: string): void {
  attempts.delete(ip);
}
