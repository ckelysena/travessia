"use client";

import { type FormEvent, useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Avatar } from "@/components/avatar";
import { DueBadge } from "./due-badge";
import { FinishInfo } from "./finish-info";
import { createTask, deleteTask, editTask, reassignTask, requestHandoff, setTaskPart, setTaskStatus } from "./actions";
import { canDelete, canEdit, canMove, canRemovePeople, isEveryone, joinNames, needsEveryone, partsLeft, STATUS_NAME, TASK_STATUS } from "@/lib/tasks";
import type { Task, TaskFinish, TaskPerson, TaskStatus } from "@/lib/types";

const field = "rounded-xl border-[1.5px] border-campo bg-cartao px-3.5 font-normal text-tinta";

export type TaskFormOptions = {
  meId: string;
  people: TaskPerson[];
  available: string[];
  projects: { id: string; name: string }[];
  ideas: { id: string; projectId: string; title: string }[];
  moderated: string[];
};

// ---------------------------------------------------------------------------
// Campos da atividade: os mesmos para criar e para editar
// ---------------------------------------------------------------------------
function TaskFields({ options, task, defaultProject, submit, busy, error, onCancel }: {
  options: TaskFormOptions;
  task?: Task;
  defaultProject: string;
  submit: { label: string; pending: string };
  busy: boolean;
  error: string;
  onCancel: () => void;
}) {
  const { meId, projects, ideas, moderated, available } = options;
  // Quem já está de saída (esperando um aceite) começa desmarcada, para salvar sem desfazer a passagem.
  const start = useMemo(() => {
    if (!task) return [meId];
    const leaving = task.invites.map((i) => i.replaces);
    return [...task.doing.filter((id) => !leaving.includes(id)), ...task.invites.map((i) => i.to)];
  }, [task, meId]);
  const [project, setProject] = useState(task?.projectId ?? (defaultProject || projects[0]?.id || ""));
  const [chosen, setChosen] = useState<string[]>(start);

  const [finish, setFinish] = useState<TaskFinish>(task?.finish ?? "all");

  const people = options.people.filter((p) => available.includes(p.id) || start.includes(p.id));
  const canRemove = !task || canRemovePeople(options, task);
  const locked = (id: string) => {
    if (canRemove || id === meId || !start.includes(id)) return false;
    return task?.invites.find((i) => i.to === id)?.by !== meId;
  };
  const all = people.every((p) => chosen.includes(p.id));
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  const projectIdeas = ideas.filter((i) => i.projectId === project);
  // A ideia ligada pode não estar mais na lista (só as aprovadas aparecem); sem isto, salvar desligaria.
  if (task?.ideaId && project === task.projectId && !projectIdeas.some((i) => i.id === task.ideaId)) {
    projectIdeas.unshift({ id: task.ideaId, projectId: project, title: task.ideaTitle ?? "Ideia ligada hoje" });
  }

  const known = task ? [...task.doing, ...task.invites.map((i) => i.to)] : [];
  const added = chosen.filter((id) => id !== meId && !known.includes(id));
  const isRequest = added.length > 0 && !moderated.includes(project);
  const plural = added.length > 1;
  const hint =
    chosen.length === 0
      ? "Marque pelo menos uma pessoa."
      : isRequest
        ? `Vai como pedido: ${plural ? "cada pessoa marcada precisa" : "a pessoa marcada precisa"} aceitar.${
            chosen.includes(meId) || task ? "" : " Até alguém aceitar, a atividade fica com você."
          }`
        : added.length > 0
          ? `Como você organiza este projeto, a atividade vai direto para ${plural ? "as pessoas marcadas" : "a pessoa marcada"}.`
          : chosen.length > 1
            ? "É uma atividade só, feita em conjunto. Tudo fica no histórico."
            : chosen[0] === meId
              ? "A atividade fica com você. Tudo fica no histórico."
              : "Tudo fica no histórico.";

  return (
    <>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        O que precisa ser feito
        <textarea name="title" required rows={2} maxLength={200} defaultValue={task?.title} placeholder="Ex.: Escrever os textos do tour" className={`py-2.5 ${field}`} />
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
        <select name="ideaId" defaultValue={project === task?.projectId ? task.ideaId ?? "" : ""} key={project} className={`h-11 ${field}`}>
          <option value="">Nenhuma</option>
          {projectIdeas.map((i) => (
            <option key={i.id} value={i.id}>{i.title}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Previsão de entrega (opcional)
        <input type="date" name="due" min="2020-01-01" max="2099-12-31" defaultValue={task?.dueOn ?? ""} className={`h-11 w-full min-w-0 ${field}`} />
      </label>
      <fieldset className="m-0 flex min-w-0 flex-wrap gap-1.5 border-0 p-0">
        <legend className="mb-1.5 p-0 text-sm font-semibold">Quem vai fazer (uma ou mais pessoas)</legend>
        {people.length > 1 && (
          <label className={personChip(all)}>
            <input
              type="checkbox"
              checked={all}
              onChange={() => setChosen(all ? people.filter((p) => locked(p.id) || p.id === meId).map((p) => p.id) : people.map((p) => p.id))}
              className="peer sr-only"
            />
            <span className="grid size-7 place-items-center rounded-full bg-sutil text-sm" aria-hidden="true">{all ? "✓" : "+"}</span>
            Todos
          </label>
        )}
        {people.map((p) => {
          const on = chosen.includes(p.id);
          const stuck = locked(p.id);
          return (
            <label key={p.id} title={stuck ? "Só quem criou ou quem organiza pode tirar" : undefined} className={`${personChip(on)} ${stuck ? "cursor-not-allowed opacity-70" : ""}`}>
              <input type="checkbox" name={stuck ? undefined : "people"} value={p.id} checked={on} disabled={stuck} onChange={() => toggle(p.id)} className="sr-only" />
              {stuck && <input type="hidden" name="people" value={p.id} />}
              <Avatar initials={p.initials} color={p.color} size={28} />
              {p.id === meId ? `${p.name} (você)` : p.name}
              {on && <span aria-hidden="true">✓</span>}
            </label>
          );
        })}
      </fieldset>
      {chosen.length > 1 && (
        <fieldset className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
          <legend className="mb-1.5 p-0 text-sm font-semibold">Quando a atividade termina?</legend>
          {FINISH.map((f) => (
            <label
              key={f.key}
              className={`flex min-h-11 items-start gap-2.5 rounded-xl border-[1.5px] px-3.5 py-2.5 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-azul ${
                finish === f.key ? "border-azul bg-azul-fundo" : "border-campo"
              } ${canRemove ? "cursor-pointer" : "cursor-not-allowed opacity-70"}`}
            >
              <input type="radio" name="finish" value={f.key} checked={finish === f.key} disabled={!canRemove} onChange={() => setFinish(f.key)} className="mt-0.5 size-4 shrink-0 accent-azul" />
              <span className="flex flex-col">
                <strong className="font-semibold">{f.label}</strong>
                <span className="text-[13px] text-tinta-suave">{f.help}</span>
              </span>
            </label>
          ))}
          {!canRemove && <p className="m-0 text-[13px] text-tinta-suave">Só quem criou ou quem organiza muda esta opção.</p>}
          {task && task.status !== "done" && task.finished.length > 0 && finish === "any" && (
            <p role="status" className="m-0 text-[13px] font-semibold">Já tem gente que concluiu a sua parte: ao salvar, a atividade fica Feita.</p>
          )}
        </fieldset>
      )}
      {isRequest && (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Recado para quem recebe
          <textarea name="note" rows={2} maxLength={1000} placeholder="Por que essa pessoa? O que já foi feito?" className={`py-2.5 ${field}`} />
        </label>
      )}
      <p aria-live="polite" className={`m-0 text-[13px] ${chosen.length === 0 ? "font-semibold text-erro" : "text-tinta-suave"}`}>{hint}</p>
      {error && <p role="alert" className="m-0 text-sm font-semibold text-erro">{error}</p>}
      <div className="flex flex-wrap gap-2.5">
        <button disabled={busy || chosen.length === 0} aria-busy={busy} className="min-h-11 rounded-xl bg-botao px-5 font-semibold text-sobre-botao disabled:opacity-60">
          {busy ? submit.pending : submit.label}
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-xl border-[1.5px] border-tinta px-5 font-semibold">
          Cancelar
        </button>
      </div>
    </>
  );
}

const FINISH: { key: TaskFinish; label: string; help: string }[] = [
  { key: "all", label: "Só quando todos concluírem", help: "Cada pessoa marca a sua parte." },
  { key: "any", label: "Basta uma pessoa concluir", help: "Quando a primeira terminar, fica Feita para todas." },
];

// Envia sem o React limpar os campos: se der erro, o que a pessoa escreveu continua lá.
function useSave(save: (fd: FormData) => Promise<void>, failure: string, done: () => void) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    setError("");
    start(async () => {
      try {
        await save(fd);
        done();
      } catch {
        setError(failure);
      }
    });
  };
  return { busy, error, onSubmit };
}

const personChip = (on: boolean) =>
  `flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-[1.5px] py-1.5 pr-3.5 pl-1.5 text-sm font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-azul ${
    on ? "border-azul bg-azul-fundo" : "border-campo"
  }`;

// ---------------------------------------------------------------------------
// Nova atividade
// ---------------------------------------------------------------------------
export function NewTaskForm({ options, defaultProject }: { options: TaskFormOptions; defaultProject: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [round, setRound] = useState(0); // recomeça os campos depois de criar
  const close = () => {
    if (ref.current) ref.current.open = false;
  };
  const { busy, error, onSubmit } = useSave(createTask, "Não deu para criar a atividade. Tente de novo.", () => {
    close();
    setRound((r) => r + 1);
  });

  return (
    <details ref={ref} className="group">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center gap-2 rounded-xl bg-botao px-[18px] text-[15px] font-semibold text-sobre-botao [&::-webkit-details-marker]:hidden">
        + Nova atividade
      </summary>
      <form
        onSubmit={onSubmit}
        className="fixed inset-x-3 top-24 z-40 flex max-h-[calc(100dvh-120px)] flex-col gap-3 overflow-y-auto rounded-[18px] bg-cartao p-5 shadow-[0_12px_28px_rgba(20,19,30,0.25)] sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-3 sm:w-[440px]"
      >
        <TaskFields key={`${round}-${defaultProject}`} options={options} defaultProject={defaultProject} submit={{ label: "Criar atividade", pending: "Criando…" }} busy={busy} error={error} onCancel={close} />
      </form>
    </details>
  );
}

// ---------------------------------------------------------------------------
// Editar e excluir
// ---------------------------------------------------------------------------
const smallAction = "flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] text-[13px] font-semibold hover:bg-sutil";

export function TaskActions({ task, options }: { task: Task; options: TaskFormOptions }) {
  const [open, setOpen] = useState<"edit" | "delete" | null>(null);
  const close = () => setOpen(null);
  const edit = canEdit(options, task);
  const remove = canDelete(options, task);
  if (!edit && !remove) return null;
  return (
    <span className="flex gap-1.5 border-t border-linha pt-1.5">
      <button
        type="button"
        aria-label={`Editar “${task.title}”`}
        onClick={() => setOpen("edit")}
        className={smallAction}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1z" /></svg>
        Editar
      </button>
      {remove && (
        <button type="button" aria-label={`Excluir “${task.title}”`} onClick={() => setOpen("delete")} className={`${smallAction} text-erro`}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></svg>
          Excluir
        </button>
      )}
      {/* Fora do cartão: dentro dele, arrastar o cartão atrapalharia selecionar o texto. */}
      {open === "edit" && createPortal(<EditTaskDialog task={task} options={options} onClose={close} />, document.body)}
      {open === "delete" && createPortal(<DeleteTaskDialog task={task} options={options} onClose={close} />, document.body)}
    </span>
  );
}

function DeleteTaskDialog({ task, options, onClose }: { task: Task; options: TaskFormOptions; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const { busy, error, onSubmit } = useSave(() => deleteTask(task.id), "Não deu para excluir a atividade. Tente de novo.", close);
  const others = task.doing.filter((id) => id !== options.meId).map((id) => options.people.find((p) => p.id === id)?.name.split(" ")[0] ?? "Alguém");
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="excluir-atividade"
      className="m-auto w-[min(460px,calc(100vw-24px))] rounded-[18px] bg-cartao p-0 text-tinta backdrop:bg-[rgba(20,19,30,0.45)]"
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4 p-6">
        <h2 id="excluir-atividade" className="m-0 text-2xl font-bold">Excluir atividade?</h2>
        <p className="m-0 [overflow-wrap:anywhere]">
          “{task.title}” será apagada{others.length > 0 ? ` também para ${isEveryone(task.doing, options.available) ? "toda a equipe" : joinNames(others)}` : ""}. Não dá para recuperar depois; o histórico guarda quem excluiu.
        </p>
        {error && <p role="alert" className="m-0 text-sm font-semibold text-erro">{error}</p>}
        <div className="flex flex-wrap gap-2.5">
          <button type="button" autoFocus onClick={close} className="min-h-11 rounded-xl border-[1.5px] border-tinta px-5 font-semibold">
            Cancelar
          </button>
          <button disabled={busy} aria-busy={busy} className="min-h-11 rounded-xl border-[1.5px] border-erro px-5 font-semibold text-erro disabled:opacity-60">
            {busy ? "Excluindo…" : "Excluir atividade"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function EditTaskDialog({ task, options, onClose }: { task: Task; options: TaskFormOptions; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const { busy, error, onSubmit } = useSave((fd) => editTask(task.id, fd), "Não deu para salvar as mudanças. Tente de novo.", close);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="editar-atividade"
      className="m-auto w-[min(560px,calc(100vw-24px))] rounded-[18px] bg-cartao p-0 text-tinta backdrop:bg-[rgba(20,19,30,0.45)]"
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-3 p-6">
        <h2 id="editar-atividade" className="m-0 text-2xl font-bold">Editar atividade</h2>
        <TaskFields options={options} task={task} defaultProject="" submit={{ label: "Salvar mudanças", pending: "Salvando…" }} busy={busy} error={error} onCancel={close} />
      </form>
    </dialog>
  );
}

// ---------------------------------------------------------------------------
// Passar (pedido) ou redistribuir (quem organiza)
// ---------------------------------------------------------------------------
export function PassButton({
  task,
  projectName,
  people,
  fromId,
  direct = false,
  className,
}: {
  task: Task;
  projectName: string;
  people: TaskPerson[];
  fromId: string; // de quem é a parte que está sendo passada
  direct?: boolean;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [to, setTo] = useState("");
  const [pending, start] = useTransition();
  const options = people.filter((p) => !task.doing.includes(p.id));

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
              await (direct ? reassignTask(task.id, fromId, fd) : requestHandoff(task.id, fd));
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
                : `Pode ser qualquer pessoa do app. Se ela ainda não participa de ${projectName}, entra como colaboradora ao aceitar. Até lá, a atividade continua com você.${task.doing.length > 1 ? " As outras pessoas continuam na atividade." : ""}`}
            </p>
          </div>
          <fieldset className="m-0 flex max-h-[42vh] flex-col gap-1.5 overflow-y-auto border-0 p-0 sm:flex-row sm:flex-wrap">
            <legend className="mb-1.5 font-semibold">Para quem?</legend>
            {options.length === 0 && <p className="m-0 text-sm text-tinta-suave">Todas as pessoas já estão nesta atividade.</p>}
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
  options,
  projectShort,
}: {
  tasks: Task[];
  people: Record<string, TaskPerson>;
  options: TaskFormOptions;
  projectShort: Record<string, string>;
}) {
  const { meId } = options;
  // Mostra a mudança na hora; quando o servidor responde, vale o que ele diz.
  const [list, change] = useOptimistic(tasks, (now, c: Partial<Task> & { id: string }) => now.map((t) => (t.id === c.id ? { ...t, ...c } : t)));
  const [who, setWho] = useState("");
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<TaskStatus | null>(null);
  const [tab, setTab] = useState<TaskStatus>("doing");
  const [flash, setFlash] = useState("");
  const [, start] = useTransition();

  const owners = [...new Set(tasks.flatMap((t) => t.doing))].map((id) => people[id]).filter(Boolean);
  const shown = list.filter((t) => !who || t.doing.includes(who));
  const can = (t: Task) => canMove(options, t);
  const name = (id: string) => (id === meId ? "Você" : people[id]?.name.split(" ")[0] ?? "Alguém");

  const move = (t: Task, to: TaskStatus) => {
    setDrag(null);
    setOver(null);
    if (t.status === to || !can(t)) return;
    if (to === "done" && needsEveryone(t)) {
      if (!t.doing.includes(meId)) setFlash(`“${t.title}” só termina quando todos concluírem. Cada pessoa marca a sua parte.`);
      else if (!t.finished.includes(meId)) setPart(t, true);
      return;
    }
    const finished = to === "doing" && t.doing.includes(meId) ? t.finished.filter((id) => id !== meId) : to === "done" ? t.finished : [];
    setFlash(`“${t.title}” agora está em ${STATUS_NAME[to]}.`);
    start(async () => {
      change({ id: t.id, status: to, finished });
      try {
        await setTaskStatus(t.id, to);
      } catch {
        setFlash(`Não deu para mover “${t.title}”. Tente de novo.`);
      }
    });
  };

  const setPart = (t: Task, done: boolean) => {
    const finished = done ? [...t.finished, meId] : t.finished.filter((id) => id !== meId);
    const left = partsLeft({ ...t, finished });
    setFlash(
      !done
        ? `Você reabriu a sua parte em “${t.title}”.`
        : left.length === 0
          ? `Todos concluíram: “${t.title}” agora está em ${STATUS_NAME.done}.`
          : `Sua parte em “${t.title}” está concluída. ${left.length === 1 ? "Falta" : "Faltam"} ${joinNames(left.map(name))}.`,
    );
    start(async () => {
      change({ id: t.id, finished, status: left.length === 0 ? "done" : "doing" });
      try {
        await setTaskPart(t.id, done);
      } catch {
        setFlash(`Não deu para mudar a sua parte em “${t.title}”. Tente de novo.`);
      }
    });
  };

  const chip = (on: boolean) =>
    `flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ${on ? "border-2 border-tinta bg-cartao" : "border-[1.5px] border-campo"}`;

  const card = (t: Task) => {
    const ids = [...t.doing].sort((a, b) => Number(b === meId) - Number(a === meId)); // você primeiro
    const doing = ids.map((id) => people[id]).filter(Boolean);
    const names = isEveryone(t.doing, options.available) ? "Todos" : doing.length === 1 && doing[0].id !== meId ? doing[0].name : joinNames(ids.map(name));
    const ok = can(t);
    const eachOne = t.status !== "done" && needsEveryone(t);
    const partDone = eachOne && t.finished.includes(meId);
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
        style={{ boxShadow: `inset 4px 0 0 ${doing[0]?.color ?? "#9A99AA"}` }}
      >
        <span className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2 text-[13px] font-semibold">
            <span className="flex shrink-0 -space-x-1">
              {doing.slice(0, 4).map((p) => (
                <span key={p.id} className="rounded-full ring-2 ring-cartao"><Avatar initials={p.initials} color={p.color} size={26} /></span>
              ))}
            </span>
            <span className="truncate" title={names}>{names}</span>
          </span>
          {ok ? (
            <svg width="18" height="18" viewBox="0 0 24 24" className="hidden shrink-0 fill-tinta-suave lg:block" role="img" aria-label="Pode arrastar"><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="shrink-0 stroke-tinta-suave" strokeWidth="2" strokeLinecap="round" role="img" aria-label="Só a pessoa ou quem organiza move"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          )}
        </span>
        <strong className="text-[15px] leading-snug [overflow-wrap:anywhere]">{t.title}</strong>
        <span className="text-xs text-tinta-suave">
          {projectShort[t.projectId]}
          {t.ideaTitle ? ` · ${t.ideaTitle}` : ""}
        </span>
        <DueBadge task={t} />
        <FinishInfo task={t} people={people} meId={meId} />
        {t.invites.map((i) => (
          <span key={i.to} className="self-start rounded-full border-[1.5px] border-dashed border-azul px-2.5 py-0.5 text-xs font-bold text-azul-tinta">
            {i.replaces ? "Passando para" : "Pedido para"} {i.to === meId ? "você" : name(i.to)}, aguardando aceite
          </span>
        ))}
        {ok ? (
          <span className="flex gap-1.5">
            {TASK_STATUS.filter((s) => s.key !== t.status).map((s) => {
              if (eachOne && s.key === "done") {
                if (!t.doing.includes(meId)) return null;
                return (
                  <button key={s.key} onClick={() => setPart(t, !partDone)} className="min-h-10 flex-1 rounded-[9px] border-[1.5px] border-campo px-1.5 text-[13px] font-semibold">
                    {partDone ? "Reabrir minha parte" : "Concluir minha parte →"}
                  </button>
                );
              }
              const back = TASK_STATUS.findIndex((x) => x.key === s.key) < TASK_STATUS.findIndex((x) => x.key === t.status);
              return (
                <button key={s.key} onClick={() => move(t, s.key)} className="min-h-10 flex-1 rounded-[9px] border-[1.5px] border-campo text-[13px] font-semibold">
                  {back ? `← ${s.label}` : `${s.label} →`}
                </button>
              );
            })}
          </span>
        ) : (
          <span className="text-xs text-tinta-suave lg:hidden">Só quem está fazendo ou quem organiza move este cartão.</span>
        )}
        <TaskActions task={t} options={options} />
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
