"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import { createTask, reassignTask, requestHandoff, setTaskStatus } from "./actions";
import { STATUS_NAME, TASK_STATUS } from "@/lib/tasks";
import type { Task, TaskPerson, TaskStatus } from "@/lib/types";
import { SubmitButton } from "@/components/submit-button";

const field = "rounded-xl border-[1.5px] border-campo bg-cartao px-3.5 font-normal text-tinta";

// ---------------------------------------------------------------------------
// Nova atividade
// ---------------------------------------------------------------------------
export function NewTaskForm({
  meId,
  people,
  projects,
  ideas,
  moderated,
  defaultProject,
}: {
  meId: string;
  people: TaskPerson[];
  projects: { id: string; name: string }[];
  ideas: { id: string; projectId: string; title: string }[];
  moderated: string[];
  defaultProject: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [project, setProject] = useState(defaultProject || projects[0]?.id || "");
  const [forId, setForId] = useState(meId);
  const projectIdeas = ideas.filter((i) => i.projectId === project);
  const isRequest = forId !== meId && !moderated.includes(project);

  return (
    <details ref={ref} className="group">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center gap-2 rounded-xl bg-botao px-[18px] text-[15px] font-semibold text-sobre-botao [&::-webkit-details-marker]:hidden">
        + Nova atividade
      </summary>
      <form
        action={async (fd) => {
          await createTask(fd);
          if (ref.current) ref.current.open = false;
        }}
        className="fixed inset-x-3 top-24 z-40 flex max-h-[calc(100dvh-120px)] flex-col gap-3 overflow-y-auto rounded-[18px] bg-cartao p-5 shadow-[0_12px_28px_rgba(20,19,30,0.25)] sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-3 sm:w-[440px]"
      >
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          O que precisa ser feito
          <input name="title" required maxLength={200} placeholder="Ex.: Escrever os textos do tour" className={`h-11 ${field}`} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Projeto
          <select name="projectId" value={project} onChange={(e) => setProject(e.target.value)} className={`h-11 ${field}`}>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Ideia (opcional)
          <select name="ideaId" defaultValue="" key={project} className={`h-11 ${field}`}>
            <option value="">Nenhuma</option>
            {projectIdeas.map((i) => (
              <option key={i.id} value={i.id}>{i.title}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Quem vai fazer
          <select name="forId" value={forId} onChange={(e) => setForId(e.target.value)} className={`h-11 ${field}`}>
            {people.map((p) => (
              <option key={p.id} value={p.id}>{p.id === meId ? `${p.name} (você)` : p.name}</option>
            ))}
          </select>
        </label>
        {isRequest && (
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Recado para quem recebe
            <textarea name="note" rows={2} maxLength={1000} placeholder="Por que essa pessoa? O que já foi feito?" className={`py-2.5 ${field}`} />
          </label>
        )}
        <p className="m-0 text-[13px] text-tinta-suave">
          {forId === meId
            ? "A atividade fica com você. Tudo fica no histórico."
            : isRequest
              ? "Vai como pedido: a atividade fica com você até a pessoa aceitar."
              : "Como você organiza este projeto, a atividade vai direto para a pessoa."}
        </p>
        <div className="flex flex-wrap gap-2.5">
          <SubmitButton pendingLabel="Criando…" className="min-h-11 rounded-xl bg-botao px-5 font-semibold text-sobre-botao">Criar atividade</SubmitButton>
          <button type="button" onClick={() => ref.current && (ref.current.open = false)} className="min-h-11 rounded-xl border-[1.5px] border-tinta px-5 font-semibold">
            Cancelar
          </button>
        </div>
      </form>
    </details>
  );
}

// ---------------------------------------------------------------------------
// Passar (pedido) ou redistribuir (quem organiza)
// ---------------------------------------------------------------------------
export function PassButton({
  task,
  projectName,
  people,
  direct = false,
  className,
}: {
  task: Pick<Task, "id" | "title" | "ownerId">;
  projectName: string;
  people: TaskPerson[];
  direct?: boolean;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [to, setTo] = useState("");
  const [pending, start] = useTransition();
  const options = people.filter((p) => p.id !== task.ownerId);

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className={className}>
        {direct ? (
          "Redistribuir"
        ) : (
          <>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h14M13 6l6 6-6 6" /></svg>
            Passar
          </>
        )}
      </button>
      <dialog
        ref={dialog}
        className="m-auto w-[min(560px,calc(100vw-24px))] rounded-[18px] bg-cartao p-0 text-tinta backdrop:bg-[rgba(20,19,30,0.45)]"
        onClose={() => setTo("")}
      >
        <form
          action={(fd) =>
            start(async () => {
              await (direct ? reassignTask(task.id, fd) : requestHandoff(task.id, fd));
              dialog.current?.close();
            })
          }
          className="flex flex-col gap-4 p-6"
        >
          <div className="flex flex-col gap-1">
            <h2 className="m-0 text-2xl font-bold">{direct ? "Redistribuir" : "Passar"} “{task.title}”</h2>
            <p className="m-0 text-sm text-tinta-suave">
              {direct
                ? `Como você organiza ${projectName}, a atividade vai direto para a pessoa. Fica registrado no histórico.`
                : `Pode ser qualquer pessoa do app. Se ela ainda não participa de ${projectName}, entra como colaboradora ao aceitar. Até lá, a atividade continua com você.`}
            </p>
          </div>
          <fieldset className="m-0 flex max-h-[42vh] flex-col gap-1.5 overflow-y-auto border-0 p-0 sm:flex-row sm:flex-wrap">
            <legend className="mb-1.5 font-semibold">Para quem?</legend>
            {options.map((p) => (
              <label
                key={p.id}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full py-1.5 pr-3.5 pl-1.5 font-semibold ${
                  to === p.id ? "border-2 border-azul bg-azul-fundo" : "border-[1.5px] border-campo"
                }`}
              >
                <input type="radio" name="to" value={p.id} required checked={to === p.id} onChange={() => setTo(p.id)} className="sr-only" />
                <Avatar initials={p.initials} color={p.color} size={28} />
                {p.name}
              </label>
            ))}
          </fieldset>
          {!direct && (
            <label className="flex flex-col gap-1.5 font-semibold">
              Recado para quem recebe
              <textarea name="note" rows={2} maxLength={1000} placeholder="Por que você está passando? O que já foi feito?" className={`py-3 ${field} bg-fundo`} />
            </label>
          )}
          <div className="flex flex-wrap gap-2.5">
            <button disabled={!to || pending} className="min-h-11 rounded-xl bg-botao px-5 font-semibold text-sobre-botao disabled:opacity-40">
              {pending ? "Enviando…" : direct ? "Redistribuir" : "Enviar pedido"}
            </button>
            <button type="button" onClick={() => dialog.current?.close()} className="min-h-11 rounded-xl border-[1.5px] border-tinta px-5 font-semibold">
              Cancelar
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

// ---------------------------------------------------------------------------
// Quadro Kanban
// ---------------------------------------------------------------------------
export function KanbanBoard({
  tasks,
  people,
  meId,
  moderated,
  projectShort,
}: {
  tasks: Task[];
  people: Record<string, TaskPerson>;
  meId: string;
  moderated: string[];
  projectShort: Record<string, string>;
}) {
  const [moved, setMoved] = useState<Record<string, TaskStatus>>({});
  const [who, setWho] = useState("");
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<TaskStatus | null>(null);
  const [tab, setTab] = useState<TaskStatus>("doing");
  const [flash, setFlash] = useState("");
  const [, start] = useTransition();

  const list = useMemo(() => tasks.map((t) => ({ ...t, status: moved[t.id] ?? t.status })), [tasks, moved]);
  const owners = [...new Set(tasks.map((t) => t.ownerId))].map((id) => people[id]).filter(Boolean);
  const shown = list.filter((t) => !who || t.ownerId === who);
  const can = (t: Task) => t.ownerId === meId || moderated.includes(t.projectId);

  const move = (t: Task, to: TaskStatus) => {
    setDrag(null);
    setOver(null);
    if (t.status === to || !can(t)) return;
    setMoved((m) => ({ ...m, [t.id]: to }));
    setFlash(`“${t.title}” agora está em ${STATUS_NAME[to]}.`);
    start(async () => {
      try {
        await setTaskStatus(t.id, to);
      } catch {
        setMoved((m) => ({ ...m, [t.id]: t.status }));
        setFlash(`Não deu para mover “${t.title}”. Tente de novo.`);
      }
    });
  };

  const chip = (on: boolean) =>
    `flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ${on ? "border-2 border-tinta bg-cartao" : "border-[1.5px] border-campo"}`;

  const card = (t: Task & { status: TaskStatus }) => {
    const owner = people[t.ownerId];
    const ok = can(t);
    const pendingTo = t.handoffTo ? people[t.handoffTo] : undefined;
    return (
      <article
        key={t.id}
        draggable={ok}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", t.id);
          setDrag(t.id);
        }}
        onDragEnd={() => {
          setDrag(null);
          setOver(null);
        }}
        className={`flex flex-col gap-2 rounded-[14px] bg-cartao p-3.5 ${ok ? "cursor-grab" : ""} ${drag === t.id ? "opacity-45" : t.status === "done" ? "opacity-80" : ""}`}
        style={{ boxShadow: `inset 4px 0 0 ${owner?.color ?? "#9A99AA"}` }}
      >
        <span className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2 text-[13px] font-semibold">
            {owner && <Avatar initials={owner.initials} color={owner.color} size={26} />}
            <span className="truncate">{t.ownerId === meId ? "Você" : owner?.name ?? "Alguém"}</span>
          </span>
          {ok ? (
            <svg width="18" height="18" viewBox="0 0 24 24" className="hidden shrink-0 fill-tinta-suave lg:block" role="img" aria-label="Pode arrastar"><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="shrink-0 stroke-tinta-suave" strokeWidth="2" strokeLinecap="round" role="img" aria-label="Só a pessoa ou quem organiza move"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          )}
        </span>
        <strong className="text-[15px] leading-snug">{t.title}</strong>
        <span className="text-xs text-tinta-suave">
          {projectShort[t.projectId]}
          {t.ideaTitle ? ` · ${t.ideaTitle}` : ""}
        </span>
        {pendingTo && (
          <span className="self-start rounded-full border-[1.5px] border-dashed border-azul px-2.5 py-0.5 text-xs font-bold text-azul-tinta">
            Passando para {pendingTo.id === meId ? "você" : pendingTo.name.split(" ")[0]}, aguardando aceite
          </span>
        )}
        {ok ? (
          <span className="flex gap-1.5">
            {TASK_STATUS.filter((s) => s.key !== t.status).map((s) => {
              const back = TASK_STATUS.findIndex((x) => x.key === s.key) < TASK_STATUS.findIndex((x) => x.key === t.status);
              return (
                <button key={s.key} onClick={() => move(t, s.key)} className="min-h-10 flex-1 rounded-[9px] border-[1.5px] border-campo text-[13px] font-semibold">
                  {back ? `← ${s.label}` : `${s.label} →`}
                </button>
              );
            })}
          </span>
        ) : (
          <span className="text-xs text-tinta-suave lg:hidden">Só {owner?.name.split(" ")[0] ?? "a pessoa"} ou quem organiza move este cartão.</span>
        )}
      </article>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Filtrar por pessoa" className="-mx-5 flex gap-1.5 overflow-x-auto px-5 whitespace-nowrap sm:mx-0 sm:flex-wrap sm:px-0 [&>button]:shrink-0">
        <button onClick={() => setWho("")} aria-pressed={!who} className={chip(!who)}>Todas as pessoas</button>
        {owners.map((p) => (
          <button key={p.id} onClick={() => setWho(p.id)} aria-pressed={who === p.id} className={chip(who === p.id)}>
            <span className="size-2.5 rounded-full" style={{ background: p.color }} />
            {p.id === meId ? "Você" : p.name.split(" ")[0]}
          </button>
        ))}
      </div>

      {flash && <p role="status" className="m-0 rounded-xl bg-aprovado-fundo px-4 py-3 font-semibold text-aprovado-tinta">{flash}</p>}

      {/* Celular: uma coluna de cada vez */}
      <div role="tablist" aria-label="Coluna do quadro" className="grid grid-cols-3 gap-1 rounded-xl bg-sutil p-1 lg:hidden">
        {TASK_STATUS.map((s) => (
          <button
            key={s.key}
            role="tab"
            aria-selected={tab === s.key}
            onClick={() => setTab(s.key)}
            className={`min-h-[42px] rounded-[9px] text-sm font-semibold ${tab === s.key ? "bg-botao text-sobre-botao" : ""}`}
          >
            {s.label} {shown.filter((t) => t.status === s.key).length}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {TASK_STATUS.map((s) => {
          const col = shown.filter((t) => t.status === s.key);
          const isOver = over === s.key && drag;
          return (
            <section
              key={s.key}
              aria-label={s.label}
              onDragOver={(e) => {
                e.preventDefault();
                if (over !== s.key) setOver(s.key);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const t = list.find((x) => x.id === (drag ?? e.dataTransfer.getData("text/plain")));
                if (t) move(t, s.key);
              }}
              className={`${tab === s.key ? "flex" : "hidden"} min-h-[200px] flex-col gap-2.5 rounded-[18px] border-2 p-3.5 lg:flex lg:min-h-[560px] ${
                isOver ? "border-dashed border-azul bg-azul-fundo" : "border-transparent bg-sutil"
              }`}
            >
              <div className="hidden items-center justify-between px-1 pb-1.5 lg:flex">
                <span className="flex items-center gap-2">
                  <span className={`size-3 rounded-full ${s.key === "done" ? "bg-aprovado" : s.key === "doing" ? "bg-azul" : "bg-descartado"}`} />
                  <strong className="font-display text-[19px]">{s.label}</strong>
                </span>
                <span className="grid h-[26px] min-w-[26px] place-items-center rounded-full bg-cartao px-2 text-[13px] font-bold">{col.length}</span>
              </div>
              {col.map(card)}
              {col.length === 0 && (
                <p className="m-0 rounded-xl border-[1.5px] border-dashed border-campo px-3 py-5 text-center text-sm text-tinta-suave">
                  <span className="hidden lg:inline">Solte um cartão aqui</span>
                  <span className="lg:hidden">Nada nesta coluna.</span>
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
