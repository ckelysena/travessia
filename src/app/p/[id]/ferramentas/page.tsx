import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { deleteTool, editTool, proposeTool, setToolStatus } from "@/app/actions";
import { getMe, getProjectContext, getTools } from "@/lib/data";
import { organizerOf, plural, shortDate } from "@/lib/format";
import type { Tool } from "@/lib/types";
import { SubmitButton } from "@/components/submit-button";

const CATEGORIES = ["Banco de dados", "Integração", "Automação", "Hospedagem", "Inteligência artificial", "Pagamentos", "Relatórios", "Design", "Comunicação"];
const field = "rounded-xl border-[1.5px] border-campo bg-cartao px-3.5 font-normal";

function ToolFields({ tool, categories }: { tool?: Tool; categories: string[] }) {
  const listId = `cats-${tool?.id ?? "nova"}`;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Ferramenta ou parte técnica
        <input name="name" required maxLength={120} defaultValue={tool?.name} placeholder="Ex.: Supabase, API do WhatsApp, n8n" className={`h-11 ${field}`} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Tipo (opcional)
        <input name="category" maxLength={60} list={listId} defaultValue={tool?.category} placeholder="Ex.: Banco de dados" className={`h-11 ${field}`} />
        <datalist id={listId}>
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">
        Para que serve no projeto (opcional)
        <textarea name="description" rows={3} maxLength={4000} defaultValue={tool?.description} placeholder="O que ela resolve, onde entra no projeto." className={`py-3 ${field}`} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">
        Link (opcional)
        <input name="link" maxLength={500} defaultValue={tool?.link} placeholder="https://" className={`h-11 ${field}`} />
      </label>
    </div>
  );
}

