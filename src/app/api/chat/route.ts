import { convertToModelMessages, createUIMessageStreamResponse, streamText, toUIMessageStream, type UIMessage } from "ai";
import { createClient } from "@/lib/supabase/server";
import { explainAiError, getUserModel } from "@/lib/ai";
import { buildProjectContext, systemPrompt } from "@/lib/ai-context";

export const maxDuration = 60;

const textOf = (m: UIMessage) =>
  m.parts.map((p) => (p.type === "text" ? p.text : "")).join("").trim();

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return Response.json({ error: "Entre de novo no Travessia." }, { status: 401 });

  const { messages, projectId }: { messages: UIMessage[]; projectId: string } = await req.json();
  const last = messages.at(-1);
  if (!projectId || !last || last.role !== "user" || !textOf(last)) {
    return Response.json({ error: "Mensagem vazia." }, { status: 400 });
  }

  // A RLS garante que só quem participa do projeto lê as ideias.
  const ctx = await buildProjectContext(supabase, projectId);
  if (!ctx) return Response.json({ error: "Projeto não encontrado." }, { status: 404 });

  const ai = await getUserModel(userId);
  if (!ai) return Response.json({ error: "Conecte sua IA em Minha IA para conversar." }, { status: 400 });

  await supabase.from("chat_messages").insert({ project_id: projectId, user_id: userId, role: "user", content: textOf(last) });

  const result = streamText({
    model: ai.languageModel,
    system: systemPrompt(ctx.text),
    messages: await convertToModelMessages(messages.slice(-20)),
    maxOutputTokens: 2000,
    onEnd: async ({ text }) => {
      if (text.trim()) {
        await supabase.from("chat_messages").insert({ project_id: projectId, user_id: userId, role: "assistant", content: text, provider: ai.provider });
      }
    },
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream, onError: (err) => explainAiError(err) }),
  });
}
