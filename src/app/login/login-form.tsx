"use client";

import { useActionState, useState } from "react";
import { signInWithPassword, type LoginState } from "./actions";

const input =
  "h-12 rounded-xl border-[1.5px] border-campo bg-fundo px-3.5 font-normal text-tinta outline-none transition-colors focus:border-tinta focus:bg-cartao";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signInWithPassword, null);
  const [forgot, setForgot] = useState(false);
  const [show, setShow] = useState(false);

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        E-mail
        <input name="email" type="email" required autoComplete="email" className={input} />
      </label>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="senha" className="text-sm font-semibold">Senha</label>
        <div className="relative">
          <input
            id="senha"
            name="password"
            type={show ? "text" : "password"}
            required
            autoComplete="current-password"
            className={`${input} w-full pr-20`}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-pressed={show}
            className="absolute top-1/2 right-2 min-h-9 -translate-y-1/2 rounded-lg px-2.5 text-sm font-semibold text-tinta-suave hover:text-tinta"
          >
            {show ? "Ocultar" : "Mostrar"}
          </button>
        </div>
      </div>
      {state && !state.ok && (
        <p role="alert" className="m-0 rounded-xl bg-erro-fundo p-3 text-sm text-erro">
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="mt-1 min-h-[52px] rounded-[14px] bg-botao text-[16px] font-bold text-sobre-botao transition-transform active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
      <button
        type="button"
        aria-expanded={forgot}
        onClick={() => setForgot((v) => !v)}
        className="self-start text-sm font-semibold text-azul underline underline-offset-2"
      >
        Esqueci minha senha
      </button>
      {forgot && (
        <p role="status" className="m-0 rounded-xl bg-fundo p-3 text-sm text-tinta-suave">
          Peça ao administrador do TravessIA para redefinir sua senha. Ele cria uma senha provisória para você, e no
          primeiro acesso o app pede que você crie a sua.
        </p>
      )}
      <p className="m-0 border-t border-linha pt-4 text-xs text-tinta-suave">
        Só entra quem foi cadastrado pelo administrador. A sessão continua aberta neste aparelho até você clicar em Sair.
      </p>
    </form>
  );
}
