"use client";

import { useActionState, useState } from "react";
import { signInWithPassword, type LoginState } from "./actions";

const input = "h-12 rounded-xl border-[1.5px] border-[#C9C8D6] bg-cartao px-3.5 font-normal outline-none focus:border-tinta";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signInWithPassword, null);
  const [forgot, setForgot] = useState(false);

  return (
    <form action={action} className="flex flex-col gap-3.5">
      <input type="hidden" name="next" value={next} />
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        E-mail
        <input name="email" type="email" required autoComplete="email" className={input} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Senha
        <input name="password" type="password" required autoComplete="current-password" className={input} />
      </label>
      {state && !state.ok && <p role="alert" className="m-0 text-sm text-red-700">{state.message}</p>}
      <button type="submit" disabled={pending} className="min-h-12 rounded-xl bg-tinta font-semibold text-white disabled:opacity-60">
        {pending ? "Entrando…" : "Entrar"}
      </button>
      <button
        type="button"
        aria-expanded={forgot}
        onClick={() => setForgot((v) => !v)}
        className="self-start text-sm font-semibold text-[#3B5BDB] underline"
      >
        Esqueci minha senha
      </button>
      {forgot && (
        <p role="status" className="m-0 rounded-xl bg-fundo p-3 text-sm text-tinta-suave">
          Peça ao administrador do Travessia para redefinir sua senha. Ele cria uma senha provisória para você, e no
          primeiro acesso o app pede que você crie a sua.
        </p>
      )}
      <p className="m-0 text-xs text-tinta-suave">
        Só entra quem foi cadastrado pelo administrador. A sessão continua aberta neste aparelho até você clicar em Sair.
      </p>
    </form>
  );
}
