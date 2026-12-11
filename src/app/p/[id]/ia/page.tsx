import { AiInvite } from "@/components/ai-invite";
import { getProjectContext } from "@/lib/data";

export default async function ProjectChatPage({ params }: PageProps<"/p/[id]/ia">) {
  const { id } = await params;
  const ctx = await getProjectContext(id);
  return (
    <main className="flex max-w-[720px] flex-col gap-4 px-5 pt-6 pb-10 lg:px-8 lg:pt-7">
      <p className="m-0 text-sm font-semibold text-tinta-suave">{ctx.project.name}</p>
      <h1 className="m-0 text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[44px]">Conversar sobre o projeto</h1>
      <AiInvite
        title="Conecte sua IA para conversar"
        text="Com a sua chave do Claude, ChatGPT ou Gemini, você conversa com uma IA que já conhece as ideias deste projeto. O que ela sugerir vai para a fila de aprovação, nunca direto nas ideias."
      />
    </main>
  );
}
