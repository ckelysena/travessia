"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getMe, MOCK, requireUser, type ItemStatus } from "@/lib/data";
import { ATTACHMENTS_BUCKET } from "@/lib/attachments";
import { createAdminClient } from "@/lib/supabase/admin";

const refresh = (projectId: string) => revalidatePath(`/p/${projectId}`, "layout");

// O banco recusa (código TRV01) um item igual ao que a mesma pessoa acabou de
// criar, como no clique duplo em "salvar". Devolve o id do item que já existe.
function repeatedId(error: { code?: string; details?: string | null } | null) {
  return error?.code === "TRV01" ? String(error.details ?? "") : null;
}

export async function createProject(formData: FormData) {
  const { supabase } = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (!name) return;
  const me = await getMe();
  // Dentro de uma pasta (ex.: Brainstorm), o projeto já nasce nela. Sem pasta, o banco põe na primeira.
  const folderId = String(formData.get("folderId") ?? "");
  const row: { name: string; description: string; folder_id?: string } = { name, description };
  if (folderId) row.folder_id = folderId;
  const { data, error } = await supabase.from("projects").insert(row).select("id").single();
  const repeated = repeatedId(error);
  if (repeated) redirect(`/p/${repeated}`);
  if (error) throw new Error("Não foi possível criar o projeto.");
  const organizerId = String(formData.get("organizerId") ?? "");
  if (organizerId && organizerId !== me.id) {
    // Quem cria entra como organizadora pelo gatilho; aqui a pessoa escolhida
    // assume e quem criou fica como colaborador.
    const admin = createAdminClient();
    const { data: color } = await admin.rpc("next_member_color", { p_project: data.id });
    // Todo mundo já entra no projeto como colaborador; aqui a pessoa escolhida vira organizadora.
    const { data: already } = await admin
      .from("project_members")
      .update({ role: "organizer" })
      .eq("project_id", data.id)
      .eq("user_id", organizerId)
      .select("user_id");
    if (!already?.length) {
      await admin.from("project_members").insert({ project_id: data.id, user_id: organizerId, role: "organizer", color: color ?? "#3B5BDB" });
    }
    await admin.from("project_members").update({ role: "member" }).eq("project_id", data.id).eq("user_id", me.id);
  }
  revalidatePath("/", "layout");
  redirect(`/p/${data.id}`);
}

// ---------- Projeto: editar, mandar para a Lixeira e restaurar ----------
// Excluir não apaga nada: o projeto ganha deleted_at e some das listas.
// O banco confere a permissão (quem organiza ou o administrador) e registra no histórico.
export async function editProject(projectId: string, formData: FormData) {
  const { supabase } = await requireUser();
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  const description = String(formData.get("description") ?? "").trim().slice(0, 4000);
  if (!name) return;
  // Pasta do projeto (Brainstorm, TRAVESSIA...). Só vem no formulário quando há pastas.
  const folderId = formData.get("folderId");
  const changes: { name: string; description: string; folder_id?: string } = { name, description };
  if (typeof folderId === "string" && folderId) changes.folder_id = folderId;
  const { data, error } = await supabase.from("projects").update(changes).eq("id", projectId).select("id");
  if (error || !data?.length) throw new Error("Só quem organiza o projeto ou o administrador pode editar.");
  revalidatePath("/", "layout");
}

// ---------- Pastas (ex.: Brainstorm, TRAVESSIA) ----------
// Só o administrador cria pastas; o banco confere de novo.
export async function createFolder(formData: FormData) {
  const { supabase } = await requireUser();
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  if (!name) return;
  const { data, error } = await supabase.from("folders").insert({ name }).select("id").single();
  if (error || !data) throw new Error("Só o administrador pode criar pastas.");
  revalidatePath("/", "layout");
  redirect(`/pasta/${data.id}`);
}

export async function trashProject(projectId: string) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("projects")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", projectId)
    .select("id");
  if (error || !data?.length) throw new Error("Só quem organiza o projeto ou o administrador pode excluir.");
  revalidatePath("/", "layout");
  redirect(`/?excluido=${projectId}`);
}

export async function restoreProject(projectId: string) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("projects").update({ deleted_at: null }).eq("id", projectId).select("id");
  if (error || !data?.length) throw new Error("Só quem organiza o projeto ou o administrador pode restaurar.");
  revalidatePath("/", "layout");
  redirect(`/p/${projectId}`);
}

