import Link from "next/link";
import { notFound } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { MobileTop } from "@/components/mobile-top";
import { NewProjectForm } from "@/components/new-project-form";
import { FolderIcon, ProjectList } from "@/components/project-list";
import { getFolders, getMe, getMyProjects, getPeopleToChoose, getTrash } from "@/lib/data";
import { plural } from "@/lib/format";

// Dentro de uma pasta (ex.: Brainstorm): os projetos dela, cada um com tudo o que tem,
// e o formulário para criar um projeto novo já dentro da pasta.
export default async function FolderPage({ params }: PageProps<"/pasta/[id]">) {
  const { id } = await params;
  const [me, projects, folders, trash, people] = await Promise.all([getMe(), getMyProjects(), getFolders(), getTrash(), getPeopleToChoose()]);
  const folder = folders.find((f) => f.id === id);
  if (!folder) notFound();
  const inside = projects.filter((p) => p.folderId === folder.id);

  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar projects={projects} me={me} isAdmin={me.isAdmin} />
      <div className="min-w-0 flex-1 pb-24 lg:pb-0">
        <MobileTop me={me} isAdmin={me.isAdmin} />
        <main className="flex max-w-[760px] flex-col gap-6 px-5 pt-6 pb-10 lg:px-8 lg:pt-7">
          <div>
            <Link href="/" className="text-sm text-tinta-suave no-underline hover:text-tinta">← Início</Link>
            <h1 className="mt-2 mb-0 flex items-center gap-3 text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[44px]">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-botao text-sobre-botao lg:size-12"><FolderIcon /></span>
              {folder.name}
            </h1>
            <p className="mt-1.5 text-tinta-suave">
              {plural(folder.projects, "projeto", "projetos")} · {plural(folder.ideas, "ideia", "ideias")}. Cada projeto tem suas ideias, ferramentas, aprovações e IA.
            </p>
          </div>

          <ProjectList projects={inside} empty="Ainda não há nenhum projeto aqui. Crie o primeiro abaixo." />
          {trash.length > 0 && (
            <Link href="/lixeira" className="-mt-3 flex items-center gap-2 self-start text-sm text-tinta-suave no-underline hover:text-tinta">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
              Lixeira: {plural(trash.length, "projeto excluído", "projetos excluídos")}
            </Link>
          )}

          <NewProjectForm me={me} people={people} folderId={folder.id} folderName={folder.name} />
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
