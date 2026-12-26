import { firstName, joinNames, needsEveryone, partsLeft } from "@/lib/tasks";
import type { Task, TaskPerson } from "@/lib/types";

// Como a atividade de várias pessoas termina e quem ainda falta. Sozinha ou já feita, não mostra nada.
export function FinishInfo({ task, people, meId }: { task: Task; people: Record<string, TaskPerson>; meId: string }) {
  if (task.status === "done") return null;
  if (!needsEveryone(task)) {
    return task.doing.length > 1 ? <span className="text-[13px] text-tinta-suave">Basta uma pessoa concluir</span> : null;
  }
  const left = partsLeft(task);
  const finished = task.finished.length;
  const names = joinNames([...left].sort((a, b) => Number(b === meId) - Number(a === meId)).map((id) => (id === meId ? "você" : firstName(people[id]))));
  if (finished === 0) return <span className="text-[13px] text-tinta-suave">Termina quando todos concluírem</span>;
  return (
    <span className="flex flex-col gap-1.5 text-[13px]">
      <span className="flex gap-1" aria-hidden="true">
        {Array.from({ length: finished + left.length }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < finished ? "bg-aprovado" : "bg-sutil"}`} />
        ))}
      </span>
      <span>
        <strong className="text-aprovado-tinta">{finished} de {finished + left.length} {finished === 1 ? "concluiu" : "concluíram"}.</strong>{" "}
        <span className="text-tinta-suave">{left.length === 1 ? "Falta" : "Faltam"} {names}.</span>
      </span>
    </span>
  );
}