export default async function ToolsPage({ params }: PageProps<"/p/[id]/ferramentas">) {
  const { id } = await params;
  const [ctx, account, tools] = await Promise.all([getProjectContext(id), getMe(), getTools(id)]);
  const canModerate = ctx.me.role === "organizer" || account.isAdmin;
  const organizer = organizerOf(Object.values(ctx.people));
  const people = ctx.people;

  const approved = tools.filter((t) => t.status === "approved");
  const pending = tools.filter((t) => t.status === "pending");
  const categories = Array.from(new Set([...tools.map((t) => t.category).filter(Boolean), ...CATEGORIES]));
  const groups = new Map<string, Tool[]>();
  for (const t of approved) {
    const k = t.category || "Sem tipo";
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const sortedGroups = [...groups.entries()].sort(([a], [b]) => (a === "Sem tipo" ? 1 : b === "Sem tipo" ? -1 : a.localeCompare(b, "pt-BR")));

  const card = (t: Tool) => {
    const author = people[t.authorId];
    const isPending = t.status === "pending";
    return (
      <li
        key={t.id}
        className={`flex flex-col gap-2 rounded-2xl p-4 ${isPending ? "border-[1.5px] border-dashed border-ia-borda bg-ia-fundo" : "bg-cartao"}`}
        style={isPending ? undefined : { boxShadow: `inset 4px 0 0 ${author?.color ?? "#9A99AA"}` }}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <strong className="font-display text-lg leading-tight">{t.name}</strong>
            {t.category && isPending && <span className="ml-2 rounded-full bg-fundo px-2 py-0.5 align-middle text-xs font-semibold text-tinta-suave">{t.category}</span>}
          </div>
          {isPending && <span className="text-[13px] font-semibold text-ia-tinta">Aguardando aprovação</span>}
        </div>
        {t.description && <p className="m-0 text-[15px] whitespace-pre-line">{t.description}</p>}
        {t.link && (
          <a href={t.link} target="_blank" rel="noopener noreferrer" className="self-start text-sm font-semibold break-all text-azul">
            {t.link.replace(/^https?:\/\//, "")} ↗
          </a>
        )}
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-tinta-suave">
          {author && <Avatar initials={author.initials} color={author.color} size={22} />}
          <span>
            {t.origin === "ai" ? "Sugerida pela IA" : (author?.name ?? "Alguém")} · {shortDate(t.createdAt)}
          </span>
        </div>
        {canModerate && (
          <div className="flex flex-wrap items-center gap-2">
            {isPending && (
              <>
                <form action={setToolStatus.bind(null, id, t.id, "approved")}>
                  <button className="min-h-10 rounded-[10px] bg-aprovado px-4 text-sm font-semibold text-white">Aprovar</button>
                </form>
                <form action={setToolStatus.bind(null, id, t.id, "discarded")}>
                  <button className="min-h-10 rounded-[10px] border-[1.5px] border-tinta px-4 text-sm font-semibold">Descartar</button>
                </form>
              </>
            )}
            <details className="w-full text-sm open:basis-full">
              <summary className="cursor-pointer font-semibold text-tinta-suave">Editar ou excluir</summary>
              <form action={editTool.bind(null, id, t.id)} className="mt-2 flex flex-col gap-3 rounded-xl bg-fundo p-3">
                <ToolFields tool={t} categories={categories} />
                <button className="min-h-10 self-start rounded-[10px] bg-botao px-4 font-semibold text-sobre-botao">Salvar alterações</button>
              </form>
              <form action={deleteTool.bind(null, id, t.id)} className="mt-2">
                <button className="min-h-10 rounded-[10px] px-3 font-semibold text-erro hover:bg-erro-fundo">Excluir ferramenta</button>
              </form>
            </details>
          </div>
        )}
      </li>
    );
  };

  return (
    <main className="flex max-w-[860px] flex-col gap-5 px-5 pt-4 pb-10 lg:px-8 lg:pt-7">
      <Link href={`/p/${id}`} className="flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-tinta no-underline">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
        {ctx.project.name}
      </Link>
      <div>
        <h1 className="m-0 text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[44px]">Ferramentas</h1>
        <p className="mt-1.5 text-tinta-suave">
          As partes técnicas que a equipe imagina necessárias para o projeto: sistemas, integrações, automações e serviços.
          {" "}{plural(approved.length, "ferramenta aprovada", "ferramentas aprovadas")}.
        </p>
      </div>

      {pending.length > 0 && (
        <section aria-label="Aguardando aprovação" className="flex flex-col gap-2.5">
          <h2 className="m-0 text-lg font-bold">Aguardando aprovação ({pending.length})</h2>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">{pending.map(card)}</ul>
        </section>
      )}

      {sortedGroups.map(([cat, list]) => (
        <section key={cat} aria-label={cat} className="flex flex-col gap-2.5">
          <h2 className="m-0 text-lg font-bold">{cat}</h2>
          <ul className="m-0 grid list-none gap-2.5 p-0 md:grid-cols-2">{list.map(card)}</ul>
        </section>
      ))}

      {tools.length === 0 && (
        <p className="m-0 rounded-2xl border border-dashed border-linha p-5 text-tinta-suave">
          Nenhuma ferramenta ainda. Registre a primeira abaixo.
        </p>
      )}

      <form action={proposeTool.bind(null, id)} className="flex flex-col gap-3.5 rounded-[18px] bg-cartao p-5">
        <h2 className="m-0 text-xl font-bold">Registrar ferramenta</h2>
        <ToolFields categories={categories} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[13px] text-tinta-suave">
            {canModerate
              ? "Fica registrada com seu nome e aparece em Aguardando aprovação. Aprove para entrar na lista."
              : `Fica registrada com seu nome e entra na lista quando ${organizer?.name ?? "quem organiza"} aprovar.`}
          </span>
          <SubmitButton className="min-h-11 rounded-xl bg-botao px-5 font-semibold text-sobre-botao">Registrar ferramenta</SubmitButton>
        </div>
      </form>
    </main>
  );
}
