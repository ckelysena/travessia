import Link from "next/link";
import { plural } from "@/lib/format";
import type { ProjectLink } from "@/lib/types";

// Lista de projetos (tela inicial e dentro de uma pasta). Cada projeto abre com tudo o que tem.
export function ProjectList({ projects, empty }: { projects: ProjectLink[]; empty?: string }) {
  return (
    <ul className="m-0 grid list-none gap-2.5 p-0">
      {projects.map((p) => (
        <li key={p.id}>
          <Link href={`/p/${p.id}`} className="flex items-center justify-between gap-3 rounded-2xl bg-cartao px-4 py-4 text-tinta no-underline hover:ring-2 hover:ring-tinta">
            <strong className="font-display text-xl">{p.name}</strong>
            <span className="shrink-0 text-sm text-tinta-suave">{plural(p.ideas, "ideia", "ideias")}</span>
          </Link>
        </li>
      ))}
      {projects.length === 0 && empty && (
        <li className="rounded-2xl border border-dashed border-linha p-5 text-tinta-suave">{empty}</li>
      )}
    </ul>
  );
}

export function FolderIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  );
}
