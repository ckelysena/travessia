import { KanbanBoard } from "../client";
import { IncomingRequests, shortProject, TasksHeader, TasksHistory } from "../parts";
import { getTasksBoard } from "@/lib/data";
import { pickProject } from "@/lib/tasks";

export default async function TasksBoardPage({ searchParams }: PageProps<"/atividades/quadro">) {
  const sp = await searchParams;
  const board = await getTasksBoard();
  const project = pickProject(board, sp.projeto);
  const tasks = board.tasks.filter((t) => !project || t.projectId === project);
  const projectShort = Object.fromEntries(board.projects.map((p) => [p.id, shortProject(p.name)]));

  return (
    <main className="flex flex-col gap-6 px-5 pt-6 pb-14 lg:px-9 lg:pt-7">
      <TasksHeader
        board={board}
        view="quadro"
        project={project}
        lead="As atividades de todos os projetos num só quadro. Arraste um cartão para outra coluna para mudar a situação (no celular, toque no destino). Cada mudança fica no histórico, com seu nome."
      />
      <IncomingRequests board={board} project={project} />
      <KanbanBoard tasks={tasks} people={board.people} meId={board.me.id} moderated={board.moderated} projectShort={projectShort} />
      <TasksHistory board={board} project={project} title="Últimas mudanças" />
    </main>
  );
}