export async function proposeIdea(projectId: string, formData: FormData) {
  const { supabase } = await requireUser();
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!title) return;
  const { data, error } = await supabase
    .from("ideas")
    .insert({ project_id: projectId, title, body })
    .select("id")
    .single();
  const repeated = repeatedId(error);
  if (repeated) redirect(`/p/${projectId}/i/${repeated}`);
  if (error) throw new Error("Não foi possível registrar a ideia.");
  refresh(projectId);
  redirect(`/p/${projectId}/i/${data.id}`);
}

export async function setIdeaStatus(projectId: string, ideaId: string, status: ItemStatus) {
  const { supabase } = await requireUser();
  // A RLS garante que só a organizadora consegue mudar o status.
  const { error } = await supabase.from("ideas").update({ status }).eq("id", ideaId);
  if (error) throw new Error("Não foi possível atualizar a ideia.");
  refresh(projectId);
}

export async function createInvite(projectId: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("project_invites").insert({ project_id: projectId });
  if (error) throw new Error("Só a organizadora pode convidar.");
  refresh(projectId);
}

export async function contribute(projectId: string, ideaId: string, formData: FormData) {
  const { supabase } = await requireUser();
  const body = String(formData.get("body") ?? "").trim();
  if (!body) return;
  const { error } = await supabase.from("contributions").insert({ idea_id: ideaId, body, kind: "suggestion" });
  if (error && !repeatedId(error)) throw new Error("Não foi possível enviar a contribuição.");
  refresh(projectId);
}

export async function setContributionStatus(projectId: string, contributionId: string, status: ItemStatus) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("contributions").update({ status }).eq("id", contributionId);
  if (error) throw new Error("Não foi possível atualizar a contribuição.");
  refresh(projectId);
}

export async function editIdea(projectId: string, ideaId: string, formData: FormData) {
  const { supabase } = await requireUser();
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!title) return;
  const { error } = await supabase.from("ideas").update({ title, body }).eq("id", ideaId);
  if (error) throw new Error("Só a organizadora pode editar.");
  refresh(projectId);
}

export async function deleteIdea(projectId: string, ideaId: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("ideas").delete().eq("id", ideaId);
  if (error) throw new Error("Só quem organiza o projeto ou o administrador pode excluir ideias.");
  refresh(projectId);
  redirect(`/p/${projectId}`);
}

export async function deleteContribution(projectId: string, contributionId: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("contributions").delete().eq("id", contributionId);
  if (error) throw new Error("Só quem organiza o projeto ou o administrador pode excluir trechos.");
  refresh(projectId);
}

export async function moveIdea(projectId: string, ideaId: string, formData: FormData) {
  const { supabase } = await requireUser();
  const target = String(formData.get("target") ?? "");
  if (!target) return;
  const { error } = await supabase.rpc("move_idea", { p_idea: ideaId, p_target: target });
  if (error) throw new Error("Não foi possível mover: só o administrador, ou quem organiza os dois projetos, pode mover ideias.");
  refresh(projectId);
  refresh(target);
  redirect(`/p/${target}/i/${ideaId}`);
}

export type SuggestionState = { ok: boolean; message: string } | null;

