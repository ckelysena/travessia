import { editProject, trashProject } from "@/app/actions";

// Editar e excluir o projeto. Só aparece para quem organiza ou para o administrador.
// Excluir manda para a Lixeira: nada é apagado e dá para restaurar.
export function ProjectSettings({ project, folders = [], folderId }: {
  project: { id: string; name: string; description: string };
  folders?: { id: string; name: string }[];
  folderId?: string | null;
}) {
  return (
    <div className="flex flex-wrap gap-2.5">
      <details className="open:w-full open:basis-full">
        <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-xl border-[1.5px] border-tinta px-4 text-[15px] font-semibold">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></svg>
          Editar projeto
        </summary>
        <form action={editProject.bind(null, project.id)} className="mt-3 flex w-full flex-col gap-3 rounded-2xl bg-cartao p-4">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Nome
            <input name="name" defaultValue={project.name} required maxLength={120} className="h-11 rounded-xl border-[1.5px] border-campo px-3 font-normal" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Do que se trata
            <textarea name="description" defaultValue={project.description} rows={3} maxLength={4000} className="rounded-xl border-[1.5px] border-campo p-3 font-normal" />
          </label>
          {folders.length > 0 && (
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Pasta
              <select name="folderId" defaultValue={folderId ?? folders[0].id} className="h-11 rounded-xl border-[1.5px] border-campo bg-cartao px-3 font-normal">
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </label>
          )}
          <span className="text-xs text-tinta-suave">A mudança fica registrada em “Exclusões e mudanças”, com o nome antigo.</span>
          <button className="min-h-11 self-start rounded-xl bg-botao px-5 font-semibold text-sobre-botao">Salvar</button>
        </form>
      </details>
      <details className="open:w-full open:basis-full">
        <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-xl px-4 text-[15px] font-semibold text-erro hover:bg-erro-fundo">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
          Excluir projeto
        </summary>
        <form action={trashProject.bind(null, project.id)} className="mt-3 flex w-full flex-col gap-2.5 rounded-2xl bg-erro-fundo p-4">
          <p className="m-0 text-sm text-erro">
            <strong>“{project.name}”</strong> vai para a Lixeira e some da lista de projetos. Nada é apagado: ideias, contribuições,
            ferramentas, anexos, atividades e histórico ficam guardados, e quem organiza ou o administrador pode restaurar tudo pela Lixeira.
          </p>
          <button className="min-h-10 self-start rounded-[10px] bg-erro-forte px-4 text-sm font-semibold text-white">Mandar para a Lixeira</button>
        </form>
      </details>
    </div>
  );
}
