import Link from "next/link";
import { SparkIcon } from "@/components/logo";
import { setContributionStatus } from "@/app/actions";
import type { PendingContribution } from "@/lib/types";

// Coluna âmbar: sugestões da IA. A IA é opcional e nunca adiciona nada sozinha.
export function AiRail({
  projectId,
  suggestions,
  isOrganizer,
  organizer,
  className = "",
}: {
  projectId: string;
  suggestions: PendingContribution[];
  isOrganizer: boolean;
  organizer?: { name: string };
  className?: string;
}) {
  return (
    <aside aria-label="Sugestões da IA" className={`flex flex-col gap-4 bg-[#FBF3DC] px-[22px] py-7 ${className}`}>
      <div className="flex items-center gap-2.5">
        <span className="grid size-[34px] place-items-center rounded-[10px] bg-ia"><SparkIcon /></span>
        <h2 className="m-0 text-[22px] font-bold">Sugestões da IA</h2>
      </div>
      <p className="m-0 text-sm text-[#5C4A12]">
        {isOrganizer
          ? "A IA lê as contribuições e propõe complementos. Nada entra no texto sem a sua aprovação."
          : `A IA propõe, mas só ${organizer?.name ?? "a organizadora"} decide o que entra na ideia.`}
      </p>

      {suggestions.map((s) => (
        <div key={s.id} className="flex flex-col gap-2 rounded-[14px] border-2 border-dashed border-[#D9A21B] bg-cartao p-3.5">
          <span className="text-xs font-semibold text-[#7A5B00]">Sugestão</span>
          <p className="m-0 text-[15px] leading-normal whitespace-pre-wrap">{s.body}</p>
          {isOrganizer ? (
            <div className="flex flex-wrap gap-1.5">
              <form action={setContributionStatus.bind(null, projectId, s.id, "approved")}>
                <button className="min-h-10 rounded-[10px] bg-aprovado px-3 text-sm font-semibold text-white">Aprovar e adicionar</button>
              </form>
              <form action={setContributionStatus.bind(null, projectId, s.id, "discarded")}>
                <button className="min-h-10 rounded-[10px] border-[1.5px] border-[#8A7333] px-3 text-sm font-semibold text-[#4A3B0E]">Descartar</button>
              </form>
            </div>
          ) : (
            <span className="text-[13px] font-semibold text-[#7A5B00]">Aguardando aprovação de {organizer?.name ?? "quem organiza"}</span>
          )}
        </div>
      ))}

      {suggestions.length === 0 && (
        <div className="flex flex-col gap-2.5 rounded-[14px] border-2 border-dashed border-[#E0D3A8] bg-cartao/70 p-3.5">
          <p className="m-0 text-[15px] leading-normal">
            Nenhuma sugestão da IA para esta ideia. A IA é opcional: tudo no Travessia funciona sem ela.
          </p>
          <Link href={`/p/${projectId}/ia`} className="self-start text-sm font-semibold text-[#7A5B00]">
            Conversar com a sua IA sobre o projeto
          </Link>
        </div>
      )}
    </aside>
  );
}
