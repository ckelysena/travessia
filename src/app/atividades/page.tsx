import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { cancelHandoff, setTaskPart, setTaskStatus } from "./actions";
import { DueBadge } from "./due-badge";
import { FinishInfo } from "./finish-info";
import { PassButton, TaskActions } from "./client";
import { formOptions, IncomingRequests, shortProject, TasksHeader, TasksHistory } from "./parts";
import { getTasksBoard } from "@/lib/data";
import { canMove, firstName, isEveryone, joinNames, needsEveryone, NEXT_STATUS, pickProject, STATUS_NAME } from "@/lib/tasks";
import { plural, shortDate } from "@/lib/format";
import type { Task, TaskPerson } from "@/lib/types";

const CHIP = {
  todo: "bg-fundo text-tinta-suave",
  doing: "bg-azul-fundo text-azul-tinta",
  done: "bg-aprovado-fundo text-aprovado-tinta",
} as const;

// Ainda falta alguma coisa para esta pessoa? Quem já concluiu a sua parte não tem mais nada em aberto.
const isOpenFor = (t: Task, id: string) => t.doing.includes(id) && t.status !== "done" && !t.finished.includes(id);

export default async function TasksByPerson({ searchParams }: PageProps<"/atividades">) {
  const sp = await searchParams;
  const board = await getTasksBoard();
  const project = pickProject(board, sp.projeto);
  const teamTab = sp.ver === "equipe";
  const me = board.me.id;
  const projectName = new Map(board.projects.map((p) => [p.id, p.name]));
  const options = formOptions(board);
  const everyone = options.people.filter((p) => board.available.includes(p.id));
  const tasks = board.tasks.filter((t) => !project || t.projectId === project);

  // Uma coluna por pessoa que tem atividade (ou pedido chegando); você primeiro.
  const ids = new Set<string>([me]);
  for (const t of tasks) {
    for (const id of t.doing) ids.add(id);
    for (const i of t.invites) ids.add(i.to);
  }
  const lanes = [...ids]
    .map((id) => board.people[id])
    .filter((p): p is TaskPerson => !!p)
    .sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : a.name.localeCompare(b.name, "pt-BR")));

  const mine = tasks.filter((t) => isOpenFor(t, me)).length;
  const where = (t: Task) => `${shortProject(projectName.get(t.projectId) ?? "")}${t.ideaTitle ? ` · ${t.ideaTitle}` : ""}`;
  const meta = (t: Task) => `Criada por ${t.authorId === me ? "você" : firstName(board.people[t.authorId])} em ${shortDate(t.createdAt)}`;

  const card = (t: Task, lane: TaskPerson) => {
    const arriving = t.invites.find((i) => i.to === lane.id); // pedido chegando para esta pessoa
    const ghost = !!arriving;
    const mineLane = lane.id === me;
    const canModerate = board.moderated.includes(t.projectId);
    const name = (id: string) => (id === me ? "você" : firstName(board.people[id]));
    const others = t.doing.filter((id) => id !== lane.id);
    const together = isEveryone(t.doing, board.available) ? "Todos fazem juntos" : others.length ? `Junto com ${joinNames(others.map(name))}` : "";
    const waiting = t.invites.filter((i) => !i.replaces || i.replaces === lane.id);
    const passing = t.invites.some((i) => i.replaces === lane.id);
    const eachOne = needsEveryone(t);
    const partDone = t.status !== "done" && t.finished.includes(lane.id);
    const next = NEXT_STATUS[t.status];
    return (
      <article
        key={`${lane.id}-${t.id}`}
        className={`flex flex-col gap-2 rounded-[14px] p-3.5 ${ghost ? "border-2 border-dashed border-azul bg-passagem-fundo" : "bg-cartao"} ${!ghost && t.status === "done" ? "opacity-75" : ""}`}
        style={ghost ? undefined : { boxShadow: `inset 4px 0 0 ${lane.color}` }}
      >
        <span className="flex items-center justify-between gap-2">
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${CHIP[partDone ? "done" : t.status]}`}>{partDone ? "Parte concluída" : STATUS_NAME[t.status]}</span>
          <span className="text-right text-xs text-tinta-suave">{where(t)}</span>
        </span>
        <strong className="text-[15px] leading-snug [overflow-wrap:anywhere]">{t.title}</strong>
        <DueBadge task={t} />
        {arriving ? (
          <>
            {arriving.note && <span className="text-[13px] text-tinta-suave">“{arriving.note}”</span>}
            <span className="text-[13px] font-semibold text-azul-tinta">{arriving.replaces ? `Chegando de ${name(arriving.replaces)}` : `Pedido de ${name(arriving.by ?? "")} para fazer junto`}, aguardando aceite</span>
          </>
        ) : (
          <>
            <span className="text-[13px] text-tinta-suave">{meta(t)}</span>
            {together && <span className="text-[13px] font-semibold">{together}</span>}
            <FinishInfo task={t} people={board.people} meId={me} />
          </>
        )}
        {!ghost && waiting.map((i) => (
          <span key={i.to} className="flex items-center justify-between gap-2 text-[13px] font-semibold text-azul-tinta">
            {i.replaces ? "Passando para" : "Pedido para"} {name(i.to)}, aguardando aceite
            {(i.by === me || i.replaces === me || t.authorId === me || canModerate) && (
              <form action={cancelHandoff.bind(null, t.id, i.to)}>
                <button className="min-h-9 rounded-[10px] border-[1.5px] border-campo px-2.5 text-[13px] font-semibold text-tinta">Desfazer</button>
              </form>
            )}
          </span>
        ))}
        {!ghost && !passing && canMove(options, t) && (
          <span className="flex gap-1.5">
            {partDone ? null : mineLane ? (
              <PassButton
                task={t}
                projectName={projectName.get(t.projectId) ?? "o projeto"}
                people={everyone}
                fromId={lane.id}
                className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[10px] border-[1.5px] border-tinta text-sm font-semibold"
              />
            ) : canModerate ? (
              <PassButton
                task={t}
                direct
                projectName={projectName.get(t.projectId) ?? "o projeto"}
                people={everyone}
                fromId={lane.id}
                className="flex min-h-10 flex-1 items-center justify-center rounded-[10px] border-[1.5px] border-campo text-sm font-semibold"
              />
            ) : null}
            {/* Quando todos concluem, cada pessoa só mexe na própria parte. */}
            {eachOne && t.status === "doing" ? (
              mineLane && (
                <form action={setTaskPart.bind(null, t.id, !partDone)} className="flex flex-1">
                  <button className="min-h-10 flex-1 rounded-[10px] bg-sutil px-2 text-sm font-semibold">{partDone ? "Reabrir minha parte" : "Terminei minha parte"}</button>
                </form>
              )
            ) : (
              <form action={setTaskStatus.bind(null, t.id, next.to)} className="flex flex-1">
                <button className="min-h-10 flex-1 rounded-[10px] bg-sutil text-sm font-semibold">{next.label}</button>
              </form>
            )}
          </span>
        )}
        {!ghost && <TaskActions task={t} options={options} />}
      </article>
    );
  };

  const q = (ver?: string) => {
    const p = new URLSearchParams();
    if (project) p.set("projeto", project);
    if (ver) p.set("ver", ver);
    const s = p.toString();
    return `/atividades${s ? `?${s}` : ""}`;
  };

  return (
    <main className="flex flex-col gap-6 px-5 pt-6 pb-14 lg:px-9 lg:pt-7">
      <TasksHeader
        board={board}
        view="pessoas"
        project={project}
        lead="Quem está fazendo o quê, em todos os projetos. Cada pessoa tem sua coluna, na sua cor; uma atividade de várias pessoas aparece na coluna de cada uma. Para passar uma atividade, a outra pessoa precisa aceitar."
      />
      <IncomingRequests board={board} project={project} />

      <div role="tablist" aria-label="Mostrar" className="grid grid-cols-2 gap-1 rounded-xl bg-sutil p-1 lg:hidden">
        <Link href={q()} role="tab" aria-selected={!teamTab} className={`grid min-h-10 place-items-center rounded-[9px] text-sm font-semibold no-underline ${!teamTab ? "bg-botao text-sobre-botao" : "text-tinta"}`}>
          Com você ({mine})
        </Link>
        <Link href={q("equipe")} role="tab" aria-selected={teamTab} className={`grid min-h-10 place-items-center rounded-[9px] text-sm font-semibold no-underline ${teamTab ? "bg-botao text-sobre-botao" : "text-tinta"}`}>
          Equipe toda ({tasks.length})
        </Link>
      </div>

      {board.projects.length === 0 ? (
        <p className="m-0 rounded-[18px] bg-cartao p-5 text-tinta-suave">Crie um projeto primeiro. As atividades sempre pertencem a um projeto.</p>
      ) : (
        <div className="grid items-start gap-4 [grid-template-columns:repeat(auto-fit,minmax(250px,1fr))]">
          {lanes.map((lane) => {
            const own = tasks.filter((t) => t.doing.includes(lane.id));
            const coming = tasks.filter((t) => t.invites.some((i) => i.to === lane.id));
            const open = own.filter((t) => isOpenFor(t, lane.id)).length;
            const hideOnPhone = !teamTab && lane.id !== me;
            return (
              <section
                key={lane.id}
                aria-label={lane.name}
                className={`${hideOnPhone ? "hidden lg:flex" : "flex"} flex-col gap-2.5 rounded-[18px] bg-sutil p-3.5`}
                style={{ borderTop: `5px solid ${lane.color}` }}
              >
                <div className="flex items-center gap-2.5 px-0.5 pt-0.5 pb-1.5">
                  <Avatar initials={lane.initials} color={lane.color} size={34} />
                  <span className="flex min-w-0 flex-col leading-tight">
                    <strong className="truncate text-[15px]">{lane.id === me ? `Você (${firstName(lane)})` : lane.name}</strong>
                    <span className="text-[13px] text-tinta-suave">{plural(open, "em aberto", "em aberto")}</span>
                  </span>
                </div>
                {coming.map((t) => card(t, lane))}
                {own.map((t) => card(t, lane))}
                {own.length === 0 && coming.length === 0 && (
                  <p className="m-0 rounded-xl border-[1.5px] border-dashed border-campo px-3 py-5 text-center text-sm text-tinta-suave">Nenhuma atividade ainda.</p>
                )}
              </section>
            );
          })}
        </div>
      )}

      <TasksHistory board={board} project={project} title="Histórico das atividades" />
    </main>
  );
}
