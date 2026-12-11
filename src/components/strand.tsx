import type { StrandPart } from "@/lib/types";

// Faixa de autoria: cada cor é uma pessoa, a largura é quanto ela escreveu.
export function Strand({ parts }: { parts: StrandPart[] }) {
  return (
    <span className="flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
      {parts.map((p, i) => (
        <span key={i} style={{ flex: `${p.weight} 1 0`, background: p.color }} />
      ))}
    </span>
  );
}
