"use client";

import { FormEvent, useState } from "react";

export default function LoginForm() {
  const [erro, setErro] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErro("");
    const form = event.currentTarget;
    const senha = (form.elements.namedItem("senha") as HTMLInputElement).value;
    const resp = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ senha }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      setErro(data.erro || "Não foi possível entrar.");
      return;
    }
    window.location.href = "/";
  }

  return (
    <form onSubmit={onSubmit}>
      <label htmlFor="senha">Senha</label>
      <input id="senha" name="senha" type="password" autoComplete="current-password" required />
      <button type="submit">Entrar</button>
      {erro ? (
        <p className="login-erro" role="alert">
          {erro}
        </p>
      ) : null}
    </form>
  );
}
