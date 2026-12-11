"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { ok: boolean; message: string } | null;

function safeNext(next: FormDataEntryValue | null): string {
  const v = typeof next === "string" ? next : "/";
  return v.startsWith("/") && !v.startsWith("//") ? v : "/";
}

async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

export async function sendMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "Digite um e-mail válido." };
  }

  const supabase = await createClient();
  const next = safeNext(formData.get("next"));
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${await siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`,
      // Só quem o administrador cadastrou pode entrar: nada de conta criada sozinha.
      shouldCreateUser: false,
    },
  });

  if (error) {
    console.error("signInWithOtp falhou:", error.status, error.code, error.message);
    if (error.code === "otp_disabled" || error.code === "signup_disabled" || error.code === "user_not_found") {
      return { ok: false, message: "Este e-mail não está cadastrado no Travessia. Peça acesso ao administrador." };
    }
    if (error.code === "over_email_send_rate_limit" || error.status === 429) {
      return { ok: false, message: "Limite de e-mails atingido. Aguarde alguns minutos e tente de novo." };
    }
    return {
      ok: false,
      message: `Não foi possível enviar o link agora. (detalhe: ${error.code ?? error.status ?? "?"}: ${error.message})`,
    };
  }
  return { ok: true, message: `Enviamos um link de acesso para ${email}. Abra seu e-mail para entrar.` };
}

export async function signInWithPassword(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { ok: false, message: "Preencha e-mail e senha." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    console.error("signInWithPassword falhou:", error.status, error.code, error.message);
    if (error.code === "invalid_credentials") {
      return {
        ok: false,
        message: "E-mail ou senha incorretos. Se você ainda não criou uma senha, entre pelo link e defina em Minha conta.",
      };
    }
    return { ok: false, message: `Não foi possível entrar agora. (detalhe: ${error.code ?? error.status}: ${error.message})` };
  }
  redirect(safeNext(formData.get("next")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
