import { organizerOf } from "@/lib/format";
import Link from "next/link";
import { headers } from "next/headers";
import { Avatar } from "@/components/avatar";
import { IdeaCard } from "@/components/idea-card";
import { SparkIcon } from "@/components/logo";
import { MobileTop } from "@/components/mobile-top";
import { createInvite } from "@/app/actions";
import { getAttachments, getFolders, getMe, getProjectContext, getProjectEvents, getTools, MOCK, requireUser } from "@/lib/data";
import { ClipIcon, ToolIcon } from "@/components/logo";
import { ProjectSettings } from "./project-settings";
import { plural, shortDate } from "@/lib/format";

const FILTERS = [
  { key: "todas", label: "Todas" },
  { key: "aguardando", label: "Aguardando" },
  { key: "aprovadas", label: "Aprovadas" },
] as const;

async function getInviteUrl(projectId: string) {
  if (MOCK) return null;
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("project_invites")
    .select("token")
    .eq("project_id", projectId)
    .eq("revoked", false)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1);
  if (!data?.[0]) return null;
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  return `${origin.replace(/\/$/, "")}/convite/${data[0].token}`;
}

export default async function ProjectPage({ params, searchParams }: PageProps<"/p/[id]">) {
  const { id } = await params;
  const { filtro } = await searchParams;
  const [ctx, account, events, tools, folders, files] = await Promise.all([getProjectContext(id), getMe(), getProjectEvents(id), getTools(id), getFolders(), getAttachments(id)]);
  const isOrganizer = ctx.me.role === "organizer" || account.isAdmin;
  const inviteUrl = isOrganizer ? await getInviteUrl(id) : null;
  const people = Object.values(ctx.people);
  const organizer = organizerOf(people);
  const pendingTotal = ctx.pendingIdeas + ctx.pendingContributions;

  const filter = FILTERS.some((f) => f.key === filtro) ? (filtro as string) : "todas";
  const shown = ctx.ideas.filter((i) =>
    filter === "aguardando" ? i.status === "pending" : filter === "aprovadas" ? i.status === "approved" : true,
  );
  const totalContribs = ctx.ideas.reduce((n, i) => n + i.contributions, 0);

  const team = (
    <div className="flex flex-col gap-4 rounded-[18px] bg-cartao p-5">
      <h2 className="m-0 text-xl font-bold">Pessoas</h2>
      <ul className="m-0 grid list-none gap-2.5 p-0">
        {people.map((p) => (
          <li key={p.id} className="flex items-center gap-2.5 text-sm">
            <Avatar initials={p.initials} color={p.color} size={30} />
            <span>
              <strong className="font-semibold">{p.name}</strong>
              {p.role === "organizer" && <span className="text-tinta-suave"> · organiza</span>}
            </span>
          </li>
        ))}
      </ul>
      {isOrganizer &&
        (inviteUrl ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="convite" className="text-sm font-semibold">Link de convite (vale 14 dias)</label>
            <input id="convite" readOnly value={inviteUrl} className="w-full rounded-[10px] border-[1.5px] border-campo bg-fundo p-2.5 text-xs" />
            <span className="text-xs text-tinta-suave">Funciona para quem já tem cadastro. Pessoas novas são cadastradas pelo administrador.</span>
          </div>
        ) : (
          <form action={createInvite.bind(null, id)}>
            <button className="min-h-11 rounded-xl border-[1.5px] border-tinta px-4 text-sm font-semibold">Gerar link de convite</button>
          </form>
        ))}
    </div>
  );

  const EVENT = { deleted: "excluiu a ideia", moved: "trouxe de outro projeto a ideia", moved_out: "moveu para outro projeto a ideia", tool_deleted: "excluiu a ferramenta", attachment_deleted: "excluiu o anexo", project_edited: "editou o projeto", project_restored: "restaurou da Lixeira o projeto", project_folder: "mudou de pasta o projeto" } as Record<string, string>;
  const toolsApproved = tools.filter((t) => t.status === "approved").length;
  const toolsPending = tools.length - toolsApproved;
  const toolsBox = (
    <Link href={`/p/${id}/ferramentas`} className="flex items-center gap-3 rounded-[18px] bg-cartao p-4 text-tinta no-underline hover:ring-2 hover:ring-tinta">
      <span className="grid size-[38px] shrink-0 place-items-center rounded-[11px] bg-fundo"><ToolIcon size={20} /></span>
      <span className="min-w-0 flex-1">
        <strong className="block font-display text-lg">Ferramentas</strong>
        <span className="text-sm text-tinta-suave">
          {tools.length === 0
            ? "Registre as partes técnicas que o projeto vai precisar."
            : `${plural(toolsApproved, "ferramenta", "ferramentas")}${toolsPending ? `, ${plural(toolsPending, "esperando aprovação", "esperando aprovação")}` : ""}`}
        </span>
      </span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
    </Link>
  );

  const filesPending = files?.filter((f) => f.status === "pending").length ?? 0;
  const filesBox = files && (
    <Link href={`/p/${id}/anexos`} className="flex items-center gap-3 rounded-[18px] bg-cartao p-4 text-tinta no-underline hover:ring-2 hover:ring-tinta">
      <span className="grid size-[38px] shrink-0 place-items-center rounded-[11px] bg-fundo"><ClipIcon size={20} /></span>
      <span className="min-w-0 flex-1">
        <strong className="block font-display text-lg">Anexos</strong>
        <span className="text-sm text-tinta-suave">
          {files.length === 0
            ? "Documentos, imagens e planilhas do projeto."
            : `${plural(files.length - filesPending, "anexo", "anexos")}${filesPending ? `, ${filesPending} esperando aprovação` : ""}`}
        </span>
      </span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
    </Link>
  );

  const eventsBox = events.length > 0 && (
    <section aria-label="Exclusões e mudanças" className="flex flex-col gap-2 rounded-[18px] bg-cartao p-5">
      <h2 className="m-0 text-xl font-bold">Exclusões e mudanças</h2>
      <ol className="m-0 flex list-none flex-col p-0">
        {events.map((e) => (
          <li key={e.id} className="grid grid-cols-[14px_minmax(0,1fr)_auto] items-start gap-3 border-b border-linha py-2 text-sm last:border-0">
            <span className="mt-1.5 size-2.5 rounded-full" style={{ background: (e.actorId && ctx.people[e.actorId]?.color) || "#9A99AA" }} aria-hidden="true" />
            <span><strong>{(e.actorId && ctx.people[e.actorId]?.name) || "Administrador"}</strong> {EVENT[e.action] ?? e.action} “{e.title}”</span>
            <span className="text-tinta-suave">{shortDate(e.createdAt)}</span>
          </li>
        ))}
      </ol>
    </section>
  );

  return (
    <>
      {/* Celular */}
      <div className="flex flex-col gap-3.5 lg:hidden">
        <MobileTop me={ctx.me} isAdmin={account.isAdmin} />
        <div className="flex flex-col gap-3.5 px-5">
          <div>
            <h1 className="m-0 text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em]">{ctx.project.name}</h1>
            <p className="mt-1.5 text-sm text-tinta-suave">
              {plural(ctx.ideas.length, "ideia", "ideias")}, {plural(totalContribs, "contribuição", "contribuições")}, {plural(people.length, "pessoa", "pessoas")}
            </p>
            {ctx.project.description && <p className="mt-1.5 text-[15px]">{ctx.project.description}</p>}
          </div>
          {isOrganizer && <ProjectSettings project={ctx.project} folders={folders} folderId={ctx.myProjects.find((p) => p.id === id)?.folderId} />}
          {pendingTotal > 0 && (
            <Link
              href={`/p/${id}/aprovar`}
              className="flex items-center gap-3 rounded-[14px] border-2 border-dashed border-ia-borda bg-ia-fundo px-3.5 py-3 text-tinta no-underline"
            >
              <span className="grid size-[30px] shrink-0 place-items-center rounded-[9px] bg-ia"><SparkIcon size={16} /></span>
              <span className="text-sm leading-snug">
                <strong>{plural(pendingTotal, "item espera", "itens esperam")}</strong>{" "}
                {isOrganizer ? "sua aprovação antes de entrar nas ideias." : `a aprovação de ${organizer?.name ?? "quem organiza"}.`}
              </span>
            </Link>
          )}
          <div role="group" aria-label="Filtrar ideias" className="flex gap-1.5">
            {FILTERS.map((f) => (
              <Link
                key={f.key}
                href={f.key === "todas" ? `/p/${id}` : `/p/${id}?filtro=${f.key}`}
                aria-current={filter === f.key ? "true" : undefined}
                className={`rounded-full px-3.5 py-2 text-sm font-semibold no-underline ${
                  filter === f.key ? "bg-botao text-sobre-botao" : "border-[1.5px] border-campo text-tinta"
                }`}
              >
                {f.label}
              </Link>
            ))}
          </div>
          <div className="flex flex-col gap-2.5">
            {shown.map((idea) => (
              <IdeaCard key={idea.id} idea={idea} projectId={id} people={ctx.people} variant="mobile" />
            ))}
            {shown.length === 0 && (
              <p className="rounded-2xl border border-dashed border-linha p-5 text-tinta-suave">Nenhuma ideia aqui ainda.</p>
            )}
          </div>
          {toolsBox}
          {filesBox}
          {team}
          {eventsBox}
        </div>
        <Link
          href={`/p/${id}/nova`}
          className="fixed right-5 bottom-24 z-10 flex items-center gap-2 rounded-[18px] bg-botao px-5 py-3.5 font-bold text-sobre-botao no-underline shadow-[0_8px_20px_rgba(28,27,41,0.28)]"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-ia)" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Nova ideia
        </Link>
      </div>

      {/* Desktop */}
      <main className="hidden max-w-[760px] flex-col gap-6 px-8 py-7 lg:flex">
        <div className="flex flex-col gap-3">
          <span className="self-start rounded-full bg-azul-fundo px-2.5 py-1 text-[13px] font-semibold text-azul-tinta">
            {plural(people.length, "pessoa tem", "pessoas têm")} acesso
          </span>
          <h1 className="m-0 text-[44px] leading-[1.05] font-extrabold tracking-[-0.025em]">{ctx.project.name}</h1>
          <p className="m-0 text-tinta-suave">
            {ctx.ideas.length === 0
              ? "Comece registrando a primeira ideia na coluna ao lado."
              : "Escolha uma ideia na coluna ao lado para ler, contribuir e ver o histórico."}
          </p>
        </div>
        {isOrganizer && <ProjectSettings project={ctx.project} folders={folders} folderId={ctx.myProjects.find((p) => p.id === id)?.folderId} />}
        {isOrganizer && pendingTotal > 0 && (
          <Link
            href={`/p/${id}/aprovar`}
            className="flex items-center gap-3 rounded-[14px] border-2 border-dashed border-ia-borda bg-ia-fundo px-4 py-3.5 text-tinta no-underline"
          >
            <span className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-ia"><SparkIcon /></span>
            <span><strong>{plural(pendingTotal, "item espera", "itens esperam")}</strong> sua aprovação.</span>
          </Link>
        )}
        {toolsBox}
        {filesBox}
        {team}
        {eventsBox}
      </main>
    </>
  );
}
