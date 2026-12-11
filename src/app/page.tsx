import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LAST_PROJECT_COOKIE } from "@/lib/last-project";
import { Sidebar } from "@/components/sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { MobileTop } from "@/components/mobile-top";
import { getMe, getMyProjects, getPeopleToChoose } from "@/lib/data";
import { plural } from "@/lib/format";
import { createProject } from "./actions";

export default async function Home({ searchParams }: PageProps<"/">) {
  const [me, projects, query, jar] = await Promise.all([getMe(), getMyProjects(), searchParams, cookies()]);

  // Ao entrar, abre direto o projeto (o último aberto ou, se não houver, o mais recente).
  // A lista de projetos continua acessível em /?lista=1.
  if (projects.length > 0 && query.lista === undefined) {
    const last = jar.get(LAST_PROJECT_COOKIE)?.value;
    const target = projects.find((p) => p.id === last) ?? projects[projects.length - 1];
    redirect(`/p/${target.id}`);
  }
  const people = await getPeopleToChoose();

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
                Você ainda não participa de nenhum projeto. Crie o primeiro abaixo ou peça para ser incluído.
              </li>
            )}
          </ul>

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
              <button className="min-h-11 self-start rounded-xl bg-botao px-5 font-semibold text-sobre-botao">Criar projeto</button>
            </form>
          </section>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
