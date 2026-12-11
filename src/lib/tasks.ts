import type { TaskEvent, TaskPerson, TaskStatus, TasksBoard } from "@/lib/types";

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

export function canMove(board: TasksBoard, t: { ownerId: string; projectId: string }) {
  return t.ownerId === board.me.id || board.moderated.includes(t.projectId);
}

// Uma linha do histórico em português simples.
export function eventText(e: TaskEvent, people: Record<string, TaskPerson>, meId: string) {
  const who = (id?: string | null) => (id === meId ? "você" : firstName(id ? people[id] : undefined));
  const actor = e.actorId === meId ? "Você" : firstName(e.actorId ? people[e.actorId] : undefined);
  const title = `“${e.after.title ?? "atividade"}”`;
  const status = (s?: string | null) => (s ? STATUS_NAME[s as TaskStatus] ?? s : "");
  switch (e.action) {
    case "task_created":
      return `${actor} criou ${title}.`;
    case "task_status":
      return `${actor} moveu ${title} de ${status(e.after.from_status)} para ${status(e.after.to_status)}.`;
    case "task_handoff_requested":
      return `${actor} pediu para passar ${title} para ${who(e.after.to)}.`;
    case "task_handoff_accepted":
      return `${actor} aceitou ${title}, passada por ${who(e.after.from)}.`;
    case "task_handoff_refused":
      return `${actor} recusou ${title}. Continua com ${who(e.after.from)}.${e.after.note ? ` “${e.after.note}”` : ""}`;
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
