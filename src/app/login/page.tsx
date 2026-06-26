import type { Metadata } from "next";
import { LoginForm } from "./login-form";
import { Logo } from "@/components/app/logo";

export const metadata: Metadata = { title: "Entrar · Setur Engage" };

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      {/* Painel de marca */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-primary/30 blur-3xl"
        />
        <Logo className="relative" />
        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-white">
            O command center comercial da Setur.
          </h2>
          <p className="mt-3 text-sidebar-muted">
            Prospecção, ligações, cadências e visibilidade total da operação de
            SDR — num só lugar, estável.
          </p>
        </div>
        <p className="relative text-xs text-sidebar-muted">
          © {new Date().getFullYear()} Setur Engage
        </p>
      </div>

      {/* Formulário */}
      <div className="flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo dark />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Entrar</h1>
          <p className="mb-6 mt-1 text-sm text-muted-foreground">
            Acesse sua conta para gerenciar a prospecção.
          </p>
          <LoginForm />
          <p className="mt-6 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
            <strong>Demo:</strong> gestor@seturengage.com · sdr1@seturengage.com
            <br />
            senha: <code className="font-mono">engage123</code> (rode{" "}
            <code className="font-mono">npm run seed</code>)
          </p>
        </div>
      </div>
    </div>
  );
}
