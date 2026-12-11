import Link from "next/link";
import { SparkIcon } from "@/components/logo";

// Mostrado quando a pessoa ainda não conectou uma IA. A IA é sempre opcional.
export function AiInvite({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-[18px] border-2 border-dashed border-ia-borda bg-ia-fundo p-5">
      <span className="grid size-[38px] place-items-center rounded-[11px] bg-ia"><SparkIcon size={20} /></span>
      <h2 className="m-0 text-[22px] font-bold">{title}</h2>
      <p className="m-0 text-ia-tinta">{text}</p>
      <p className="m-0 text-sm text-ia-tinta">
        É opcional: ideias, contribuições, aprovações e histórico funcionam por completo sem IA.
      </p>
      <Link href="/minha-ia" className="mt-1 grid min-h-11 place-items-center self-start rounded-xl bg-botao px-5 font-semibold text-sobre-botao no-underline">
        Configurar Minha IA
      </Link>
    </div>
  );
}
