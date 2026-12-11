"use client";

import { useActionState } from "react";
import { createUser, deleteUser, resetPassword, type AdminState } from "./actions";

const input = "h-11 rounded-xl border-[1.5px] border-campo bg-cartao px-3 font-normal";

function Feedback({ state }: { state: AdminState }) {
  if (!state) return null;
  return (
    <p role={state.ok ? "status" : "alert"} className={`m-0 rounded-xl p-3 text-sm ${state.ok ? "bg-aprovado-fundo text-aprovado-tinta" : "bg-erro-fundo text-erro"}`}>
      {state.message}
    </p>
  );
}

export function CreateUserForm({ projects }: { projects: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(createUser, null);
  return (
    <form action={action} className="flex flex-col gap-3.5 rounded-[18px] bg-cartao p-5">
      <h2 className="m-0 text-xl font-bold">Cadastrar pessoa</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Nome
          <input name="name" required maxLength={80} className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          E-mail
          <input name="email" type="email" required className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">
          Senha provisória (mínimo 8 caracteres)
          <input name="password" type="text" required minLength={8} autoComplete="off" className={input} />
          <span className="text-xs font-normal text-tinta-suave">No primeiro acesso, o app pede que a pessoa crie a própria senha.</span>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Projeto (opcional)
          <select name="projectId" defaultValue="" className={input}>
            <option value="">Nenhum por enquanto</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Papel no projeto
          <select name="role" defaultValue="member" className={input}>
            <option value="member">Colaborador</option>
            <option value="organizer">Organizador</option>
          </select>
        </label>
      </div>
      <Feedback state={state} />
      <button disabled={pending} className="min-h-11 self-start rounded-xl bg-botao px-5 font-semibold text-sobre-botao disabled:opacity-60">
        {pending ? "Cadastrando…" : "Cadastrar"}
      </button>
    </form>
  );
}

export function DeleteUserForm({ userId, name }: { userId: string; name: string }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(deleteUser, null);
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-semibold text-erro">Excluir do sistema</summary>
      <form action={action} className="mt-2 flex flex-col gap-2 rounded-xl bg-erro-fundo p-3">
        <input type="hidden" name="userId" value={userId} />
        <p className="m-0 text-erro">
          {name} perde o acesso ao Travessia. Se já escreveu ideias ou contribuições, o nome continua no histórico.
        </p>
        <Feedback state={state} />
        <button disabled={pending} className="min-h-10 self-start rounded-[10px] bg-erro-forte px-4 font-semibold text-white disabled:opacity-60">
          Confirmar exclusão
        </button>
      </form>
    </details>
  );
}

export function ResetPasswordForm({ userId, name }: { userId: string; name: string }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(resetPassword, null);
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-semibold text-azul-tinta">Redefinir senha</summary>
      <form action={action} className="mt-2 flex flex-col gap-2 rounded-xl bg-fundo p-3">
        <input type="hidden" name="userId" value={userId} />
        <label className="flex flex-col gap-1.5 font-semibold">
          Nova senha provisória para {name} (mínimo 8 caracteres)
          <input name="password" type="text" required minLength={8} autoComplete="off" className={input} />
        </label>
        <p className="m-0 text-tinta-suave">No próximo acesso, o app pede que a pessoa crie a própria senha.</p>
        <Feedback state={state} />
        <button disabled={pending} className="min-h-10 self-start rounded-[10px] bg-botao px-4 font-semibold text-sobre-botao disabled:opacity-60">
          {pending ? "Salvando…" : "Definir senha provisória"}
        </button>
      </form>
    </details>
  );
}
