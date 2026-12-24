import type { Metadata } from "next";
import LoginForm from "./login-form";

export const metadata: Metadata = {
  title: "Panorama 2026 — acesso",
};

export default function LoginPage() {
  return (
    <div className="login-body">
      <main className="login-card">
        <img src="/assets/logo.png" alt="GreenPlat" className="login-logo" />
        <h1>Panorama 2026</h1>
        <p>Informe a senha para abrir o painel.</p>
        <LoginForm />
      </main>
    </div>
  );
}
