"use client";

import { useActionState, useState } from "react";
import { sendMagicLink, signInWithPassword, type LoginState } from "./actions";

const input = "h-12 rounded-xl border-[1.5px] border-[#C9C8D6] bg-cartao px-3.5 font-normal outline-none focus:border-tinta";

export function LoginForm({ next }: { next: string }) {
  const [mode, setMode] = useState<"senha" | "link">("senha");
  const [linkState, linkAction, linkPending] = useActionState<LoginState, FormData>(sendMagicLink, null);
  const [pwState, pwAction, pwPending] = useActionState<LoginState, FormData>(signInWithPassword, null);

  const tab = (m: "senha" | "link", label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === m}
      onClick={() => setMode(m)}
      className={`min-h-10 rounded-[9px] text-sm font-semibold ${mode === m ? "bg-tinta text-white" : "text-tinta"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Como entrar" className="grid grid-cols-2 gap-1 rounded-xl bg-[#E1E0EA] p-1">
        {tab("senha", "Com senha")}
        {tab("link", "Link por e-mail")}
      </div>

      {mode === "senha" ? (
        <form action={pwAction} className="flex flex-col gap-3.5">
          <input type="hidden" name="next" value={next} />
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            E-mail
            <input name="email" type="email" required autoComplete="email" className={input} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Senha
            <input name="password" type="password" required autoComplete="current-password" className={input} />
          </label>
          {pwState && !pwState.ok && <p role="alert" className="m-0 text-sm text-red-700">{pwState.message}</p>}
          <button type="submit" disabled={pwPending} className="min-h-12 rounded-xl bg-tinta font-semibold text-white disabled:opacity-60">
            {pwPending ? "Entrando…" : "Entrar"}
          </button>
          <p className="m-0 text-sm text-tinta-suave">
            Primeiro acesso ou esqueceu a senha? Use{" "}
            <button type="button" onClick={() => setMode("link")} className="font-semibold text-[#3B5BDB] underline">
              o link por e-mail
            </button>{" "}
            e depois crie sua senha em Minha conta.
          </p>
        </form>
      ) : linkState?.ok ? (
        <p role="status" className="m-0 rounded-xl bg-aprovado-fundo p-4 text-aprovado">{linkState.message}</p>
      ) : (
        <form action={linkAction} className="flex flex-col gap-3.5">
          <input type="hidden" name="next" value={next} />
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Seu nome (opcional)
            <input name="name" autoComplete="name" className={input} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            E-mail
            <input name="email" type="email" required autoComplete="email" className={input} />
          </label>
          {linkState && !linkState.ok && <p role="alert" className="m-0 text-sm text-red-700">{linkState.message}</p>}
          <button type="submit" disabled={linkPending} className="min-h-12 rounded-xl bg-tinta font-semibold text-white disabled:opacity-60">
            {linkPending ? "Enviando…" : "Receber link de acesso"}
          </button>
          <p className="m-0 text-sm text-tinta-suave">Você recebe um link por e-mail. Depois de entrar, a sessão continua aberta neste aparelho até você clicar em Sair.</p>
        </form>
      )}
    </div>
  );
}
