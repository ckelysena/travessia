"use client";

import { useActionState } from "react";
import { updateName, updatePassword, type AccountState } from "./actions";

const input = "h-12 rounded-xl border-[1.5px] border-[#C9C8D6] bg-cartao px-3.5 font-normal";

function Feedback({ state }: { state: AccountState }) {
  if (!state) return null;
  return (
    <p role={state.ok ? "status" : "alert"} className={`m-0 text-sm ${state.ok ? "text-aprovado" : "text-red-700"}`}>
      {state.message}
    </p>
  );
}

export function NameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState<AccountState, FormData>(updateName, null);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-[18px] bg-cartao p-5">
      <h2 className="m-0 text-xl font-bold">Seu nome</h2>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Como as pessoas veem você
        <input name="name" defaultValue={name} required maxLength={80} className={input} />
      </label>
      <Feedback state={state} />
      <button disabled={pending} className="min-h-11 self-start rounded-xl bg-tinta px-5 font-semibold text-white disabled:opacity-60">Salvar nome</button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<AccountState, FormData>(updatePassword, null);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-[18px] bg-cartao p-5">
      <h2 className="m-0 text-xl font-bold">Senha</h2>
      <p className="m-0 text-sm text-tinta-suave">Crie ou troque sua senha para entrar sem precisar do link por e-mail.</p>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Nova senha (mínimo 8 caracteres)
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className={input} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Repita a nova senha
        <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={input} />
      </label>
      <Feedback state={state} />
      <button disabled={pending} className="min-h-11 self-start rounded-xl bg-tinta px-5 font-semibold text-white disabled:opacity-60">Salvar senha</button>
    </form>
  );
}
