"use server";

import { revalidatePath } from "next/cache";
import { MOCK, requireUser } from "@/lib/data";
import type { TaskStatus } from "@/lib/types";

// Toda regra de permissão está no banco (funções da migrations 20261211090000, 20261222230000, 20261223060000 e 20261226160000).
async function call(fn: string, args: Record<string, unknown>, failure: string) {
  if (MOCK) return;
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc(fn, args);
  // TRV01: o banco recusou uma cópia do que a pessoa acabou de criar (clique duplo).
  if (error && error.code !== "TRV01") throw new Error(failure);
  revalidatePath("/", "layout");
}

const STATUSES: TaskStatus[] = ["todo", "doing", "done"];

function readTask(formData: FormData) {
  const title = String(formData.get("title") ?? "").replace(/\s+/g, " ").trim();
  const projectId = String(formData.get("projectId") ?? "");
  const ideaId = String(formData.get("ideaId") ?? "");
  const people = formData.getAll("people").map(String).filter(Boolean);
  const note = String(formData.get("note") ?? "").trim();
  const due = String(formData.get("due") ?? "");
  const finish = String(formData.get("finish") ?? "");
  if (!title || !projectId || people.length === 0) return null;
  return { p_title: title, p_project: projectId, p_idea: ideaId || null, p_people: people, p_note: note, p_due: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null, p_finish: finish === "all" || finish === "any" ? finish : null };
}

export async function createTask(formData: FormData) {
  const args = readTask(formData);
  if (args) await call("create_task", args, "Não foi possível criar a atividade.");
}

export async function editTask(taskId: string, formData: FormData) {
  const args = readTask(formData);
  if (args) await call("edit_task", { p_task: taskId, ...args }, "Não foi possível salvar as mudanças.");
}

export async function setTaskStatus(taskId: string, status: TaskStatus) {
  if (!STATUSES.includes(status)) return;
  await call("set_task_status", { p_task: taskId, p_status: status }, "Não foi possível mudar a situação.");
}

export async function setTaskPart(taskId: string, done: boolean) {
  await call("set_task_part", { p_task: taskId, p_done: done }, "Não foi possível mudar a sua parte.");
}

export async function requestHandoff(taskId: string, formData: FormData) {
  const to = String(formData.get("to") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (!to) return;
  await call("request_task_handoff", { p_task: taskId, p_to: to, p_note: note }, "Não foi possível enviar o pedido.");
}

export async function cancelHandoff(taskId: string, personId: string) {
  await call("cancel_task_handoff", { p_task: taskId, p_person: personId }, "Não foi possível desfazer o pedido.");
}

export async function answerHandoff(taskId: string, accept: boolean, formData?: FormData) {
  const note = String(formData?.get("note") ?? "").trim();
  await call("answer_task_handoff", { p_task: taskId, p_accept: accept, p_note: note }, "Não foi possível responder ao pedido.");
}

export async function reassignTask(taskId: string, fromId: string, formData: FormData) {
  const to = String(formData.get("to") ?? "");
  if (!to) return;
  await call("reassign_task", { p_task: taskId, p_to: to, p_from: fromId }, "Não foi possível redistribuir.");
}

export async function deleteTask(taskId: string) {
  await call("delete_task", { p_task: taskId }, "Não foi possível excluir a atividade.");
}
