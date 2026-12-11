import { organizerOf } from "@/lib/format";
import Link from "next/link";
import type { UIMessage } from "ai";
import { AiInvite } from "@/components/ai-invite";
import { getMe, getProjectContext, MOCK, requireUser } from "@/lib/data";
import { getAiStatus } from "@/lib/ai";
import { providerById } from "@/lib/ai-providers";
import { plural } from "@/lib/format";
import { ProjectChat } from "./chat";

export default async function ProjectChatPage({ params }: PageProps<"/p/[id]/ia">) {
  const { id } = await params;
  const [ctx, me] = await Promise.all([getProjectContext(id), getMe()]);
  const status = await getAiStatus(me.id);
  const organizer = organizerOf(Object.values(ctx.people));
  const contributions = ctx.ideas.reduce((n, i) => n + i.contributions, 0);

  let history: UIMessage[] = [];
  if (status.state === "ok" && !MOCK) {
    const { supabase, userId } = await requireUser();
    const { data } = await supabase
      .from("chat_messages")
      .select("id, role, content")
      .eq("project_id", id)
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
      .limit(60);
    history = (data ?? []).map((m) => ({ id: m.id, role: m.role, parts: [{ type: "text", text: m.content }] }));
  }

  const header = (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="m-0 text-sm font-semibold text-tinta-suave">{ctx.project.name}</p>
        <h1 className="m-0 text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[34px]">Conversar sobre o projeto</h1>
        {status.state === "ok" && <p className="mt-1 text-sm text-tinta-suave">Sua IA já recebe as ideias do projeto. Você não precisa copiar nada.</p>}
      </div>
      {status.state === "ok" && (
        <Link href="/minha-ia" className="flex items-center gap-2 rounded-full bg-cartao px-3.5 py-2 text-sm font-semibold text-tinta no-underline">
          <span className="size-2 rounded-full bg-aprovado" aria-hidden="true" />
          {providerById(status.provider)?.label}, com a sua chave
        </Link>
      )}
    </header>
  );

  if (status.state !== "ok") {
    return (
      <main className="flex max-w-[760px] flex-col gap-4 px-5 pt-6 pb-10 lg:px-8 lg:pt-7">
        {header}
        <AiInvite
          title={status.state === "unreadable" ? "Cole sua chave de novo" : "Conecte sua IA para conversar"}
          text="Com uma chave grátis (Gemini, Groq ou OpenRouter) ou paga (Claude ou ChatGPT), você conversa com uma IA que já conhece as ideias deste projeto. O que ela sugerir vai para a fila de aprovação, nunca direto nas ideias."
        />
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col xl:flex-row">
      <main className="flex min-w-0 flex-1 flex-col gap-5 px-5 pt-6 pb-10 lg:px-10 lg:pt-7">
        {header}
        <div className="max-w-[760px]">
          <ProjectChat
            projectId={id}
            initialMessages={history}
            ideas={ctx.ideas.filter((i) => i.status !== "discarded").map((i) => ({ id: i.id, title: i.title }))}
            organizerName={organizer?.name ?? "quem organiza"}
            aiLabel={providerById(status.provider)?.label ?? "IA"}
          />
        </div>
      </main>
      <aside aria-label="O que a IA está lendo" className="flex flex-col gap-3.5 border-t border-[#DCDBE5] bg-cartao px-[22px] py-7 xl:w-[320px] xl:shrink-0 xl:border-t-0 xl:border-l">
        <h2 className="m-0 text-xl font-bold">O que a IA está lendo</h2>
        <p className="m-0 text-sm text-tinta-suave">Vai junto com cada mensagem, sempre atualizado.</p>
        {[
          ["Objetivo do projeto", ctx.project.name],
          [plural(ctx.ideas.length, "ideia", "ideias"), "Texto atual, autores e status"],
          [plural(contributions, "contribuição aprovada", "contribuições aprovadas"), "Com o nome de quem escreveu"],
        ].map(([t, s]) => (
          <div key={t} className="flex flex-col rounded-xl bg-[#F6F6F9] p-3 leading-snug">
            <strong className="text-sm">{t}</strong>
            <span className="text-[13px] text-tinta-suave">{s}</span>
          </div>
        ))}
        <p className="m-0 text-[13px] text-tinta-suave">
          A conversa é só sua. A equipe só vê o que você enviar para aprovação, com a origem registrada. As ideias são enviadas à empresa da IA que você escolheu.
        </p>
      </aside>
    </div>
  );
}