// Leva uma proposta da conversa com a IA para a fila de aprovação.
// Entra sempre como pendente e com origem "IA" (o banco garante).
export async function sendAiSuggestion(projectId: string, _prev: SuggestionState, formData: FormData): Promise<SuggestionState> {
  const { supabase } = await requireUser();
  const target = String(formData.get("target") ?? "");
  const text = String(formData.get("text") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  if (!text) return { ok: false, message: "Escreva o texto da sugestão." };

  if (target === "nova") {
    if (!title) return { ok: false, message: "Dê um título para a ideia nova." };
    const { error } = await supabase.from("ideas").insert({ project_id: projectId, title, body: text, origin: "ai" });
    if (error && !repeatedId(error)) return { ok: false, message: "Não foi possível enviar a sugestão." };
  } else {
    const { error } = await supabase.from("contributions").insert({ idea_id: target, body: text, origin: "ai", kind: "suggestion" });
    if (error && !repeatedId(error)) return { ok: false, message: "Não foi possível enviar a sugestão." };
  }
  refresh(projectId);
  return { ok: true, message: "Na fila de aprovação. Enviada por você, com a conversa como origem." };
}

// ---------- Ferramentas ----------
function toolFields(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  const category = String(formData.get("category") ?? "").trim().slice(0, 60);
  const description = String(formData.get("description") ?? "").trim().slice(0, 4000);
  let link = String(formData.get("link") ?? "").trim().slice(0, 500);
  if (link && !/^https?:\/\//i.test(link)) link = `https://${link}`;
  try {
    if (link) new URL(link);
  } catch {
    link = "";
  }
  return { name, category, description, link };
}
const refreshTools = (projectId: string) => {
  revalidatePath(`/p/${projectId}/ferramentas`);
  refresh(projectId);
};

// Ideia ou ferramenta registrada na tela inicial para todos os projetos ou alguns.
// O banco (share_item) cria um registro em cada projeto escolhido, pendente de
// aprovação de quem organiza aquele projeto, sempre com o nome de quem registrou.
async function shareItem(kind: "idea" | "tool", formData: FormData) {
  const { supabase } = await requireUser();
  const all = formData.get("all") === "1";
  const projects = all ? [] : formData.getAll("projects").map(String).filter(Boolean);
  const anchor = kind === "idea" ? "ideia" : "ferramenta";
  let title: string;
  let body: string;
  let category = "";
  let link = "";
  if (kind === "idea") {
    title = String(formData.get("title") ?? "").trim().slice(0, 200);
    body = String(formData.get("body") ?? "").trim().slice(0, 20000);
  } else {
    const f = toolFields(formData);
    ({ name: title, description: body, category, link } = f);
  }
  if (!title) redirect(`/?abrir=${anchor}#nova-${anchor}`);
  if (!all && projects.length === 0) redirect(`/?abrir=${anchor}&aviso=sem-projeto#nova-${anchor}`);
  const { data, error } = await supabase.rpc("share_item", {
    p_kind: kind,
    p_title: title,
    p_body: body,
    p_category: category,
    p_link: link,
    p_all: all,
    p_projects: projects,
  });
  if (error) throw new Error(kind === "idea" ? "Não foi possível registrar a ideia." : "Não foi possível registrar a ferramenta.");
  revalidatePath("/", "layout");
  redirect(`/?registrado=${anchor}&n=${Number(data ?? 0)}${all ? "&todos=1" : ""}`);
}

export async function shareIdea(formData: FormData) {
  await shareItem("idea", formData);
}

export async function shareTool(formData: FormData) {
  await shareItem("tool", formData);
}

export async function editTool(projectId: string, toolId: string, formData: FormData) {
  const { supabase } = await requireUser();
  const fields = toolFields(formData);
  if (!fields.name) return;
  const { error } = await supabase.from("tools").update(fields).eq("id", toolId);
  if (error) throw new Error("Só quem organiza o projeto pode editar ferramentas.");
  refreshTools(projectId);
}

export async function setToolStatus(projectId: string, toolId: string, status: ItemStatus) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("tools").update({ status }).eq("id", toolId);
  if (error) throw new Error("Só quem organiza o projeto pode aprovar ferramentas.");
  refreshTools(projectId);
}

export async function deleteTool(projectId: string, toolId: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("tools").delete().eq("id", toolId);
  if (error) throw new Error("Só quem organiza o projeto ou o administrador pode excluir ferramentas.");
  refreshTools(projectId);
}

// ---------- Anexos ----------
// O navegador sobe os arquivos direto para o Supabase (a Vercel só aceita 4,5 MB
// por envio) e depois chama esta função, que liga os arquivos aos projetos.
export async function registerAttachments(input: {
  files: { path: string; name: string }[];
  description: string;
  all: boolean;
  projects: string[];
}): Promise<{ ok: true; projects: number } | { ok: false }> {
  if (MOCK) return { ok: true, projects: 3 };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("share_attachments", {
    p_files: input.files.map(({ path, name }) => ({ path: String(path), name: String(name) })),
    p_description: String(input.description ?? ""),
    p_all: input.all === true,
    p_projects: input.all === true ? [] : input.projects.map(String),
  });
  if (error) {
    console.error("share_attachments", error.message);
    return { ok: false };
  }
  revalidatePath("/", "layout");
  return { ok: true, projects: Number(data ?? 0) };
}

export async function approveAttachment(projectId: string, linkId: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("approve_attachment", { p_link: linkId });
  if (error) throw new Error("Só quem organiza o projeto ou o administrador pode aprovar anexos.");
  refresh(projectId);
}

export async function removeAttachment(projectId: string, linkId: string) {
  const { supabase } = await requireUser();
  const { data: path, error } = await supabase.rpc("remove_attachment", { p_link: linkId });
  if (error) throw new Error("Só quem organiza o projeto ou o administrador pode excluir este anexo.");
  // Saiu do último projeto: apaga o arquivo e libera o espaço.
  if (path) {
    const { error: gone } = await createAdminClient().storage.from(ATTACHMENTS_BUCKET).remove([path as string]);
    if (gone) console.error("anexo sem dono no storage", path, gone.message);
  }
  refresh(projectId);
}
