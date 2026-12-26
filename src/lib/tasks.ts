import type { Task, TaskEvent, TaskPerson, TaskStatus, TasksBoard } from "@/lib/types";
import { dayDate, today } from "@/lib/format";

export const TASK_STATUS: { key: TaskStatus; label: string }[] = [
  { key: "todo", label: "A fazer" },
  { key: "doing", label: "Fazendo" },
  { key: "done", label: "Feita" },
];
export const STATUS_NAME: Record<TaskStatus, string> = { todo: "A fazer", doing: "Fazendo", done: "Feita" };
export const NEXT_STATUS: Record<TaskStatus, { to: TaskStatus; label: string }> = {
  todo: { to: "doing", label: "Comecei" },
  doing: { to: "done", label: "Terminei" },
  done: { to: "doing", label: "Reabrir" },
};

export const firstName = (p?: TaskPerson) => p?.name.split(/\s+/)[0] ?? "Alguém";

// Filtro por projeto vindo da URL (?projeto=...).
export function pickProject(board: TasksBoard, projeto: string | string[] | undefined) {
  const id = typeof projeto === "string" ? projeto : "";
  return board.projects.some((p) => p.id === id) ? id : "";
}

type Viewer = { meId: string; moderated: string[] };

// As mesmas regras do banco (migration 20261222230000), para mostrar só o que a pessoa pode fazer.
export const canMove = (v: Viewer, t: Task) => t.doing.includes(v.meId) || v.moderated.includes(t.projectId);
export const canEdit = (v: Viewer, t: Task) => canMove(v, t) || t.authorId === v.meId;
export const canRemovePeople = (v: Viewer, t: Task) => t.authorId === v.meId || v.moderated.includes(t.projectId);

// Excluir apaga para todo mundo: numa atividade de várias pessoas, só quem criou ou quem organiza.
export const canDelete = (v: Viewer, t: Task) => canRemovePeople(v, t) || (t.doing.length === 1 && t.doing[0] === v.meId);

// Previsão de entrega: atrasada e hoje chamam atenção; atividade feita mostra só a data.
export function dueInfo(t: Pick<Task, "dueOn" | "status">): { text: string; tone: "late" | "today" | "normal" } | null {
  if (!t.dueOn) return null;
  const date = dayDate(t.dueOn);
  const now = today();
  if (t.status !== "done" && t.dueOn < now) return { text: `Atrasada: era para ${date}`, tone: "late" };
  if (t.status !== "done" && t.dueOn === now) return { text: "Entrega hoje", tone: "today" };
  return { text: `Entrega: ${date}`, tone: "normal" };
}

export function joinNames(names: string[]) {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

// Em "todas concluem", quem foi chamada para fazer junto e ainda não respondeu também conta.
const team = (t: Task) => [...t.doing, ...t.invites.filter((i) => !i.replaces).map((i) => i.to)];
export const needsEveryone = (t: Task) => t.finish === "all" && team(t).length > 1;
export const partsLeft = (t: Task) => team(t).filter((id) => !t.finished.includes(id));

export const isEveryone = (ids: string[], available: string[]) =>
  available.length > 1 && available.every((id) => ids.includes(id));

// Uma linha do histórico em português simples.
export function eventText(e: TaskEvent, people: Record<string, TaskPerson>, meId: string) {
  const who = (id?: string | null) => (id === meId ? "você" : firstName(id ? people[id] : undefined));
  const actor = e.actorId === meId ? "Você" : firstName(e.actorId ? people[e.actorId] : undefined);
  const list = joinNames((e.people ?? []).map(who));
  const joins = e.after.joins === "true"; // entrou junto, sem ninguém sair
  const title = `“${e.after.title ?? "atividade"}”`;
  const status = (s?: string | null) => (s ? STATUS_NAME[s as TaskStatus] ?? s : "");
  switch (e.action) {
    case "task_created":
      return (e.people ?? []).some((id) => id !== e.actorId) ? `${actor} criou ${title} para ${list}.` : `${actor} criou ${title}.`;
    case "task_renamed":
      return `${actor} mudou o texto de “${e.after.from_title}” para ${title}.`;
    case "task_project":
      return `${actor} mudou ${title} do projeto ${e.after.from_project} para ${e.after.to_project}.`;
    case "task_idea":
      return e.after.to_idea ? `${actor} ligou ${title} à ideia “${e.after.to_idea}”.` : `${actor} desligou ${title} da ideia.`;
    case "task_due":
      if (!e.after.to_due) return `${actor} tirou a previsão de entrega de ${title}.`;
      return e.after.from_due
        ? `${actor} mudou a previsão de entrega de ${title} de ${dayDate(e.after.from_due)} para ${dayDate(e.after.to_due)}.`
        : `${actor} colocou a previsão de entrega de ${title} para ${dayDate(e.after.to_due)}.`;
    case "task_people_added":
      return `${actor} colocou ${list} em ${title}.`;
    case "task_people_removed":
      return `${actor} tirou ${list} de ${title}.`;
    case "task_invited":
      return `${actor} chamou ${list} para ${title}.`;
    case "task_status":
      return `${actor} moveu ${title} de ${status(e.after.from_status)} para ${status(e.after.to_status)}.`;
    case "task_finish_rule":
      return e.after.finish === "all" ? `${actor} mudou ${title}: agora termina quando todos concluírem.` : `${actor} mudou ${title}: agora basta uma pessoa concluir.`;
    case "task_part_done":
      return `${actor} concluiu a sua parte em ${title}.`;
    case "task_part_undone":
      return `${actor} reabriu a sua parte em ${title}.`;
    case "task_finished":
      if (e.after.part === "true") return `${actor} concluiu a sua parte, e ${title} ficou Feita: todos concluíram.`;
      return `${title} ficou Feita depois de uma mudança de ${who(e.actorId)}: ${e.after.finish === "all" ? "não faltava mais ninguém" : "agora basta uma pessoa concluir"}.`;
    case "task_handoff_requested":
      return `${actor} pediu para passar ${title} para ${who(e.after.to)}.`;
    case "task_handoff_accepted":
      if (joins) return `${actor} aceitou participar de ${title}.`;
      return `${actor} aceitou ${title}, passada por ${who(e.after.from)}.`;
    case "task_handoff_refused":
      return `${actor} recusou ${title}.${joins ? "" : ` Continua com ${who(e.after.from)}.`}${e.after.note ? ` “${e.after.note}”` : ""}`;
    case "task_handoff_canceled":
      return `${actor} desfez o pedido de passar ${title}.`;
    case "task_reassigned":
      return `${actor} passou ${title} para ${who(e.after.to)}.`;
    case "task_deleted":
      return `${actor} excluiu ${title}.`;
    default:
      return `${actor} mudou ${title}.`;
  }
}
