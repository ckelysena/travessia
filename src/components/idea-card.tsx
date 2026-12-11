import Link from "next/link";
import { Strand } from "@/components/strand";
import { plural, STATUS_LABEL } from "@/lib/format";
import type { IdeaSummary, Person } from "@/lib/types";

export function statusColor(status: IdeaSummary["status"]) {
  return status === "approved" ? "text-aprovado-tinta" : status === "pending" ? "text-ia-tinta" : "text-tinta-suave";
}

export function IdeaCard({
  idea,
  projectId,
  people,
  active,
  variant = "column",
}: {
  idea: IdeaSummary;
  projectId: string;
  people: Record<string, Person>;
  active?: boolean;
  variant?: "column" | "mobile";
}) {
  const author = idea.origin === "ai" ? "Sugestão da IA" : people[idea.authorId]?.name ?? "Alguém";
  const pending = idea.status === "pending";
  const base =
    variant === "mobile"
      ? "rounded-2xl bg-cartao px-4 py-3.5"
      : active
        ? "rounded-[14px] bg-cartao p-3.5 ring-2 ring-tinta"
        : "rounded-[14px] bg-sutil-claro p-3.5 hover:bg-cartao";
  return (
    <Link
      href={`/p/${projectId}/i/${idea.id}`}
      aria-current={active ? "page" : undefined}
      className={`flex flex-col gap-2 text-tinta no-underline ${base} ${pending ? "outline-2 -outline-offset-2 outline-dashed outline-ia-borda" : ""}`}
    >
      <strong className={`leading-snug ${variant === "mobile" ? "text-base" : "text-[15px]"}`}>{idea.title}</strong>
      {variant === "mobile" && <Strand parts={idea.strand} />}
      <span className="flex justify-between gap-2 text-[13px] text-tinta-suave">
        <span className="truncate">{variant === "mobile" ? `Criada por ${author}` : author}</span>
        <span className={`shrink-0 font-semibold ${statusColor(idea.status)}`}>{STATUS_LABEL[idea.status]}</span>
      </span>
      {variant === "column" && (
        <>
          <Strand parts={idea.strand} />
          <span className="text-[13px] text-tinta-suave">
            {idea.contributions === 0 ? "Nenhuma contribuição ainda" : plural(idea.contributions, "contribuição", "contribuições")}
          </span>
        </>
      )}
    </Link>
  );
}
