"use client";

import { useActionState, useState } from "react";
import { PROVIDERS, type ProviderId } from "@/lib/ai-providers";
import { saveAiKey, type AiKeyState } from "./actions";

const field = "h-12 rounded-xl border-[1.5px] border-[#C9C8D6] bg-cartao px-3 text-[15px] font-medium";

export function AiKeyForm({ current }: { current?: { provider: ProviderId; model: string } }) {
  const [provider, setProvider] = useState<ProviderId>(current?.provider ?? "google");
  const [show, setShow] = useState(false);
  const [state, action, pending] = useActionState<AiKeyState, FormData>(saveAiKey, null);
  const info = PROVIDERS.find((p) => p.id === provider)!;

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-sm font-semibold">Serviço</legend>
        {[
          { title: "Gratuitas", list: PROVIDERS.filter((p) => p.free) },
          { title: "Pagas (se você já tem conta)", list: PROVIDERS.filter((p) => !p.free) },
        ].map((g) => (
        <div key={g.title} className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-tinta-suave">{g.title}</span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {g.list.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={provider === p.id}
              onClick={() => setProvider(p.id)}
              className={`flex min-h-14 flex-col items-center justify-center rounded-xl border-[1.5px] px-2 text-sm font-semibold ${
                provider === p.id ? "border-tinta bg-tinta text-white" : "border-[#C9C8D6] bg-cartao text-tinta"
              }`}
            >
              {p.label}
              <span className={`text-xs font-normal ${provider === p.id ? "text-[#C9C7DA]" : "text-tinta-suave"}`}>{p.company}</span>
            </button>
          ))}
        </div>
        </div>
        ))}
      </fieldset>

      <section aria-label={`Como pegar a chave do ${info.label}`} className="flex flex-col gap-2 rounded-[14px] bg-cartao p-4 text-sm">
        <strong className="text-[15px]">Como conseguir a chave ({info.label})</strong>
        <p className={`m-0 rounded-[10px] p-2.5 ${info.free ? "bg-[#FBF3DC] text-[#4A3B0E]" : "bg-fundo text-tinta"}`}>
          <strong>{info.free ? "Grátis, com limites. " : "Pago. "}</strong>
          {info.note}
        </p>
        <ol className="m-0 flex flex-col gap-1.5 list-decimal pl-5 marker:font-semibold">
          {info.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
          <a href={info.keyUrl} target="_blank" rel="noopener noreferrer" className="font-semibold">Abrir página de chaves ↗</a>
          <a href={info.billingUrl} target="_blank" rel="noopener noreferrer" className="font-semibold">{info.billingLabel} ↗</a>
        </div>
      </section>

      <form action={action} className="flex flex-col gap-3.5" autoComplete="off">
        <input type="hidden" name="provider" value={provider} />
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Chave de API
          <span className="flex gap-1.5">
            <input
              name="apiKey"
              type={show ? "text" : "password"}
              required
              spellCheck={false}
              autoComplete="off"
              placeholder={info.keyHint}
              className={`${field} min-w-0 flex-1`}
            />
            <button type="button" onClick={() => setShow(!show)} className="h-12 rounded-xl border-[1.5px] border-[#C9C8D6] bg-cartao px-3 text-sm font-semibold">
              {show ? "Ocultar" : "Mostrar"}
            </button>
          </span>
          <span className="text-[13px] font-normal text-tinta-suave">
            {current ? "Para trocar, cole uma chave nova. A atual continua valendo até o teste da nova dar certo." : "Crie a chave no site do serviço e cole aqui."}
          </span>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Modelo
          <select key={provider} name="model" defaultValue={current?.provider === provider ? current.model : info.models[0].id} className={field}>
            {info.models.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </label>
        <button disabled={pending} className="min-h-[50px] rounded-[14px] bg-tinta text-[15px] font-bold text-white disabled:opacity-60">
          {pending ? "Testando a chave…" : "Testar e salvar"}
        </button>
        {state && (
          <p role={state.ok ? "status" : "alert"} className={`m-0 flex items-center gap-2 text-sm font-semibold ${state.ok ? "text-aprovado" : "text-red-700"}`}>
            {state.ok && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="m5 12 4 4 10-10" /></svg>
            )}
            {state.message}
          </p>
        )}
      </form>
    </div>
  );
}
