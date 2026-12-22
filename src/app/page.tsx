import Link from "next/link";
import { Sidebar } from "@/components/sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { MobileTop } from "@/components/mobile-top";
import { getAttachmentsUsage, getFolders, getMe, getMyProjects, getPeopleToChoose, getTrash } from "@/lib/data";
import { plural } from "@/lib/format";
import { createFolder, restoreProject, shareIdea, shareTool } from "./actions";
import { ShareForms } from "@/components/share-forms";
import { SubmitButton } from "@/components/submit-button";
import { NewProjectForm } from "@/components/new-project-form";
import { FolderIcon, ProjectList } from "@/components/project-list";

export default async function Home({ searchParams }: PageProps<"/">) {
  const { excluido, registrado, n, todos, abrir, aviso, arquivos } = await searchParams;
  const [me, projects, trash, folders, used] = await Promise.all([getMe(), getMyProjects(), getTrash(), getFolders(), getAttachmentsUsage()]);
  // Projetos fora de qualquer pasta continuam aparecendo soltos.
  const loose = projects.filter((p) => !folders.some((f) => f.id === p.folderId));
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
            <p className="mt-1.5 text-tinta-suave">Olá, {me.name.split(" ")[0]}. {folders.length ? "Abra uma pasta para ver os projetos ou criar um novo." : "Escolha um projeto ou crie um novo."}</p>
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

          {(registrado === "ideia" || registrado === "ferramenta") && (
            <div role="status" className="rounded-[14px] bg-cartao px-4 py-3 text-sm ring-[1.5px] ring-aprovado">
              {Number(n) > 0 ? (
                <>
                  <strong>{registrado === "ideia" ? "Ideia registrada" : "Ferramenta registrada"}</strong> em {plural(Number(n), "projeto", "projetos")}
                  {todos === "1" ? ", e vai entrar também nos projetos novos" : ""}. Ela aparece em cada um aguardando a aprovação de quem organiza.
                </>
              ) : (
                <>Isso já tinha sido registrado agora há pouco, então nada foi repetido.</>
              )}
            </div>
          )}
          {registrado === "anexo" && (
            <div role="status" className="rounded-[14px] bg-cartao px-4 py-3 text-sm ring-[1.5px] ring-aprovado">
              <strong>{Number(arquivos) === 1 ? "Anexo enviado" : `${Number(arquivos)} anexos enviados`}</strong> para {plural(Number(n), "projeto", "projetos")}
              {todos === "1" ? ", e também para os projetos novos" : ""}. Em cada um, espera a aprovação de quem organiza.
            </div>
          )}
          {aviso === "sem-projeto" && (
            <p role="alert" className="m-0 rounded-[14px] bg-erro-fundo px-4 py-3 text-sm text-erro">
              Marque pelo menos um projeto, ou escolha “Todos os projetos”.
            </p>
          )}

          <ShareForms
            projects={projects}
            folders={folders.map(({ id, name }) => ({ id, name }))}
            shareIdea={shareIdea}
            shareTool={shareTool}
            attachments={used === null ? undefined : { userId: me.id, used }}
            open={abrir === "ideia" || abrir === "ferramenta" || abrir === "anexo" ? abrir : undefined}
          />

          {folders.map((f) => {
            const inside = projects.filter((p) => p.folderId === f.id);
            return (
              <Link
                key={f.id}
                href={`/pasta/${f.id}`}
                className="flex flex-col gap-3 rounded-[20px] bg-cartao p-5 text-tinta no-underline ring-[1.5px] ring-campo hover:ring-2 hover:ring-tinta lg:p-6"
              >
                <span className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-botao text-sobre-botao"><FolderIcon /></span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <strong className="font-display text-2xl leading-tight lg:text-[28px]">{f.name}</strong>
                    <span className="text-sm text-tinta-suave">
                      {plural(f.projects, "projeto", "projetos")} · {plural(f.ideas, "ideia", "ideias")}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-2xl text-tinta-suave">›</span>
                </span>
                {inside.length > 0 && (
                  <span className="flex flex-wrap gap-1.5">
                    {inside.map((p) => (
                      <span key={p.id} className="rounded-full bg-fundo px-3 py-1 text-sm">{p.name}</span>
                    ))}
                  </span>
                )}
              </Link>
            );
          })}

          {(folders.length === 0 || loose.length > 0) && (
            <ProjectList projects={loose} empty={folders.length === 0 ? "Ainda não há nenhum projeto. Crie o primeiro abaixo." : undefined} />
          )}
          {trash.length > 0 && (
            <Link href="/lixeira" className="-mt-3 flex items-center gap-2 self-start text-sm text-tinta-suave no-underline hover:text-tinta">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
              Lixeira: {plural(trash.length, "projeto excluído", "projetos excluídos")}
            </Link>
          )}

          {folders.length === 0 && <NewProjectForm me={me} people={people} />}

          {me.isAdmin && folders.length > 0 && (
            <details className="rounded-[18px] bg-cartao p-5">
              <summary className="cursor-pointer text-lg font-bold">+ Nova pasta</summary>
              <form action={createFolder} className="mt-4 flex flex-col gap-3.5">
                <label className="flex flex-col gap-1.5 font-semibold">
                  Nome da pasta
                  <input name="name" required maxLength={120} className="h-12 rounded-xl border-[1.5px] border-campo px-3.5 font-normal" />
                </label>
                <p className="m-0 text-[13px] text-tinta-suave">
                  Só o administrador cria pastas. Para colocar um projeto numa pasta, abra o projeto e use “Editar projeto”.
                </p>
                <SubmitButton pendingLabel="Criando…" className="min-h-11 self-start rounded-xl bg-botao px-5 font-semibold text-sobre-botao">Criar pasta</SubmitButton>
              </form>
            </details>
          )}
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
