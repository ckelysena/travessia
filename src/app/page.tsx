import Link from "next/link";
import { Header } from "@/components/header";
import { requireUser } from "@/lib/data";
import { createProject } from "./actions";

export default async function Home() {
  const { supabase, userId } = await requireUser();

  const [{ data: profile }, { data: memberships }] = await Promise.all([
    supabase.from("profiles").select("display_name, color").eq("id", userId).single(),
    supabase
      .from("project_members")
      .select("role, color, projects(id, name, description)")
      .eq("user_id", userId)
      .order("joined_at", { ascending: false }),
  ]);

  return (
    <>
      <Header name={profile?.display_name ?? ""} color={profile?.color ?? "#5B5BD6"} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 pb-16">
        <h1 className="mb-6 text-4xl font-bold">Seus projetos</h1>

        <ul className="mb-10 grid gap-3">
          {(memberships ?? []).map((m) => {
            const p = m.projects as unknown as { id: string; name: string; description: string } | null;
            if (!p) return null;
            return (
              <li key={p.id}>
                <Link href={`/p/${p.id}`} className="block rounded-2xl bg-cartao p-5 hover:shadow-sm">
                  <span className="flex items-center justify-between">
                    <span className="font-display text-xl font-semibold">{p.name}</span>
                    {m.role === "organizer" && (
                      <span className="rounded-full bg-fundo px-2.5 py-1 text-xs">Você organiza</span>
                    )}
                  </span>
                  {p.description && <span className="mt-1 block text-tinta-suave">{p.description}</span>}
                </Link>
              </li>
            );
          })}
          {memberships?.length === 0 && (
            <li className="rounded-2xl border border-dashed border-linha p-6 text-tinta-suave">
              Você ainda não participa de nenhum projeto. Crie o primeiro abaixo ou abra um convite.
            </li>
          )}
        </ul>

        <section className="rounded-2xl bg-cartao p-6">
          <h2 className="mb-4 text-xl font-semibold">Novo projeto</h2>
          <form action={createProject} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Nome</span>
              <input name="name" required maxLength={120} className="h-11 rounded-xl border border-linha px-3" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Do que se trata (opcional)</span>
              <textarea name="description" rows={2} className="rounded-xl border border-linha p-3" />
            </label>
            <button className="h-11 self-start rounded-xl bg-tinta px-5 font-medium text-white">Criar projeto</button>
          </form>
        </section>
      </main>
    </>
  );
}
