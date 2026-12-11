"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data";

export type AccountState = { ok: boolean; message: string } | null;

export async function updateName(_prev: AccountState, formData: FormData): Promise<AccountState> {
  const { supabase, userId } = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { ok: false, message: "Digite seu nome." };
  const { error } = await supabase.from("profiles").update({ display_name: name, updated_at: new Date().toISOString() }).eq("id", userId);
  if (error) return { ok: false, message: "Não foi possível salvar o nome." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Nome salvo." };
}

export async function updatePassword(_prev: AccountState, formData: FormData): Promise<AccountState> {
  const { supabase } = await requireUser();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { ok: false, message: "A senha precisa ter pelo menos 8 caracteres." };
  if (password !== confirm) return { ok: false, message: "As duas senhas não são iguais." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { ok: false, message: "Essa já é a sua senha atual." };
    if (error.code === "weak_password") return { ok: false, message: "Senha fraca. Use letras e números." };
    return { ok: false, message: `Não foi possível salvar a senha. (detalhe: ${error.code ?? error.status}: ${error.message})` };
  }
  return { ok: true, message: "Senha salva. Da próxima vez, entre com e-mail e senha." };
}
