import Link from "next/link";
import { approveAttachment, removeAttachment } from "@/app/actions";
import { Avatar } from "@/components/avatar";
import { SubmitButton } from "@/components/submit-button";
import { fileExt, fileSize } from "@/lib/attachments";
import { getAttachments, getMe, getProjectContext } from "@/lib/data";
import { plural, shortDate } from "@/lib/format";
import type { Attachment } from "@/lib/types";

export default async function AttachmentsPage({ params }: PageProps<"/p/[id]/anexos">) {
  const { id } = await params;
  const [ctx, account, found] = await Promise.all([getProjectContext(id), getMe(), getAttachments(id)]);
  const files = found ?? [];
  const canModerate = ctx.me.role === "organizer" || account.isAdmin;
  const pending = files.filter((f) => f.status === "pending");
  const approved = files.filter((f) => f.status === "approved");

  const card = (f: Attachment) => {
    const author = ctx.people[f.authorId];
    const isPending = f.status === "pending";
    const canRemove = canModerate || (isPending && f.authorId === account.id);
    return (
      <li
        key={f.linkId}
        className={`flex flex-col gap-2.5 rounded-2xl p-4 ${isPending ? "border-[1.5px] border-dashed border-ia-borda bg-ia-fundo" : "bg-cartao"}`}
        style={isPending ? undefined : { boxShadow: `inset 4px 0 0 ${author?.color ?? "#9A99AA"}` }}
      >
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-fundo text-[11px] font-bold uppercase">
            {fileExt(f.name).slice(0, 4) || "arq"}
          </span>
          <div className="min-w-0 flex-1">
            <a href={`/anexo/${f.id}`} target="_blank" rel="noopener noreferrer" className="font-semibold wrap-anywhere text-tinta">
              {f.name}
            </a>
            <span className="block text-[13px] text-tinta-suave">
              {fileSize(f.size)}
              {f.shared && ` · ${f.shared.all ? "Em todos os projetos" : `Em ${plural(f.shared.projects, "projeto", "projetos")}`}`}
            </span>
          </div>
        </div>
        {isPending && <span className="text-[13px] font-semibold text-ia-tinta">Aguardando aprovação</span>}
        {f.description && <p className="m-0 text-[15px] whitespace-pre-line">{f.description}</p>}
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-tinta-suave">
          {author && <Avatar initials={author.initials} color={author.color} size={22} />}
          <span>{author?.name ?? "Alguém"} · {shortDate(f.createdAt)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canModerate && isPending && (
            <form action={approveAttachment.bind(null, id, f.linkId)}>
              <SubmitButton pendingLabel="Aprovando…" className="min-h-11 rounded-[10px] bg-aprovado px-4 text-sm font-semibold text-white">Aprovar</SubmitButton>
            </form>
          )}
          <a href={`/anexo/${f.id}?baixar=1`} className="flex min-h-11 items-center rounded-[10px] border-[1.5px] border-tinta px-4 text-sm font-semibold text-tinta no-underline">
            Baixar
          </a>
          {canRemove && (
            <details className="text-sm open:basis-full">
              <summary className="flex min-h-11 cursor-pointer list-none items-center px-2 font-semibold text-tinta-suave [&::-webkit-details-marker]:hidden">Excluir…</summary>
              <form action={removeAttachment.bind(null, id, f.linkId)} className="flex flex-col items-start gap-2 rounded-xl bg-fundo p-3">
                <p className="m-0">
                  {f.shared && f.shared.projects > 1
                    ? "Sai só deste projeto. Nos outros, continua."
                    : "O arquivo é apagado de vez e não dá para recuperar."}
                </p>
                <SubmitButton pendingLabel="Excluindo…" className="min-h-11 rounded-[10px] px-3 font-semibold text-erro hover:bg-erro-fundo">Excluir anexo</SubmitButton>
              </form>
            </details>
          )}
        </div>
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
        <h1 className="m-0 text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[44px]">Anexos</h1>
        <p className="mt-1.5 text-tinta-suave">Documentos, imagens e planilhas que a equipe juntou para este projeto.</p>
      </div>

      {pending.length > 0 && (
        <section aria-label="Aguardando aprovação" className="flex flex-col gap-2.5">
          <h2 className="m-0 text-lg font-bold">Aguardando aprovação ({pending.length})</h2>
          <ul className="m-0 grid list-none gap-2.5 p-0 md:grid-cols-2">{pending.map(card)}</ul>
        </section>
      )}
      {approved.length > 0 && (
        <section aria-label="Aprovados" className="flex flex-col gap-2.5">
          <h2 className="m-0 text-lg font-bold">Aprovados ({approved.length})</h2>
          <ul className="m-0 grid list-none gap-2.5 p-0 md:grid-cols-2">{approved.map(card)}</ul>
        </section>
      )}
      {files.length === 0 && (
        <p className="m-0 rounded-2xl border border-dashed border-linha p-5 text-tinta-suave">Nenhum anexo neste projeto ainda.</p>
      )}

      <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-cartao p-4 text-[15px]">
        <span className="min-w-0 flex-1">
          Para enviar um arquivo, use <strong>Novo anexo</strong> na tela inicial e escolha este projeto, alguns ou todos.
        </span>
        <Link href="/?abrir=anexo#novo-anexo" className="flex min-h-11 items-center rounded-xl bg-botao px-5 font-semibold text-sobre-botao no-underline">
          Novo anexo
        </Link>
      </p>
    </main>
  );
}
