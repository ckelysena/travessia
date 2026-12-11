"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin";

export type AdminState = { ok: boolean; message: string } | null;

type Role = "organizer" | "member";
const asRole = (v: FormDataEntryValue | null): Role => (v === "organizer" ? "organizer" : "member");

function done() {
  revalidatePath("/", "layout");
}

// Coloca a pessoa no projeto. Se for organizadora, a anterior vira colaboradora
// (cada projeto tem uma única organizadora).
async function putInProject(projectId: string, userId: string, role: Role) {
  const admin = createAdminClient();
  if (role === "organizer") {
    const { error } = await admin
      .from("project_members")
      .update({ role: "member" })
      .eq("project_id", projectId)
      .eq("role", "organizer")
      .neq("user_id", userId);
    if (error) throw error;
  }
  const { data: existing } = await admin
    .from("project_members")
    .select("user_id")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) {
    const { error } = await admin.from("project_members").update({ role }).eq("project_id", projectId).eq("user_id", userId);
    if (error) throw error;
  } else {
    const { data: color } = await admin.rpc("next_member_color", { p_project: projectId });
    const { error } = await admin
      .from("project_members")
      .insert({ project_id: projectId, user_id: userId, role, color: color ?? "#3B5BDB" });
    if (error) throw error;
  }
}

export async function createUser(_prev: AdminState, formData: FormData): Promise<AdminState> {
  await requireAdmin();
  const admin = createAdminClient();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const name = String(formData.get("name") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  const role = asRole(formData.get("role"));

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Digite um e-mail válido." };
  if (password && password.length < 8) return { ok: false, message: "A senha provisória precisa ter pelo menos 8 caracteres." };

  let userId: string | undefined;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    password: password || undefined,
    user_metadata: name ? { name } : undefined,
    // Senha provisória: o app obriga a trocar no primeiro acesso.
    app_metadata: password ? { must_change_password: true } : undefined,
  });
  if (error) {
    if (error.code !== "email_exists") {
      return { ok: false, message: `Não foi possível cadastrar. (detalhe: ${error.code ?? error.status}: ${error.message})` };
    }
    const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
    userId = list?.users.find((u) => u.email?.toLowerCase() === email)?.id;
    if (!userId) return { ok: false, message: "Esse e-mail já existe, mas não consegui encontrá-lo." };
  } else {
    userId = data.user.id;
    if (name) await admin.from("profiles").update({ display_name: name }).eq("id", userId);
  }

  try {
    if (projectId) await putInProject(projectId, userId, role);
  } catch {
    return { ok: false, message: "A pessoa foi cadastrada, mas não consegui colocá-la no projeto." };
  }
  done();
  const how = password
    ? "Envie a ela o endereço do app, o e-mail e a senha provisória. Ela pode trocar a senha em Minha conta."
    : "Peça para ela entrar pelo endereço do app usando “Link por e-mail”.";
  return { ok: true, message: `${name || email} ${error ? "já tinha cadastro e foi atualizada" : "foi cadastrada"}. ${how}` };
}

export async function addToProject(userId: string, formData: FormData) {
  await requireAdmin();
  const projectId = String(formData.get("projectId") ?? "");
  if (!projectId) return;
  await putInProject(projectId, userId, asRole(formData.get("role")));
  done();
}

export async function setProjectRole(projectId: string, userId: string, formData: FormData) {
  await requireAdmin();
  const role = asRole(formData.get("role"));
  if (role === "member") {
    // Não deixa o projeto sem organizadora.
    const admin = createAdminClient();
    const { data } = await admin.from("project_members").select("role").eq("project_id", projectId).eq("user_id", userId).single();
    if (data?.role === "organizer") return;
  }
  await putInProject(projectId, userId, role);
  done();
}

export async function removeFromProject(projectId: string, userId: string) {
  await requireAdmin();
  const admin = createAdminClient();
  // A organizadora só sai depois que outra pessoa assumir o projeto.
  await admin.from("project_members").delete().eq("project_id", projectId).eq("user_id", userId).neq("role", "organizer");
  done();
}

export async function setAdmin(userId: string, value: boolean) {
  const me = await requireAdmin();
  if (me.id === userId) return; // ninguém tira a própria administração
  const admin = createAdminClient();
  await admin.from("profiles").update({ is_admin: value }).eq("id", userId);
  done();
}

export async function deleteUser(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const me = await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  if (!userId || userId === me.id) return { ok: false, message: "Você não pode excluir a sua própria conta." };
  const admin = createAdminClient();

  const { data: org } = await admin.from("project_members").select("project_id").eq("user_id", userId).eq("role", "organizer");
  if (org && org.length > 0) {
    return { ok: false, message: "Essa pessoa organiza um projeto. Passe a organização para outra pessoa antes de excluir." };
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (!error) {
    done();
    return { ok: true, message: "Usuário excluído." };
  }
  // Tem ideias ou contribuições: mantém a autoria no histórico e só bloqueia o acesso.
  await admin.from("project_members").delete().eq("user_id", userId);
  await admin.from("profiles").update({ is_admin: false }).eq("id", userId);
  const { error: banError } = await admin.auth.admin.updateUserById(userId, { ban_duration: "876000h" });
  if (banError) return { ok: false, message: `Não foi possível bloquear. (detalhe: ${banError.message})` };
  done();
  return {
    ok: true,
    message: "Essa pessoa escreveu ideias ou contribuições, então o nome dela continua no histórico. O acesso foi bloqueado e ela saiu de todos os projetos.",
  };
}

export async function unbanUser(userId: string) {
  await requireAdmin();
  const admin = createAdminClient();
  await admin.auth.admin.updateUserById(userId, { ban_duration: "none" });
  done();
}
