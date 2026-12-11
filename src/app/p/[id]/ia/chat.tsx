"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useActionState, useState } from "react";
import { sendAiSuggestion, type SuggestionState } from "@/app/actions";

const CHIPS = ["Encontre lacunas nas ideias", "Compare as ideias com o objetivo", "Proponha uma ideia nova"];

const textOf = (m: UIMessage) => m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");

function SuggestionForm({
  projectId,
  text,
  ideas,
  organizerName,
}: {
  projectId: string;
  text: string;
  ideas: { id: string; title: string }[];
  organizerName: string;
}) {
  const [state, action, pending] = useActionState<SuggestionState, FormData>(sendAiSuggestion.bind(null, projectId), null);
  const [target, setTarget] = useState(ideas[0]?.id ?? "nova");
  if (state?.ok) {
    return <p className="m-0 mt-3 text-[13px] font-bold text-[#7A5B00]">{state.message}</p>;
  }
  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-sm font-semibold text-[#7A5B00]">Enviar como sugestão para aprovação</summary>
      <form action={action} className="mt-2 flex flex-col gap-2 rounded-[14px] border-2 border-dashed border-[#D9A21B] bg-[#FBF3DC] p-3.5">
        <label className="flex flex-col gap-1 text-xs font-semibold text-[#7A5B00]">
          Para
          <select name="target" value={target} onChange={(e) => setTarget(e.target.value)} className="h-10 rounded-[10px] border-[1.5px] border-[#D9C58A] bg-cartao px-2 text-sm text-tinta">
            {ideas.map((i) => (
              <option key={i.id} value={i.id}>A ideia “{i.title}”</option>
            ))}
            <option value="nova">Uma ideia nova</option>
          </select>
        </label>
        {target === "nova" && (
          <label className="flex flex-col gap-1 text-xs font-semibold text-[#7A5B00]">
            Título da ideia
            <input name="title" required maxLength={200} className="h-10 rounded-[10px] border-[1.5px] border-[#D9C58A] bg-cartao px-2 text-sm text-tinta" />
          </label>
        )}
        <label className="flex flex-col gap-1 text-xs font-semibold text-[#7A5B00]">
          Texto (pode editar antes de enviar)
          <textarea name="text" defaultValue={text} rows={5} className="rounded-[10px] border-[1.5px] border-[#D9C58A] bg-cartao p-2 text-sm font-normal text-tinta" />
        </label>
        {state && !state.ok && <p role="alert" className="m-0 text-sm text-red-700">{state.message}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <button disabled={pending} className="min-h-10 rounded-[10px] bg-tinta px-3.5 text-sm font-semibold text-white disabled:opacity-60">
            Enviar para aprovação de {organizerName}
          </button>
          <span className="text-[13px] text-[#6B5A2A]">A sugestão não entra na ideia sem a aprovação.</span>
        </div>
      </form>
    </details>
  );
}

export function ProjectChat({
  projectId,
  initialMessages,
  ideas,
  organizerName,
  aiLabel,
}: {
  projectId: string;
  initialMessages: UIMessage[];
  ideas: { id: string; title: string }[];
  organizerName: string;
  aiLabel: string;
}) {
  const [draft, setDraft] = useState("");
  const { messages, sendMessage, status, error, stop } = useChat({
    id: `projeto-${projectId}`,
    messages: initialMessages,
    transport: new DefaultChatTransport({ api: "/api/chat", body: () => ({ projectId }) }),
  });
  const busy = status === "submitted" || status === "streaming";

  const send = (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    sendMessage({ text: t });
    setDraft("");
  };

  return (
    <div className="flex flex-col gap-5">
      <div role="log" aria-label="Mensagens" aria-live="polite" className="flex flex-col gap-4">
        {messages.length === 0 && (
          <p className="m-0 rounded-2xl border border-dashed border-linha p-5 text-tinta-suave">
            Pergunte qualquer coisa sobre as ideias deste projeto. Sua IA já recebe tudo o que está no projeto, você não precisa copiar nada.
          </p>
        )}
        {messages.map((m) => {
          const me = m.role === "user";
          const text = textOf(m);
          return (
            <div key={m.id} className={`flex flex-col gap-1 ${me ? "items-end" : "items-start"}`}>
              <span className="text-xs font-semibold text-tinta-suave">{me ? "Você" : `Sua IA (${aiLabel})`}</span>
              <div className={`max-w-[620px] rounded-2xl px-4 py-3.5 ${me ? "bg-tinta text-white" : "bg-cartao text-tinta"}`}>
                <p className="m-0 whitespace-pre-line">{text || "…"}</p>
                {!me && text && !(busy && m.id === messages.at(-1)?.id) && (
                  <SuggestionForm projectId={projectId} text={text} ideas={ideas} organizerName={organizerName} />
                )}
              </div>
            </div>
          );
        })}
        {status === "submitted" && <p className="m-0 text-sm text-tinta-suave">Sua IA está lendo o projeto…</p>}
        {error && (
          <p role="alert" className="m-0 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {(() => {
              try {
                return JSON.parse(error.message).error ?? error.message;
              } catch {
                return error.message || "Não foi possível falar com a IA agora.";
              }
            })()}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap gap-2">
          {CHIPS.map((c) => (
            <button key={c} type="button" onClick={() => setDraft(c)} className="rounded-full border-[1.5px] border-[#C9C8D6] bg-cartao px-3 py-2 text-sm">
              {c}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(draft);
          }}
          className="flex items-end gap-2.5"
        >
          <label className="flex flex-1 flex-col gap-1 text-[13px] font-semibold text-tinta-suave">
            Pergunte à sua IA sobre o projeto
            <textarea
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(draft);
                }
              }}
              placeholder="Ex.: o que ainda falta nas ideias?"
              className="w-full resize-none rounded-[14px] border-[1.5px] border-[#C9C8D6] bg-cartao px-3.5 py-3 text-[15px] font-normal text-tinta"
            />
          </label>
          {busy ? (
            <button type="button" onClick={() => stop()} className="h-[52px] rounded-[14px] border-[1.5px] border-tinta px-5 font-semibold">Parar</button>
          ) : (
            <button className="h-[52px] rounded-[14px] bg-tinta px-5 font-semibold text-white">Enviar</button>
          )}
        </form>
      </div>
    </div>
  );
}
