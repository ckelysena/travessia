import { organizerOf } from "@/lib/format";
import Link from "next/link";
import { setContributionStatus, setIdeaStatus } from "@/app/actions";
import { getApprovalQueue, getMe, getProjectContext } from "@/lib/data";
import { AI_COLOR, shortDate } from "@/lib/format";

const TABS = [
  { key: "ideias", label: "Ideias novas" },
  { key: "contribuicoes", label: "Contribuições" },
  { key: "ia", label: "Sugestões da IA" },
] as const;

export default async function ApprovalPage({ params, searchParams }: PageProps<"/p/[id]/aprovar">) {
  const { id } = await params;
  const { aba } = await searchParams;
  const [ctx, queue] = await Promise.all([getProjectContext(id), getApprovalQueue(id)]);
  const isOrganizer = ctx.me.role === "organizer" || (await getMe()).isAdmin;
  const organizer = organizerOf(Object.values(ctx.people));
  const name = (uid: string) => ctx.people[uid]?.name ?? "Alguém";

  const lists = {
    ideias: queue.pendingIdeas.filter((i) => i.origin === "human"),
    contribuicoes: queue.pendingContribs.filter((c) => c.origin === "human"),
    ia: [...queue.pendingIdeas.filter((i) => i.origin === "ai"), ...queue.pendingContribs.filter((c) => c.origin === "ai")],
  };
  const tab = (TABS.find((t) => t.key === aba)?.key ??
    (lists.ideias.length ? "ideias" : lists.contribuicoes.length ? "contribuicoes" : "ia")) as keyof typeof lists;

  const approveBtn = "min-h-11 flex-1 rounded-[10px] bg-aprovado px-3 text-sm font-semibold text-white";
  const ghostBtn = "min-h-11 rounded-[10px] border-[1.5px] border-tinta px-3.5 text-sm font-semibold";

  return (
    <main className="flex max-w-[760px] flex-col gap-3 px-5 pt-4 pb-10 lg:px-8 lg:pt-7">
      <Link href={`/p/${id}`} className="flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-tinta no-underline">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
        {ctx.project.name}
      </Link>
      <h1 className="m-0 text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[44px]">
        {isOrganizer ? "Para você decidir" : "Aguardando aprovação"}
      </h1>
      <p className="m-0 text-sm text-tinta-suave">
        {isOrganizer
          ? "Como organizadora, você aprova o que entra nas ideias. Tudo fica registrado com seu nome."
          : `Só ${organizer?.name ?? "a organizadora"} aprova o que entra nas ideias. Aqui você acompanha o que está esperando.`}
      </p>

      <div role="tablist" aria-label="Tipo de item" className="grid grid-cols-3 gap-1 rounded-xl bg-sutil p-1">
        {TABS.map((t) => (
          <Link
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            href={`/p/${id}/aprovar?aba=${t.key}`}
            className={`flex min-h-10 items-center justify-center rounded-[9px] px-2 text-center text-[13px] font-semibold no-underline sm:text-sm ${
              tab === t.key ? "bg-botao text-sobre-botao" : "text-tinta"
            }`}
          >
            {t.label} ({lists[t.key].length})
          </Link>
        ))}
      </div>

      <div className="flex flex-col gap-2.5 pt-1">
        {tab === "ideias" &&
          lists.ideias.map((i) => (
            <div key={i.id} className="flex flex-col gap-2 rounded-[14px] bg-cartao p-3.5">
              <strong className="text-base leading-snug">{i.title}</strong>
              <span className="text-[13px] text-tinta-suave">Registrada por {name(i.authorId)} em {shortDate(i.createdAt)}</span>
              {i.body && <p className="m-0 text-[15px] whitespace-pre-wrap">{i.body}</p>}
              {isOrganizer && (
                <div className="flex gap-1.5">
                  <form action={setIdeaStatus.bind(null, id, i.id, "approved")} className="flex flex-1">
                    <button className={approveBtn}>Aprovar ideia</button>
                  </form>
                  <Link href={`/p/${id}/i/${i.id}`} className={`${ghostBtn} grid place-items-center text-tinta no-underline`}>Editar e completar</Link>
                </div>
              )}
            </div>
          ))}

        {tab === "contribuicoes" &&
          lists.contribuicoes.map((c) => (
            <div key={c.id} className="flex flex-col gap-2 rounded-[14px] border-2 border-dashed border-campo bg-cartao p-3.5">
              <Link href={`/p/${id}/i/${c.ideaId}`} className="text-xs font-semibold text-tinta-suave">Para a ideia “{c.ideaTitle}”</Link>
              <span className="flex items-center gap-2 text-[13px] text-tinta-suave">
                <span className="size-2.5 rounded-full" style={{ background: ctx.people[c.authorId]?.color }} aria-hidden="true" />
                {name(c.authorId)} em {shortDate(c.createdAt)}
              </span>
              <p className="m-0 text-[15px] whitespace-pre-wrap">{c.body}</p>
              {isOrganizer && (
                <div className="flex gap-1.5">
                  <form action={setContributionStatus.bind(null, id, c.id, "approved")} className="flex flex-1">
                    <button className={approveBtn}>Aprovar e adicionar</button>
                  </form>
                  <form action={setContributionStatus.bind(null, id, c.id, "discarded")}>
                    <button className={ghostBtn}>Descartar</button>
                  </form>
                </div>
              )}
            </div>
          ))}

        {tab === "ia" &&
          lists.ia.map((item) => {
            const isIdea = "title" in item;
            return (
              <div key={item.id} className="flex flex-col gap-2 rounded-[14px] border-2 border-dashed border-ia-borda bg-ia-fundo p-3.5">
                <span className="text-xs font-semibold" style={{ color: "var(--color-ia-tinta)" }}>
                  {isIdea ? "Ideia nova proposta pela IA" : `Para a ideia “${item.ideaTitle}”`} · pedida por {name(item.authorId)}
                </span>
                <p className="m-0 text-[15px] leading-normal whitespace-pre-wrap">{isIdea ? `${item.title}\n${item.body}` : item.body}</p>
                {isOrganizer && (
                  <div className="flex gap-1.5">
                    <form action={(isIdea ? setIdeaStatus.bind(null, id, item.id, "approved") : setContributionStatus.bind(null, id, item.id, "approved"))} className="flex flex-1">
                      <button className={approveBtn}>Aprovar e adicionar</button>
                    </form>
                    <form action={isIdea ? setIdeaStatus.bind(null, id, item.id, "discarded") : setContributionStatus.bind(null, id, item.id, "discarded")}>
                      <button aria-label="Descartar sugestão" className="grid size-11 place-items-center rounded-[10px] border-[1.5px] border-ia-linha">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-ia-tinta)" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })}

        {lists[tab].length === 0 && (
          <p className="rounded-[14px] border border-dashed border-linha p-5 text-tinta-suave">
            {tab === "ia" ? (
              <>Nenhuma sugestão da IA esperando. <span style={{ color: AI_COLOR }}>A IA é opcional.</span></>
            ) : (
              "Nada esperando aqui. Tudo em dia!"
            )}
          </p>
        )}
      </div>
    </main>
  );
}
