"use client";

import Link from "next/link";
import { useSelectedLayoutSegments } from "next/navigation";
import { IdeaCard } from "@/components/idea-card";
import type { IdeaSummary, Person } from "@/lib/types";

// Segunda coluna do desktop: as ideias do projeto, com a aberta em destaque.
export function IdeaColumn({
  project,
  ideas,
  people,
}: {
  project: { id: string; name: string; description: string };
  ideas: IdeaSummary[];
  people: Record<string, Person>;
}) {
  const segments = useSelectedLayoutSegments();
  const activeId = segments[0] === "i" ? segments[1] : undefined;
  return (
    <section
      aria-label="Ideias do projeto"
      className="sticky top-0 hidden h-dvh w-[320px] shrink-0 flex-col gap-4 overflow-y-auto border-r border-linha px-5 py-7 lg:flex"
    >
      <div>
        <h2 className="m-0 text-[26px] leading-tight font-bold">
          <Link href={`/p/${project.id}`} className="text-tinta no-underline hover:underline">
            {project.name}
          </Link>
        </h2>
        {project.description && <p className="mt-1.5 text-sm text-tinta-suave">{project.description}</p>}
      </div>
      <Link
        href={`/p/${project.id}/nova`}
        className="rounded-xl bg-botao px-4 py-3 text-[15px] font-semibold text-sobre-botao no-underline"
      >
        + Registrar nova ideia
      </Link>
      {ideas.map((idea) => (
        <IdeaCard key={idea.id} idea={idea} projectId={project.id} people={people} active={idea.id === activeId} />
      ))}
      {ideas.length === 0 && (
        <p className="rounded-[14px] border border-dashed border-linha p-4 text-sm text-tinta-suave">
          Nenhuma ideia ainda. Registre a primeira.
        </p>
      )}
    </section>
  );
}
