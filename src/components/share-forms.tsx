"use client";

import { useState } from "react";
import type { ProjectLink } from "@/lib/types";
import { TOOL_CATALOG } from "@/lib/tool-catalog";
import { IdeaFields } from "@/app/p/[id]/nova/idea-fields";
import { SubmitButton } from "@/components/submit-button";
import { AttachmentForm } from "@/components/attachment-form";

type FolderRef = { id: string; name: string };
const field = "rounded-xl border-[1.5px] border-campo bg-cartao px-3.5 font-normal";

// "Onde colocar": todos os projetos (inclusive os que forem criados depois) ou só alguns.
export function ProjectChooser({ projects, folders, name }: { projects: ProjectLink[]; folders: FolderRef[]; name: string }) {
  const [mode, setMode] = useState<"all" | "some">("all");
  const groups = [
    ...folders.map((f) => ({ key: f.id, label: f.name, list: projects.filter((p) => p.folderId === f.id) })),
    { key: "_soltos", label: folders.length ? "Fora de pastas" : "", list: projects.filter((p) => !folders.some((f) => f.id === p.folderId)) },
  ].filter((g) => g.list.length > 0);

  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="mb-1.5 p-0 font-semibold">Onde colocar</legend>
      <div className="flex flex-wrap gap-2">
        {(["all", "some"] as const).map((m) => (
          <label
            key={m}
            className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] px-3.5 text-[15px] ${mode === m ? "border-tinta bg-fundo font-semibold" : "border-campo"}`}
          >
            <input type="radio" name={`${name}-mode`} value={m} checked={mode === m} onChange={() => setMode(m)} className="accent-current" />
            {m === "all" ? "Todos os projetos" : "Escolher projetos"}
          </label>
        ))}
      </div>
      <input type="hidden" name="all" value={mode === "all" ? "1" : "0"} />
      {mode === "all" ? (
        <p className="m-0 text-[13px] text-tinta-suave">
          Entra nos {projects.length} projetos de hoje e também nos que forem criados depois.
        </p>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl bg-fundo p-3">
          {groups.map((g) => (
            <div key={g.key} className="flex flex-col gap-1.5">
              {g.label && <span className="text-xs font-bold tracking-wide text-tinta-suave uppercase">{g.label}</span>}
              <div className="flex flex-wrap gap-2">
                {g.list.map((p) => (
                  <label key={p.id} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-cartao px-3 text-sm ring-[1.5px] ring-campo has-checked:ring-2 has-checked:ring-tinta">
                    <input type="checkbox" name="projects" value={p.id} className="size-4 accent-current" />
                    {p.name}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <p className="m-0 text-[13px] text-tinta-suave">Marque um ou mais projetos.</p>
        </div>
      )}
    </fieldset>
  );
}

function ToolChoice() {
  const [choice, setChoice] = useState("");
  const [description, setDescription] = useState("");
  const [link, setLink] = useState("");
  const other = choice === "__outra";
  const [category, toolName] = choice && !other ? choice.split("::") : ["", ""];

  function pick(value: string) {
    setChoice(value);
    if (value && value !== "__outra") {
      const [cat, n] = value.split("::");
      const found = TOOL_CATALOG.find((g) => g.category === cat)?.tools.find((x) => x.name === n);
      setDescription(found?.description ?? "");
      setLink(found?.link ?? "");
    } else {
      setDescription("");
      setLink("");
    }
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">
        Ferramenta
        <select required value={choice} onChange={(e) => pick(e.target.value)} className={`h-12 ${field}`}>
          <option value="" disabled>Escolha na lista…</option>
          {TOOL_CATALOG.map((g) => (
            <optgroup key={g.category} label={g.category}>
              {g.tools.map((x) => (
                <option key={x.name} value={`${g.category}::${x.name}`}>{x.name}</option>
              ))}
            </optgroup>
          ))}
          <option value="__outra">Outra (digitar o nome)</option>
        </select>
      </label>
      {other ? (
        <>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Nome da ferramenta
            <input name="name" required maxLength={120} placeholder="Ex.: API do WhatsApp" className={`h-11 ${field}`} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Tipo (opcional)
            <input name="category" maxLength={60} list="share-cats" placeholder="Ex.: Integração" className={`h-11 ${field}`} />
            <datalist id="share-cats">
              {TOOL_CATALOG.map((g) => (
                <option key={g.category} value={g.category} />
              ))}
            </datalist>
          </label>
        </>
      ) : (
        <>
          <input type="hidden" name="name" value={toolName} />
          <input type="hidden" name="category" value={category} />
        </>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">
        Para que serve (opcional)
        <textarea name="description" rows={3} maxLength={4000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="O que ela resolve, onde entra nos projetos." className={`py-3 ${field}`} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">
        Link (opcional)
        <input name="link" maxLength={500} value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className={`h-11 ${field}`} />
      </label>
    </div>
  );
}

const card = "rounded-[18px] bg-cartao p-5 scroll-mt-6";
const summary = "flex cursor-pointer list-none items-center gap-3 text-lg font-bold [&::-webkit-details-marker]:hidden";
const plus = (
  <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-botao text-xl leading-none text-sobre-botao">+</span>
);

export function ShareForms({
  projects,
  folders,
  shareIdea,
  shareTool,
  attachments,
  open,
}: {
  projects: ProjectLink[];
  folders: FolderRef[];
  shareIdea: (formData: FormData) => Promise<void>;
  shareTool: (formData: FormData) => Promise<void>;
  // Ausente enquanto a migration dos anexos não rodou.
  attachments?: { userId: string; used: number };
  open?: "ideia" | "ferramenta" | "anexo";
}) {
  if (projects.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      <details id="nova-ideia" open={open === "ideia"} className={card}>
        <summary className={summary}>
          {plus}
          <span className="flex flex-col">
            Nova ideia
            <span className="text-[13px] font-normal text-tinta-suave">Para todos os projetos ou alguns</span>
          </span>
        </summary>
        <form action={shareIdea} className="mt-4 flex flex-col gap-3.5">
          <IdeaFields />
          <ProjectChooser projects={projects} folders={folders} name="ideia" />
          <p className="m-0 text-[13px] text-tinta-suave">Fica com seu nome e entra em cada projeto aguardando a aprovação de quem organiza.</p>
          <SubmitButton className="min-h-11 self-start rounded-xl bg-botao px-5 font-semibold text-sobre-botao">Registrar ideia</SubmitButton>
        </form>
      </details>
      <details id="nova-ferramenta" open={open === "ferramenta"} className={card}>
        <summary className={summary}>
          {plus}
          <span className="flex flex-col">
            Nova ferramenta
            <span className="text-[13px] font-normal text-tinta-suave">Para todos os projetos ou alguns</span>
          </span>
        </summary>
        <form action={shareTool} className="mt-4 flex flex-col gap-3.5">
          <ToolChoice />
          <ProjectChooser projects={projects} folders={folders} name="ferramenta" />
          <p className="m-0 text-[13px] text-tinta-suave">Aparece na aba Ferramentas de cada projeto escolhido, aguardando a aprovação de quem organiza.</p>
          <SubmitButton className="min-h-11 self-start rounded-xl bg-botao px-5 font-semibold text-sobre-botao">Registrar ferramenta</SubmitButton>
        </form>
      </details>
      {attachments && (
        <details id="novo-anexo" open={open === "anexo"} className={card}>
          <summary className={summary}>
            {plus}
            <span className="flex flex-col">
              Novo anexo
              <span className="text-[13px] font-normal text-tinta-suave">Para todos os projetos ou alguns</span>
            </span>
          </summary>
          <AttachmentForm {...attachments}>
            <ProjectChooser projects={projects} folders={folders} name="anexo" />
          </AttachmentForm>
        </details>
      )}
    </div>
  );
}
