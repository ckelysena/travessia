import Link from "next/link";
import { Sidebar } from "@/components/sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { MobileTop } from "@/components/mobile-top";
import { getMe, getMyProjects, getPeopleToChoose, getTrash } from "@/lib/data";
import { plural } from "@/lib/format";
import { createProject, restoreProject } from "./actions";
import { SubmitButton } from "@/components/submit-button";

export default async function Home({ searchParams }: PageProps<"/">) {
  const { excluido } = await searchParams;
  const [me, projects, trash] = await Promise.all([getMe(), getMyProjects(), getTrash()]);
  const people = await getPeopleToChoose();
  // Aviso logo depois de mandar um projeto para a Lixeira, com o atalho para desfazer.
  const justTrashed = typeof excluido === "string" ? trash.find((p) => p.id === excluido) : undefined;

  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar projects={projects} me={me} isAdmin={me.isAdmin} />
      <div className="min-w-0 flex-1 pb-24 lg:pb-0">
        <MobileTop me={me} isAdmin={me.isAdmin} />
        <main className="flex max-w-[760px] flex-col gap-6 px-5 pt-6 pb-10 lg:px-8 lg:pt-7">
          <div>
            <h1 className="m-0 text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[44px]">Seus projetos</h1>
            <p className="mt-1.5 text-tinta-suave">Olá, {me.name.split(" ")[0]}. Escolha um projeto ou crie um novo.</p>
          </div>

          {justTrashed && (
            <div role="status" className="flex flex-wrap items-center gap-3 rounded-[14px] bg-cartao px-4 py-3 ring-[1.5px] ring-campo">
              <span className="min-w-0 flex-1 text-sm">
                <strong>“{justTrashed.name}”</strong> foi para a <Link href="/lixeira" className="text-azul-tinta">Lixeira</Link>. Tudo continua guardado.
              </span>
              {justTrashed.canRestore && (
                <form action={restoreProject.bind(null, justTrashed.id)}>
                  <button className="min-h-10 rounded-[10px] border-[1.5px] border-tinta px-4 text-sm font-semibold">Desfazer</button>
                </form>
              )}
            </div>
          )}

          <ul className="m-0 grid list-none gap-2.5 p-0">
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={`/p/${p.id}`} className="flex items-center justify-between gap-3 rounded-2xl bg-cartao px-4 py-4 text-tinta no-underline hover:ring-2 hover:ring-tinta">
                  <strong className="font-display text-xl">{p.name}</strong>
                  <span className="shrink-0 text-sm text-tinta-suave">{plural(p.ideas, "ideia", "ideias")}</span>
                </Link>
              </li>
            ))}
            {projects.length === 0 && (
              <li className="rounded-2xl border border-dashed border-linha p-5 text-tinta-suave">
                Ainda não há nenhum projeto. Crie o primeiro abaixo.
              </li>
            )}
          </ul>
          {trash.length > 0 && (
            <Link href="/lixeira" className="-mt-3 flex items-center gap-2 self-start text-sm text-tinta-suave no-underline hover:text-tinta">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
              Lixeira: {plural(trash.length, "projeto excluído", "projetos excluídos")}
            </Link>
          )}

          <section id="novo-projeto" className="scroll-mt-6 rounded-[18px] bg-cartao p-5">
            <h2 className="m-0 mb-4 text-xl font-bold">Novo projeto</h2>
            <form action={createProject} className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1.5 font-semibold">
                Nome
                <input name="name" required maxLength={120} className="h-12 rounded-xl border-[1.5px] border-campo px-3.5 font-normal" />
              </label>
              <label className="flex flex-col gap-1.5 font-semibold">
                Do que se trata (opcional)
                <textarea name="description" rows={2} className="rounded-xl border-[1.5px] border-campo px-3.5 py-3 font-normal" />
              </label>
              <label className="flex flex-col gap-1.5 font-semibold">
                Quem vai organizar
                <select name="organizerId" defaultValue={me.id} className="h-12 rounded-xl border-[1.5px] border-campo bg-cartao px-3 font-normal">
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>{p.id === me.id ? `${p.name} (você)` : p.name}</option>
                  ))}
                </select>
              </label>
              <p className="m-0 text-[13px] text-tinta-suave">
                Quem organiza conduz as fases de criação e execução do projeto: aprova, edita ou descarta ideias e sugestões. Se escolher outra pessoa, você entra como colaborador. O administrador pode incluir mais organizadores depois.
              </p>
              <SubmitButton pendingLabel="Criando…" className="min-h-11 self-start rounded-xl bg-botao px-5 font-semibold text-sobre-botao">Criar projeto</SubmitButton>
            </form>
          </section>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
