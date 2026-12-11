import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/header";
import { requireUser, type ItemOrigin, type ItemStatus } from "@/lib/data";
import { contribute, editIdea, setContributionStatus, setIdeaStatus } from "@/app/actions";

type Contribution = {
  id: string;
  body: string;
  kind: "comment" | "suggestion";
  status: ItemStatus;
  origin: ItemOrigin;
  author_id: string;
  created_at: string;
};

type Activity = {
  id: number;
  action: string;
  actor_id: string | null;
  contribution_id: string | null;
  created_at: string;
};

const ACTION_LABEL: Record<string, string> = {
  created: "criou",
  edited: "editou",
  approved: "aprovou",
  discarded: "descartou",
  reopened: "reabriu",
};

const fmt = (d: string) =>
  new Date(d).toLocaleString("pt-BR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function IdeaPage({ params }: PageProps<"/p/[id]/i/[ideaId]">) {
  const { id, ideaId } = await params;
  const { supabase, userId } = await requireUser();

  const [{ data: idea }, { data: members }, { data: contributions }, { data: activity }] = await Promise.all([
    supabase
      .from("ideas")
      .select("id, title, body, status, origin, author_id, created_at, projects(name)")
      .eq("id", ideaId)
      .eq("project_id", id)
      .maybeSingle(),
    supabase.from("project_members").select("user_id, role, color, profiles(display_name)").eq("project_id", id),
    supabase
      .from("contributions")
      .select("id, body, kind, status, origin, author_id, created_at")
      .eq("idea_id", ideaId)
      .order("created_at", { ascending: true }),
    supabase
      .from("activity_log")
      .select("id, action, actor_id, contribution_id, created_at")
      .eq("idea_id", ideaId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (!idea) notFound();

  const people = new Map(
    (members ?? []).map((m) => [
      m.user_id,
      {
        name: (m.profiles as unknown as { display_name: string } | null)?.display_name ?? "Alguém",
        color: m.color,
        role: m.role,
      },
    ]),
  );
  const me = people.get(userId);
  const isOrganizer = me?.role === "organizer";
  const author = people.get(idea.author_id);
  const projectName = (idea.projects as unknown as { name: string } | null)?.name ?? "Projeto";
  const visible = ((contributions ?? []) as Contribution[]).filter((c) => c.status !== "discarded");

  return (
    <>
      <Header name={me?.name ?? ""} color={me?.color ?? "#5B5BD6"} />
      <main className="mx-auto grid w-full max-w-5xl flex-1 gap-8 px-6 pb-16 md:grid-cols-[1fr_300px]">
        <section>
          <Link href={`/p/${id}`} className="text-sm text-tinta-suave hover:underline">← {projectName}</Link>

          <article
            className={`mt-3 rounded-2xl bg-cartao p-6 ${idea.status === "pending" ? "border-2 border-dashed" : "border-l-4"}`}
            style={{ borderColor: idea.origin === "ai" ? "var(--color-ia)" : idea.status === "pending" ? "var(--color-linha)" : author?.color }}
          >
            <h1 className="text-3xl font-bold">{idea.title}</h1>
            {idea.body && <p className="mt-3 whitespace-pre-wrap">{idea.body}</p>}
            <p className="mt-4 flex items-center gap-2 text-sm text-tinta-suave">
              <span aria-hidden className="size-2.5 rounded-full" style={{ background: author?.color }} />
              {idea.origin === "ai" ? `Sugestão da IA, pedida por ${author?.name}` : author?.name} · {fmt(idea.created_at)}
            </p>

            {isOrganizer && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-medium">Editar ou decidir</summary>
                <form action={editIdea.bind(null, id, ideaId)} className="mt-3 flex flex-col gap-2">
                  <input name="title" defaultValue={idea.title} required aria-label="Título" className="h-10 rounded-lg border border-linha px-3" />
                  <textarea name="body" defaultValue={idea.body} rows={4} aria-label="Detalhes" className="rounded-lg border border-linha p-3" />
                  <button className="h-10 self-start rounded-lg bg-tinta px-4 text-sm font-medium text-white">Salvar edição</button>
                </form>
                <div className="mt-3 flex gap-2">
                  {idea.status !== "approved" && (
                    <form action={setIdeaStatus.bind(null, id, ideaId, "approved")}>
                      <button className="h-10 rounded-lg bg-aprovado px-4 text-sm font-medium text-white">Aprovar</button>
                    </form>
                  )}
                  {idea.status !== "discarded" && (
                    <form action={setIdeaStatus.bind(null, id, ideaId, "discarded")}>
                      <button className="h-10 rounded-lg px-4 text-sm text-tinta-suave hover:bg-fundo">Descartar</button>
                    </form>
                  )}
                </div>
              </details>
            )}
          </article>

          <h2 className="mt-8 mb-3 text-xl font-semibold">Contribuições</h2>
          <ul className="grid gap-3">
            {visible.map((c) => {
              const who = people.get(c.author_id);
              const pending = c.status === "pending";
              return (
                <li
                  key={c.id}
                  className={`rounded-2xl bg-cartao p-4 ${pending ? "border-2 border-dashed" : "border-l-4"}`}
                  style={{ borderColor: c.origin === "ai" ? "var(--color-ia)" : pending ? "var(--color-linha)" : who?.color }}
                >
                  <p className="whitespace-pre-wrap">{c.body}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-tinta-suave">
                    <span aria-hidden className="size-2.5 rounded-full" style={{ background: who?.color }} />
                    {c.origin === "ai" ? `IA, pedida por ${who?.name}` : who?.name}
                    {" · "}{c.kind === "comment" ? "comentário" : "sugestão"}
                    {" · "}{fmt(c.created_at)}
                    {pending && <span className="rounded-full bg-ia-fundo px-2 py-0.5 text-xs text-tinta">aguardando aprovação</span>}
                  </p>
                  {isOrganizer && pending && (
                    <div className="mt-3 flex gap-2">
                      <form action={setContributionStatus.bind(null, id, ideaId, c.id, "approved")}>
                        <button className="h-9 rounded-lg bg-aprovado px-3 text-sm font-medium text-white">Aprovar</button>
                      </form>
                      <form action={setContributionStatus.bind(null, id, ideaId, c.id, "discarded")}>
                        <button className="h-9 rounded-lg px-3 text-sm text-tinta-suave hover:bg-fundo">Descartar</button>
                      </form>
                    </div>
                  )}
                </li>
              );
            })}
            {visible.length === 0 && (
              <li className="rounded-2xl border border-dashed border-linha p-5 text-tinta-suave">Ninguém contribuiu ainda.</li>
            )}
          </ul>

          <form action={contribute.bind(null, id, ideaId)} className="mt-4 flex flex-col gap-3 rounded-2xl bg-cartao p-5">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Sua contribuição</span>
              <textarea name="body" required rows={3} maxLength={5000} className="rounded-xl border border-linha p-3" />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <fieldset className="flex gap-4 text-sm">
                <legend className="sr-only">Tipo</legend>
                <label className="flex items-center gap-1.5"><input type="radio" name="kind" value="suggestion" defaultChecked /> Sugestão</label>
                <label className="flex items-center gap-1.5"><input type="radio" name="kind" value="comment" /> Comentário</label>
              </fieldset>
              <button className="h-11 rounded-xl bg-tinta px-5 font-medium text-white">Enviar</button>
            </div>
          </form>
        </section>

        <aside className="rounded-2xl bg-cartao p-5 md:self-start">
          <h2 className="mb-3 font-semibold">Histórico</h2>
          <ol className="grid gap-3">
            {((activity ?? []) as Activity[]).map((a) => {
              const who = a.actor_id ? people.get(a.actor_id) : undefined;
              return (
                <li key={a.id} className="flex gap-2 text-sm">
                  <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: who?.color ?? "#999" }} />
                  <span>
                    <strong className="font-medium">{who?.name ?? "Alguém"}</strong>{" "}
                    {ACTION_LABEL[a.action] ?? a.action} {a.contribution_id ? "uma contribuição" : "a ideia"}
                    <span className="block text-tinta-suave">{fmt(a.created_at)}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </aside>
      </main>
    </>
  );
}
