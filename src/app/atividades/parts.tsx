import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { answerHandoff } from "./actions";
import { NewTaskForm, type TaskFormOptions } from "./client";
import { dueInfo, eventText, firstName, joinNames } from "@/lib/tasks";
import { dayOf, dayTitle, hourOf, plural, shortDate } from "@/lib/format";
import type { TasksBoard } from "@/lib/types";

export function shortProject(name: string) {
  return name;
}

const PeopleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="8" cy="8" r="3" /><path d="M3 19c.6-3 2.6-5 5-5s4.4 2 5 5" /><path d="M16 6h5M16 11h5M16 16h5" /></svg>
);
const BoardIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="3" y="4" width="5" height="16" rx="1.5" /><rect x="10" y="4" width="5" height="10" rx="1.5" /><rect x="17" y="4" width="4" height="13" rx="1.5" /></svg>
);

const ChevronIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-tinta-suave transition-transform group-open:rotate-180 motion-reduce:transition-none"><path d="m6 9 6 6 6-6" /></svg>
);

// O que os formulários de criar e editar precisam: você primeiro, depois a equipe em ordem alfabética.
export function formOptions(board: TasksBoard): TaskFormOptions {
  const people = Object.values(board.people)
    .sort((a, b) => (a.id === board.me.id ? -1 : b.id === board.me.id ? 1 : a.name.localeCompare(b.name, "pt-BR")));
  return { meId: board.me.id, people, available: board.available, projects: board.projects, ideas: board.ideas, moderated: board.moderated };
}

