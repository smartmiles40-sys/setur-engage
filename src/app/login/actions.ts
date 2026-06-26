"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DEV_SKIP_COOKIE, devSkipEnabled } from "@/lib/auth";

export type LoginState = { error: string } | null;

export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Preencha e-mail e senha." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: "E-mail ou senha inválidos." };
  }

  redirect("/");
}

/** Dev: pula o login setando um cookie que o auth/middleware reconhecem. */
export async function skipLogin() {
  if (!devSkipEnabled) redirect("/login");

  const cookieStore = await cookies();
  cookieStore.set(DEV_SKIP_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24, // 1 dia
  });
  redirect("/");
}

export async function logout() {
  const cookieStore = await cookies();
  cookieStore.delete(DEV_SKIP_COOKIE);

  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
