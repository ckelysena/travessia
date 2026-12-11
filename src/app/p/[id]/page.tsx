import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { Header } from "@/components/header";
import { requireUser, type ItemOrigin, type ItemStatus } from "@/lib/data";
import { createInvite, proposeIdea, setIdeaStatus } from "@/app/actions";

type Idea = {
  id: string;
  title: string;
  body: string;
  status: ItemStatus;
  origin: ItemOrigin;
  author_id: string;
  created_at: string;
};

const STATUS_LABEL: Record<ItemStatus, string> = {
  pending: "Aguardando aprovação",
  approved: "Aprovada",
  discarded: "Descartada",
};

export default async function ProjectPage({ params }: PageProps<"/p/[id]">) {
  const { id } = await params;
  const { supabase, userId } = await requireUser();

  const [{ data: project }, { data: members }, { data: ideas }, { data: invites }] = await Promise.all([
    supabase.from("projects").select("id, name, description").eq("id", id).maybeSingle(),
    supabase.from("project_members").select("user_id, role, color, profiles(display_name)").eq("project_id", id),
    supabase
      .from("ideas")
      .select("id, title, body, status, origin, author_id, created_at")
      .eq("project_id", id)
      .neq("status", "discarded")
      .order("created_at", { ascending: false }),
    supabase
      .from("project_invites")
      .select("token, expires_at")
      .eq("project_id", id)
      .eq("revoked", false)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1),
  ]);

  if (!project) notFound();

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

  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const inviteUrl = invites?.[0] ? `${origin.replace(/\/$/, "")}/convite/${invites[0].token}` : null;

  return (
    <>
      <Header name={me?.name ?? ""} color={me?.color ?? "#5B5BD6"} />
      <main className="mx-auto grid w-full max-w-5xl flex-1 gap-8 px-6 pb-16 md:grid-cols-[1fr_280px]">
        <section>
          <h1 className="text-4xl font-bold">{project.name}</h1>
          {project.description && <p className="mt-2 text-tinta-suave">{project.description}</p>}

          <form action={proposeIdea.bind(null, id)} className="mt-6 flex flex-col gap-3 rounded-2xl bg-cartao p-5">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Nova ideia</span>
              <input name="title" required maxLength={200} placeholder="Em uma frase" className="h-11 rounded-xl border border-linha px-3" />
            </label>
            <textarea name="body" rows={3} placeholder="Detalhes (opcional)" aria-label="Detalhes" className="rounded-xl border border-linha p-3" />
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-tinta-suave">
                {isOrganizer ? "Suas ideias entram aprovadas." : "Sua ideia vai para a fila da organizadora."}
              </p>
              <button className="h-11 rounded-xl bg-tinta px-5 font-medium text-white">Registrar</button>
            </div>
          </form>

          <ul className="mt-6 grid gap-3">
            {((ideas ?? []) as Idea[]).map((idea) => {
              const author = people.get(idea.author_id);
              const pending = idea.status === "pending";
              const ai = idea.origin === "ai";
              return (
                <li
                  key={idea.id}
                  className={`rounded-2xl bg-cartao p-5 ${pending ? "border-2 border-dashed" : "border-l-4"}`}
                  style={{ borderColor: ai ? "var(--color-ia)" : pending ? "var(--color-linha)" : author?.color }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-semibold">
                      <Link href={`/p/${id}/i/${idea.id}`} className="hover:underline">{idea.title}</Link>
                    </h2>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs ${
                        pending ? "bg-ia-fundo text-tinta" : "bg-aprovado-fundo text-aprovado"
                      }`}
                    >
                      {STATUS_LABEL[idea.status]}
                    </span>
                  </div>
                  {idea.body && <p className="mt-1 whitespace-pre-wrap text-tinta-suave">{idea.body}</p>}
                  <p className="mt-3 flex items-center gap-2 text-sm text-tinta-suave">
                    <span aria-hidden className="size-2.5 rounded-full" style={{ background: author?.color }} />
                    {ai ? `Sugestão da IA, pedida por ${author?.name}` : author?.name}
                    {" · "}
                    {new Date(idea.created_at).toLocaleDateString("pt-BR", { day: "numeric", month: "short" })}
                  </p>
                  {isOrganizer && pending && (
                    <div className="mt-4 flex gap-2">
                      <form action={setIdeaStatus.bind(null, id, idea.id, "approved")}>
                        <button className="h-10 rounded-lg bg-aprovado px-4 text-sm font-medium text-white">Aprovar</button>
                      </form>
                      <form action={setIdeaStatus.bind(null, id, idea.id, "discarded")}>
                        <button className="h-10 rounded-lg px-4 text-sm text-tinta-suave hover:bg-fundo">Descartar</button>
                      </form>
                    </div>
                  )}
                </li>
              );
            })}
            {ideas?.length === 0 && (
              <li className="rounded-2xl border border-dashed border-linha p-6 text-tinta-suave">
                Nenhuma ideia ainda. Registre a primeira.
              </li>
            )}
          </ul>
        </section>

        <aside className="flex flex-col gap-4">
          <div className="rounded-2xl bg-cartao p-5">
            <h2 className="mb-3 font-semibold">Pessoas</h2>
            <ul className="grid gap-2">
              {[...people.entries()].map(([uid, p]) => (
                <li key={uid} className="flex items-center gap-2 text-sm">
                  <span aria-hidden className="size-3 rounded-full" style={{ background: p.color }} />
                  {p.name}
                  {p.role === "organizer" && <span className="text-tinta-suave">· organizadora</span>}
                </li>
              ))}
            </ul>
          </div>
          {isOrganizer && (
            <div className="rounded-2xl bg-cartao p-5">
              <h2 className="mb-2 font-semibold">Convidar</h2>
              {inviteUrl ? (
                <>
                  <p className="mb-2 text-sm text-tinta-suave">Envie este link. Vale por 14 dias.</p>
                  <input readOnly value={inviteUrl} aria-label="Link de convite" className="w-full rounded-lg border border-linha p-2 text-xs" />
                </>
              ) : (
                <form action={createInvite.bind(null, id)}>
                  <button className="h-10 rounded-lg bg-tinta px-4 text-sm font-medium text-white">Gerar link de convite</button>
                </form>
              )}
            </div>
          )}
        </aside>
      </main>
    </>
  );
}
