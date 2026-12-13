import { organizerOf } from "@/lib/format";
import Link from "next/link";
import { proposeIdea } from "@/app/actions";
import { getMe, getProjectContext } from "@/lib/data";
import { IdeaFields } from "./idea-fields";
import { SubmitButton } from "@/components/submit-button";

export default async function NewIdeaPage({ params }: PageProps<"/p/[id]/nova">) {
  const { id } = await params;
  const ctx = await getProjectContext(id);
  const isOrganizer = ctx.me.role === "organizer" || (await getMe()).isAdmin;
  const organizer = organizerOf(Object.values(ctx.people));

  return (
    <main className="flex max-w-[720px] flex-col gap-4 px-5 pt-4 pb-10 lg:px-8 lg:pt-7">
      <Link href={`/p/${id}`} className="flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-tinta no-underline">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
        {ctx.project.name}
      </Link>
      <h1 className="m-0 text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[44px]">Registrar nova ideia</h1>
      <form action={proposeIdea.bind(null, id)} className="flex flex-col gap-3.5 rounded-[18px] bg-cartao p-5">
        <IdeaFields />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[13px] text-tinta-suave">
            {isOrganizer ? "Fica registrada com seu nome e vai para a fila de aprovação. Aprove lá para entrar na lista do projeto." : `Fica registrada com seu nome e vai para a aprovação de ${organizer?.name ?? "quem organiza"}.`}
          </span>
          <SubmitButton className="min-h-11 rounded-xl bg-botao px-5 font-semibold text-sobre-botao">Registrar ideia</SubmitButton>
        </div>
      </form>
    </main>
  );
}
