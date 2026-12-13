"use server";

import { revalidatePath } from "next/cache";
import { MOCK, requireUser } from "@/lib/data";
import type { TaskStatus } from "@/lib/types";

// Toda regra de permissão está no banco (funções da migration 090000).
async function call(fn: string, args: Record<string, unknown>, failure: string) {
  if (MOCK) return;
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc(fn, args);
  // TRV01: o banco recusou uma cópia do que a pessoa acabou de criar (clique duplo).
  if (error && error.code !== "TRV01") throw new Error(failure);
  revalidatePath("/", "layout");
}

const STATUSES: TaskStatus[] = ["todo", "doing", "done"];

export async function createTask(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const projectId = String(formData.get("projectId") ?? "");
  const ideaId = String(formData.get("ideaId") ?? "");
  const forId = String(formData.get("forId") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (!title || !projectId) return;
  await call(
    "create_task",
    { p_project: projectId, p_title: title, p_idea: ideaId || null, p_for: forId || null, p_note: note },
    "Não foi possível criar a atividade.",
  );
}

export async function setTaskStatus(taskId: string, status: TaskStatus) {
  if (!STATUSES.includes(status)) return;
  await call("set_task_status", { p_task: taskId, p_status: status }, "Não foi possível mudar a situação.");
}

export async function requestHandoff(taskId: string, formData: FormData) {
  const to = String(formData.get("to") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (!to) return;
  await call("request_task_handoff", { p_task: taskId, p_to: to, p_note: note }, "Não foi possível enviar o pedido.");
}

export async function cancelHandoff(taskId: string) {
  await call("cancel_task_handoff", { p_task: taskId }, "Não foi possível desfazer o pedido.");
}

export async function answerHandoff(taskId: string, accept: boolean, formData?: FormData) {
  const note = String(formData?.get("note") ?? "").trim();
  await call("answer_task_handoff", { p_task: taskId, p_accept: accept, p_note: note }, "Não foi possível responder ao pedido.");
}

export async function reassignTask(taskId: string, formData: FormData) {
  const to = String(formData.get("to") ?? "");
  if (!to) return;
  await call("reassign_task", { p_task: taskId, p_to: to }, "Não foi possível redistribuir.");
}

export async function deleteTask(taskId: string) {
  await call("delete_task", { p_task: taskId }, "Não foi possível excluir a atividade.");
}
