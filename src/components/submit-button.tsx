"use client";

import { useFormStatus } from "react-dom";

// Botão de enviar que trava enquanto o formulário está sendo salvo.
// Evita que dois cliques seguidos criem o mesmo item duas vezes.
export function SubmitButton({
  children,
  pendingLabel = "Salvando…",
  className = "",
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={`${className} disabled:cursor-wait disabled:opacity-60`}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
