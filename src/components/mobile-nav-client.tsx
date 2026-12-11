"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChatIcon } from "@/components/logo";

const icons = {
  projetos: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M3 9h18" /></svg>
  ),
  ideias: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" /></svg>
  ),
  aprovar: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m5 12 4 4 10-10" /></svg>
  ),
  atividades: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="3" /><circle cx="17" cy="10" r="2.5" /><path d="M3 19c.6-3 2.6-5 5-5s4.4 2 5 5M14 19c.4-2 1.6-3.5 3-3.5s2.6 1.5 3 3.5" /></svg>
  ),
  ia: <ChatIcon size={22} />,
};

// Barra inferior do celular. Atividades fica sempre (menu principal);
// Ferramentas é aberta pelo cartão na página do projeto.
export function MobileNavClient({ projectId, pending, incoming }: { projectId?: string; pending?: number; incoming?: number }) {
  const path = usePathname();
  const items = [
    { key: "projetos", label: "Projetos", href: "/", on: path === "/" },
    ...(projectId
      ? [{ key: "ideias", label: "Ideias", href: `/p/${projectId}`, on: path === `/p/${projectId}` || path.startsWith(`/p/${projectId}/i/`) || path.endsWith("/nova") }]
      : []),
    { key: "atividades", label: "Atividades", href: "/atividades", on: path.startsWith("/atividades"), badge: incoming, badgeBlue: true },
    ...(projectId
      ? [{ key: "aprovar", label: "Aprovações", href: `/p/${projectId}/aprovar`, on: path.endsWith("/aprovar"), badge: pending }]
      : []),
    { key: "ia", label: "Minha IA", href: projectId ? `/p/${projectId}/ia` : "/minha-ia", on: path.endsWith("/ia") || path === "/minha-ia" },
  ] as { key: keyof typeof icons; label: string; href: string; on: boolean; badge?: number; badgeBlue?: boolean }[];

  return (
    <nav
      aria-label="Navegação"
      className="fixed inset-x-0 bottom-0 z-20 grid h-[76px] border-t border-linha bg-cartao pb-[env(safe-area-inset-bottom)] text-xs font-semibold lg:hidden"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((it) => (
        <Link
          key={it.key}
          href={it.href}
          aria-current={it.on ? "page" : undefined}
          className={`relative flex flex-col items-center justify-center gap-1 no-underline ${it.on ? "text-azul" : "text-tinta"}`}
        >
          {icons[it.key]}
          {it.label}
          {!!it.badge && (
            <span className={`absolute top-2.5 left-[54%] grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[11px] ${it.badgeBlue ? "bg-azul text-sobre-botao" : "bg-ia text-sobre-ia"}`}>
              {it.badge}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