// Título, nova atividade, troca de visão e filtro por projeto.
export function TasksHeader({ board, view, project, lead }: { board: TasksBoard; view: "pessoas" | "quadro"; project: string; lead: string }) {
  const q = project ? `?projeto=${project}` : "";
  const link = (on: boolean) =>
    `flex min-h-9 items-center gap-1.5 rounded-[9px] px-3.5 no-underline ${on ? "bg-botao text-sobre-botao" : "text-tinta"}`;
  const chip = (on: boolean) =>
    `flex min-h-9 items-center rounded-full px-3 text-sm font-semibold no-underline text-tinta ${on ? "border-2 border-tinta bg-cartao" : "border-[1.5px] border-campo"}`;
  const base = view === "quadro" ? "/atividades/quadro" : "/atividades";

  return (
    <>
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <header className="flex max-w-[680px] flex-col gap-2">
          <h1 className="m-0 text-[32px] leading-[1.05] font-extrabold tracking-[-0.025em] lg:text-[44px]">Atividades</h1>
          <p className="m-0 hidden text-tinta-suave sm:block">{lead}</p>
        </header>
        {board.projects.length > 0 && (
          <NewTaskForm
            options={formOptions(board)}
            defaultProject={project}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <nav aria-label="Visão" className="flex gap-1 rounded-xl bg-sutil p-1 text-sm font-semibold">
          <Link href={`/atividades${q}`} aria-current={view === "pessoas" ? "page" : undefined} className={link(view === "pessoas")}>
            <PeopleIcon />Por pessoa
          </Link>
          <Link href={`/atividades/quadro${q}`} aria-current={view === "quadro" ? "page" : undefined} className={link(view === "quadro")}>
            <BoardIcon />Quadro
          </Link>
        </nav>
        {board.projects.length > 1 && (
          <nav aria-label="Filtrar por projeto" className="-mx-5 flex gap-1.5 overflow-x-auto px-5 whitespace-nowrap sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            <Link href={base} aria-current={!project ? "true" : undefined} className={`${chip(!project)} shrink-0`}>Todos os projetos</Link>
            {board.projects.map((p) => (
              <Link key={p.id} href={`${base}?projeto=${p.id}`} aria-current={project === p.id ? "true" : undefined} className={`${chip(project === p.id)} shrink-0`}>
                {p.name}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </>
  );
}

// Pedidos de passagem que esperam a minha resposta.
export function IncomingRequests({ board, project }: { board: TasksBoard; project: string }) {
  const projectName = new Map(board.projects.map((p) => [p.id, p.name]));
  const incoming = board.tasks
    .filter((t) => !project || t.projectId === project)
    .flatMap((t) => t.invites.filter((i) => i.to === board.me.id).map((invite) => ({ t, invite })));
  if (incoming.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {incoming.map(({ t, invite }) => {
        const from = board.people[invite.replaces ?? invite.by ?? ""];
        const others = joinNames(t.doing.map((id) => (id === board.me.id ? "você" : firstName(board.people[id]))));
        return (
          <section key={t.id} aria-label="Pedido de passagem para você" className="flex flex-wrap items-center gap-4 rounded-[18px] border-2 border-dashed border-azul bg-passagem-fundo px-5 py-4">
            {from && <Avatar initials={from.initials} color={from.color} size={40} />}
            <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-1">
              <strong className="text-base">{from?.name ?? "Alguém"} {invite.replaces ? `quer passar “${t.title}” para você` : `chamou você para “${t.title}”`}</strong>
              <span className="text-sm text-tinta-suave">
                {projectName.get(t.projectId)}
                {t.ideaTitle ? ` · ${t.ideaTitle}` : ""}
                {invite.note ? ` · “${invite.note}”` : ""}
                {t.dueOn ? ` · ${dueInfo(t)?.text}` : ""}
                { ` · pedido em ${shortDate(invite.at)}`}
              </span>
              <span className="hidden text-[13px] text-tinta-suave sm:block">{invite.replaces ? `Se aceitar, ela vai para a sua coluna. Se recusar, continua com ${others}.` : `Se aceitar, vocês fazem juntos: ${others} e você.`}</span>
            </div>
            <div className="flex flex-wrap items-start gap-2">
              <form action={answerHandoff.bind(null, t.id, true)}>
                <button className="min-h-11 rounded-xl bg-aprovado px-[18px] font-semibold text-white">Aceitar</button>
              </form>
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-xl border-[1.5px] border-tinta px-[18px] font-semibold [&::-webkit-details-marker]:hidden">
                  Recusar
                </summary>
                <form action={answerHandoff.bind(null, t.id, false)} className="mt-2 flex w-[min(320px,80vw)] flex-col gap-2">
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    Por que não dá agora? (vai para {firstName(from)})
                    <textarea name="note" rows={2} maxLength={1000} className="rounded-xl border-[1.5px] border-campo bg-cartao px-3 py-2 font-normal" />
                  </label>
                  <button className="min-h-11 self-start rounded-xl bg-botao px-4 font-semibold text-sobre-botao">Confirmar recusa</button>
                </form>
              </details>
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function TasksHistory({ board, project, title }: { board: TasksBoard; project: string; title: string }) {
  const events = board.history.filter((e) => !project || e.projectId === project);
  // Os registros já vêm do mais novo para o mais antigo; cada dia vira um bloco fechado, que abre no clique.
  const days = [...new Set(events.map((e) => dayOf(e.createdAt)))].map((day) => ({ day, items: events.filter((e) => dayOf(e.createdAt) === day) })).slice(0, 15);
  return (
    <section aria-label={title} className="flex max-w-[760px] flex-col gap-2.5">
      <h2 className="m-0 text-[22px] font-bold">{title}</h2>
      <p className="m-0 text-sm text-tinta-suave">Toda criação, edição, mudança de situação e passagem fica aqui, com quem fez e quando. Clique em um dia para ver as alterações.</p>
      {events.length === 0 ? (
        <p className="m-0 rounded-[18px] bg-cartao p-5 text-tinta-suave">Nada por aqui ainda.</p>
      ) : (
        <div className="flex flex-col gap-2.5 pt-1.5">
          {days.map(({ day, items }) => (
            <details key={day} className="group rounded-[18px] bg-cartao px-5">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-[18px] py-3 [&::-webkit-details-marker]:hidden">
                <h3 className="m-0 min-w-0 flex-1 text-[15px] font-bold">{dayTitle(day)}</h3>
                <span className="text-[13px] whitespace-nowrap text-tinta-suave">{plural(items.length, "alteração", "alterações")}</span>
                <ChevronIcon />
              </summary>
              <ol className="m-0 flex list-none flex-col border-t border-linha p-0 pb-1.5">
                {items.map((e) => (
                  <li key={e.id} className="flex items-start gap-3 border-b border-linha py-3 last:border-b-0">
                    <span className="mt-[7px] size-2.5 shrink-0 rounded-full" style={{ background: (e.actorId && board.people[e.actorId]?.color) || "#9A99AA" }} />
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{eventText(e, board.people, board.me.id)}</span>
                    <time dateTime={e.createdAt} className="text-[13px] leading-6 whitespace-nowrap text-tinta-suave">{hourOf(e.createdAt)}</time>
                  </li>
                ))}
              </ol>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
