import { dueInfo } from "@/lib/tasks";
import type { Task } from "@/lib/types";

const TONE = {
  late: "bg-erro-fundo text-erro",
  today: "bg-azul-fundo text-azul-tinta",
  normal: "bg-fundo text-tinta-suave",
} as const;

// Previsão de entrega no cartão. Sem data, não mostra nada.
export function DueBadge({ task }: { task: Task }) {
  const due = dueInfo(task);
  if (!due) return null;
  return (
    <span className={`flex items-center gap-1.5 self-start rounded-full px-2.5 py-0.5 text-xs font-bold ${TONE[due.tone]}`}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2.5" /><path d="M4 10h16M8 3v4M16 3v4" /></svg>
      {due.text}
    </span>
  );
}
