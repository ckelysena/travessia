import { organizerOf } from "@/lib/format";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { AiRail } from "@/components/ai-rail";
import { contribute, deleteContribution, deleteIdea, editIdea, moveIdea, setContributionStatus, setIdeaStatus } from "@/app/actions";
import { getIdeaDetail, getMe, getMoveTargets, getProjectContext } from "@/lib/data";
import { ACTION_LABEL, AI_COLOR, longDate, plural, shortDate, STATUS_LABEL } from "@/lib/format";
import { SubmitButton } from "@/components/submit-button";

export default async function IdeaPage({ params }: PageProps<"/p/[id]/i/[ideaId]">) {
  const { id, ideaId } = await params;
  const [ctx, idea, account] = await Promise.all([getProjectContext(id), getIdeaDetail(id, ideaId), getMe()]);
  const people = ctx.people;
  const isOrganizer = ctx.me.role === "organizer" || account.isAdmin;
  const moveTargets = isOrganizer ? await getMoveTargets(id) : [];
  const organizer = organizerOf(Object.values(people));
  const author = people[idea.authorId];
  const humanPending = idea.pending.filter((c) => c.origin === "human");
  const aiPending = idea.pending.filter((c) => c.origin === "ai");
  const name = (uid: string | null) => (uid && people[uid]?.name) || "Alguém";
  const color = (uid: string | null, ai = false) => (ai ? AI_COLOR : (uid && people[uid]?.color) || "#9A99AA");

  const authorsInText = new Set(idea.paragraphs.map((p) => p.authorId));

  return (
    <div className="flex min-h-dvh flex-col xl:flex-row">
      <main className="flex min-w-0 flex-1 flex-col gap-6 px-5 pt-4 pb-10 lg:px-8 lg:pt-7">
        <div className="flex items-center justify-between gap-3">
          <Link href={`/p/${id}`} className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-tinta no-underline lg:hidden">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
            {ctx.project.name}
          </Link>
          <span className="ml-auto hidden text-sm text-tinta-suave lg:inline">
            {plural(Object.keys(people).length, "pessoa da equipe tem", "pessoas da equipe têm")} acesso
          </span>
        </div>

        <header className="flex max-w-[720px] flex-col gap-3">
          <span
            className={`self-start rounded-full px-2.5 py-1 text-[13px] font-semibold ${
              idea.status === "approved" ? "bg-aprovado-fundo text-aprovado-tinta" : idea.status === "pending" ? "bg-ia-fundo text-ia-tinta" : "bg-sutil text-tinta-suave"
            }`}
          >
            {STATUS_LABEL[idea.status]}
          </span>
          <h1 className="m-0 text-[30px] leading-[1.08] font-extrabold tracking-[-0.025em] lg:text-[44px] lg:leading-[1.05]">{idea.title}</h1>
          <p className="m-0 text-tinta-suave">
            Criada por <strong className="text-tinta">{idea.origin === "ai" ? `IA, a pedido de ${name(idea.authorId)}` : author?.name ?? "Alguém"}</strong> em{" "}
            {longDate(idea.createdAt)}.{" "}
            {idea.contributors > 0 && `Recebeu contribuições de ${plural(idea.contributors, "pessoa", "pessoas")}.`}
          </p>
          <span className="flex items-center gap-2.5 lg:hidden" aria-hidden="true">
            <span className="flex">
              {[...authorsInText].map((uid, i) => (
                <span key={uid} className={`inline-flex rounded-full ${i ? "-ml-1.5" : ""}`} style={{ boxShadow: "0 0 0 2px #EDEDF2" }}>
                  <Avatar initials={people[uid]?.initials ?? "?"} color={color(uid)} size={30} />
                </span>
              ))}
            </span>
          </span>
          {isOrganizer && (
            <div className="flex flex-wrap gap-2.5">
              {idea.status !== "approved" && (
                <form action={setIdeaStatus.bind(null, id, ideaId, "approved")}>
                  <button className="min-h-11 rounded-xl bg-aprovado px-[18px] text-[15px] font-semibold text-white">Aprovar ideia</button>
                </form>
              )}
              <details className="group open:w-full open:basis-full">
                <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center rounded-xl border-[1.5px] border-tinta px-[18px] text-[15px] font-semibold">
                  Editar e completar
                </summary>
                <form action={editIdea.bind(null, id, ideaId)} className="mt-3 flex w-full flex-col gap-2 rounded-2xl bg-cartao p-4">
                  <label className="flex flex-col gap-1 text-sm font-semibold">
                    Título
                    <input name="title" defaultValue={idea.title} required className="h-11 rounded-xl border-[1.5px] border-campo px-3 font-normal" />
                  </label>
                  <label className="flex flex-col gap-1 text-sm font-semibold">
                    Texto de abertura
                    <textarea name="body" defaultValue={idea.body} rows={4} className="rounded-xl border-[1.5px] border-campo p-3 font-normal" />
                  </label>
                  <button className="min-h-11 self-start rounded-xl bg-botao px-5 font-semibold text-sobre-botao">Salvar</button>
                </form>
              </details>
              {idea.status !== "discarded" && (
                <form action={setIdeaStatus.bind(null, id, ideaId, "discarded")}>
                  <button className="min-h-11 rounded-xl px-4 text-[15px] text-tinta-suave hover:bg-sutil">Descartar</button>
                </form>
              )}
              <details className="open:w-full open:basis-full">
                <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center rounded-xl px-4 text-[15px] text-tinta-suave hover:bg-sutil">
                  Mover ou excluir
                </summary>
                <div className="mt-3 flex w-full flex-col gap-4 rounded-2xl bg-cartao p-4">
                  {moveTargets.length > 0 ? (
                    <form action={moveIdea.bind(null, id, ideaId)} className="flex flex-wrap items-end gap-2">
                      <label className="flex flex-col gap-1 text-sm font-semibold">
                        Mover para o projeto
                        <select name="target" className="h-11 rounded-xl border-[1.5px] border-campo bg-cartao px-2 font-normal">
                          {moveTargets.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      </label>
                      <button className="min-h-11 rounded-xl border-[1.5px] border-tinta px-4 font-semibold">Mover ideia</button>
                      <span className="w-full text-xs text-tinta-suave">A ideia leva junto as contribuições e o histórico. A mudança fica registrada nos dois projetos.</span>
                    </form>
                  ) : (
                    <p className="m-0 text-sm text-tinta-suave">Para mover esta ideia, você precisa organizar outro projeto.</p>
                  )}
                  <form action={deleteIdea.bind(null, id, ideaId)} className="flex flex-col gap-2 rounded-xl bg-erro-fundo p-3">
                    <p className="m-0 text-sm text-erro">
                      Excluir apaga a ideia e as contribuições dela. Fica registrado no projeto quem excluiu e quando.
                    </p>
                    <button className="min-h-10 self-start rounded-[10px] bg-erro-forte px-4 text-sm font-semibold text-white">Excluir ideia</button>
                  </form>
                </div>
              </details>
            </div>
          )}
        </header>

        <article aria-label="Texto da ideia" className="flex max-w-[720px] flex-col gap-1 rounded-[18px] bg-cartao px-4 py-2 lg:px-[22px]">
          {idea.paragraphs.map((p) => (
            <div key={p.key} className="flex flex-col gap-1.5 py-3">
              <div className="flex items-baseline gap-2 border-l-4 pl-3" style={{ borderColor: color(p.authorId, p.ai) }}>
                <strong className="text-[13px] leading-tight">{p.ai ? "Sugestão da IA" : name(p.authorId)}</strong>
                <span className="text-xs leading-tight text-tinta-suave">
                  {shortDate(p.when)}
                  {p.edited ? ", editado" : ""}
                </span>
                {isOrganizer && p.contributionId && (
                  <form action={deleteContribution.bind(null, id, p.contributionId)} className="ml-auto">
                    <button className="rounded-md px-2 py-0.5 text-xs text-tinta-suave hover:bg-erro-fundo hover:text-erro" aria-label={`Excluir trecho de ${name(p.authorId)}`}>
                      Excluir trecho
                    </button>
                  </form>
                )}
              </div>
              <p className="m-0 max-w-[62ch] pl-4 text-base leading-relaxed whitespace-pre-wrap">{p.text}</p>
            </div>
          ))}
          {idea.paragraphs.length === 0 && (
            <p className="py-4 text-tinta-suave">Esta ideia ainda não tem texto. Contribua com o primeiro trecho abaixo.</p>
          )}
        </article>

        {humanPending.length > 0 && (
          <section aria-label="Contribuições aguardando aprovação" className="flex max-w-[720px] flex-col gap-2.5">
            <h2 className="m-0 text-xl font-bold">Aguardando aprovação</h2>
            {humanPending.map((c) => (
              <div key={c.id} className="flex flex-col gap-2 rounded-[14px] border-2 border-dashed border-campo bg-cartao p-4">
                <span className="flex items-center gap-2 text-[13px] text-tinta-suave">
                  <span className="size-2.5 rounded-full" style={{ background: color(c.authorId) }} aria-hidden="true" />
                  <strong className="text-tinta">{name(c.authorId)}</strong> em {shortDate(c.createdAt)}
                </span>
                <p className="m-0 whitespace-pre-wrap">{c.body}</p>
                {isOrganizer ? (
                  <div className="flex flex-wrap gap-2">
                    <form action={setContributionStatus.bind(null, id, c.id, "approved")}>
                      <button className="min-h-10 rounded-[10px] bg-aprovado px-3.5 text-sm font-semibold text-white">Aprovar e adicionar</button>
                    </form>
                    <form action={setContributionStatus.bind(null, id, c.id, "discarded")}>
                      <button className="min-h-10 rounded-[10px] border-[1.5px] border-tinta px-3.5 text-sm font-semibold">Descartar</button>
                    </form>
                  </div>
                ) : (
                  <span className="text-[13px] font-semibold text-tinta-suave">Aguardando aprovação de {organizer?.name ?? "quem organiza"}</span>
                )}
              </div>
            ))}
          </section>
        )}

        <section aria-label="Contribuir" className="max-w-[720px]">
          <form action={contribute.bind(null, id, ideaId)} className="flex flex-col gap-2.5">
            <label htmlFor="contrib" className="font-semibold">Contribuir com esta ideia</label>
            <textarea
              id="contrib"
              name="body"
              required
              rows={3}
              maxLength={5000}
              placeholder="Complete, questione ou proponha um caminho diferente."
              className="w-full resize-y rounded-[14px] border-[1.5px] border-campo bg-cartao px-4 py-3.5 text-[15px]"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[13px] text-tinta-suave">
                {isOrganizer
                  ? "Fica registrada com seu nome e a data, e vai para a fila de aprovação. Aprove lá para entrar no texto."
                  : `Fica registrada com seu nome e a data, e entra no texto quando ${organizer?.name ?? "a organizadora"} aprovar.`}
              </span>
              <SubmitButton pendingLabel="Enviando…" className="min-h-11 rounded-xl bg-botao px-5 text-[15px] font-semibold text-sobre-botao">Enviar contribuição</SubmitButton>
            </div>
          </form>
        </section>

        <section aria-label="Histórico" className="max-w-[720px]">
          <h2 className="m-0 mb-3 text-xl font-bold">Histórico da ideia</h2>
          <ol className="m-0 flex list-none flex-col p-0">
            {idea.history.map((h) => (
              <li key={h.id} className="grid grid-cols-[14px_minmax(0,1fr)_auto] items-start gap-3.5 border-b border-linha py-2">
                <span className="mt-1.5 size-2.5 rounded-full" style={{ background: color(h.actorId) }} aria-hidden="true" />
                <span>
                  <strong>{name(h.actorId)}</strong> {(ACTION_LABEL[h.action] ?? [h.action, h.action])[h.onContribution ? 1 : 0]}
                </span>
                <span className="text-[13px] text-tinta-suave">{shortDate(h.createdAt)}</span>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <AiRail
        projectId={id}
        suggestions={aiPending}
        isOrganizer={isOrganizer}
        organizer={organizer}
        className="border-t border-ia-linha xl:w-[330px] xl:shrink-0 xl:border-t-0 xl:border-l"
      />
    </div>
  );
}
