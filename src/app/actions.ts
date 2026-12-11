"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, type ItemStatus } from "@/lib/data";

export async function createProject(formData: FormData) {
  const { supabase } = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (!name) return;
  const { data, error } = await supabase
    .from("projects")
    .insert({ name, description })
    .select("id")
    .single();
  if (error) throw new Error("Não foi possível criar o projeto.");
  redirect(`/p/${data.id}`);
}

export async function proposeIdea(projectId: string, formData: FormData) {
  const { supabase } = await requireUser();
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!title) return;
  const { error } = await supabase.from("ideas").insert({ project_id: projectId, title, body });
  if (error) throw new Error("Não foi possível registrar a ideia.");
  revalidatePath(`/p/${projectId}`);
}

export async function setIdeaStatus(projectId: string, ideaId: string, status: ItemStatus) {
  const { supabase } = await requireUser();
  // A RLS garante que só a organizadora consegue mudar o status.
  const { error } = await supabase.from("ideas").update({ status }).eq("id", ideaId);
  if (error) throw new Error("Não foi possível atualizar a ideia.");
  revalidatePath(`/p/${projectId}`);
  revalidatePath(`/p/${projectId}/i/${ideaId}`);
}

export async function createInvite(projectId: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("project_invites").insert({ project_id: projectId });
  if (error) throw new Error("Só a organizadora pode convidar.");
  revalidatePath(`/p/${projectId}`);
}

export async function contribute(projectId: string, ideaId: string, formData: FormData) {
  const { supabase } = await requireUser();
  const body = String(formData.get("body") ?? "").trim();
  const kind = formData.get("kind") === "comment" ? "comment" : "suggestion";
  if (!body) return;
  const { error } = await supabase.from("contributions").insert({ idea_id: ideaId, body, kind });
  if (error) throw new Error("Não foi possível enviar a contribuição.");
  revalidatePath(`/p/${projectId}/i/${ideaId}`);
}

export async function setContributionStatus(
  projectId: string,
  ideaId: string,
  contributionId: string,
  status: ItemStatus,
) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("contributions").update({ status }).eq("id", contributionId);
  if (error) throw new Error("Não foi possível atualizar a contribuição.");
  revalidatePath(`/p/${projectId}/i/${ideaId}`);
}

export async function editIdea(projectId: string, ideaId: string, formData: FormData) {
  const { supabase } = await requireUser();
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!title) return;
  const { error } = await supabase.from("ideas").update({ title, body }).eq("id", ideaId);
  if (error) throw new Error("Só a organizadora pode editar.");
  revalidatePath(`/p/${projectId}/i/${ideaId}`);
  revalidatePath(`/p/${projectId}`);
}
