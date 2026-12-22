import Link from "next/link";
import { Sidebar } from "@/components/sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { MobileTop } from "@/components/mobile-top";
import { getMe, getMyProjects, getTrash } from "@/lib/data";
import { plural, shortDate } from "@/lib/format";
import { restoreProject } from "@/app/actions";

// Lixeira: projetos excluídos. Nada foi apagado; restaurar devolve tudo como estava.
export default async function TrashPage() {
  const [me, projects, trash] = await Promise.all([getMe(), getMyProjects(), getTrash()]);

  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar projects={projects} me={me} isAdmin={me.isAdmin} active="lixeira" />
      <div className="min-w-0 flex-1 pb-24 lg:pb-0">
        <MobileTop me={me} isAdmin={me.isAdmin} />
        <main className="flex max-w-[760px] flex-col gap-6 px-5 pt-6 pb-10 lg:px-8 lg:pt-7">
          <div>
            <Link href="/" className="text-sm text-tinta-suave no-underline hover:text-tinta">← Seus projetos</Link>
            <h1 className="mt-2 mb-0 text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[44px]">Lixeira</h1>
            <p className="mt-1.5 text-tinta-suave">
              Projetos excluídos ficam guardados aqui com tudo o que tinham: ideias, contribuições, ferramentas, anexos, atividades e histórico.
              Restaurar devolve o projeto para a lista do jeito que estava.
            </p>
          </div>

          <ul className="m-0 grid list-none gap-2.5 p-0">
            {trash.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 rounded-2xl border-[1.5px] border-dashed border-campo bg-cartao px-4 py-4 sm:flex-row sm:items-center">
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <strong className="font-display text-xl">{p.name}</strong>
                  {p.description && <span className="line-clamp-2 text-sm">{p.description}</span>}
                  <span className="text-sm text-tinta-suave">
                    {plural(p.ideas, "ideia guardada", "ideias guardadas")} · excluído por {p.deletedBy} em {shortDate(p.deletedAt)}
                  </span>
                </span>
                {p.canRestore ? (
                  <form action={restoreProject.bind(null, p.id)} className="shrink-0">
                    <button className="flex min-h-11 items-center gap-2 rounded-xl bg-botao px-4 font-semibold text-sobre-botao">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
                      Restaurar
                    </button>
                  </form>
                ) : (
                  <span className="shrink-0 text-xs text-tinta-suave sm:max-w-[180px] sm:text-right">Só quem organiza este projeto ou o administrador pode restaurar.</span>
                )}
              </li>
            ))}
            {trash.length === 0 && (
              <li className="rounded-2xl border border-dashed border-linha p-5 text-tinta-suave">A Lixeira está vazia.</li>
            )}
          </ul>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
