import { createProject } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";

// Formulário de novo projeto. Dentro de uma pasta, o projeto já nasce nela.
export function NewProjectForm({ me, people, folderId, folderName }: {
  me: { id: string };
  people: { id: string; name: string }[];
  folderId?: string;
  folderName?: string;
}) {
  return (
    <section id="novo-projeto" className="scroll-mt-6 rounded-[18px] bg-cartao p-5">
      <h2 className="m-0 mb-4 text-xl font-bold">Novo projeto{folderName ? ` em ${folderName}` : ""}</h2>
      <form action={createProject} className="flex flex-col gap-3.5">
        {folderId && <input type="hidden" name="folderId" value={folderId} />}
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
  );
}
