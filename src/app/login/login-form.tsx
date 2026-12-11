"use client";

import { useActionState } from "react";
import { sendMagicLink, type LoginState } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendMagicLink, null);

  if (state?.ok) {
    return (
      <p role="status" className="rounded-xl bg-aprovado-fundo p-4 text-aprovado">
        {state.message}
      </p>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Seu nome (opcional)</span>
        <input
          name="name"
          autoComplete="name"
          className="h-11 rounded-xl border border-linha bg-cartao px-3 outline-none focus:border-tinta"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">E-mail</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          className="h-11 rounded-xl border border-linha bg-cartao px-3 outline-none focus:border-tinta"
        />
      </label>
      {state && !state.ok && (
        <p role="alert" className="text-sm text-red-700">{state.message}</p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="h-11 rounded-xl bg-tinta font-medium text-white disabled:opacity-60"
      >
        {pending ? "Enviando…" : "Receber link de acesso"}
      </button>
      <p className="text-sm text-tinta-suave">
        Sem senha: você recebe um link por e-mail. Se for seu primeiro acesso, a conta é criada na hora.
      </p>
    </form>
  );
}
