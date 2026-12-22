import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { ChatIcon, ClipIcon, ToolIcon, Logo } from "@/components/logo";
import { signOut } from "@/app/login/actions";
import { ThemeToggle } from "@/components/theme";
import type { ProjectLink } from "@/lib/types";
import { getFolders, getIncomingTasks, getTrashCount } from "@/lib/data";
import { FolderIcon } from "@/components/project-list";

type Props = {
  projects: ProjectLink[];
  activeProjectId?: string;
  me: { name: string; initials: string; color: string; roleLabel?: string };
  pendingTotal?: number;
  isAdmin?: boolean;
  active?: "atividades" | "lixeira";
};

// Coluna escura do desktop: projetos, IA, fila de aprovação e quem está logado.
export function Sidebar({ projects, activeProjectId, me, pendingTotal, isAdmin, active }: Props) {
  return (
    <nav
      aria-label="Menu principal"
      className="sticky top-0 hidden h-dvh w-[232px] shrink-0 flex-col gap-7 overflow-y-auto bg-painel px-5 py-7 text-[#E6E5EE] lg:flex"
    >
      <Link href="/" aria-label="TravessIA, início" className="text-inherit no-underline">
        <Logo ink="#E6E5EE" accent="#F0B429" />
      </Link>

      <ActivitiesLink on={active === "atividades"} />

      <ProjectsNav projects={projects} activeProjectId={activeProjectId} />

      {activeProjectId && (
        <Link
          href={`/p/${activeProjectId}/ferramentas`}
          className="flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 font-semibold text-[#D6D4E3] no-underline hover:bg-[#25233A] hover:text-white"
        >
          <ToolIcon />
          Ferramentas
        </Link>
      )}
      {activeProjectId && (
        <Link
          href={`/p/${activeProjectId}/anexos`}
          className="-mt-6 flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 font-semibold text-[#D6D4E3] no-underline hover:bg-[#25233A] hover:text-white"
        >
          <ClipIcon />
          Anexos
        </Link>
      )}

      {activeProjectId && (
        <div className="flex flex-col gap-1">
          <p className="mb-1.5 text-[13px] text-[#A9A7BD]">Sua IA</p>
          <Link
            href={`/p/${activeProjectId}/ia`}
            className="flex items-center gap-2.5 rounded-[10px] border-[1.5px] border-[#57557A] px-3 py-2.5 font-semibold text-white no-underline hover:bg-[#25233A]"
          >
            <ChatIcon stroke="#F0B429" />
            Conversar sobre o projeto
          </Link>
          <Link href="/minha-ia" className="px-3 py-2 text-sm text-[#D6D4E3] no-underline hover:text-white">
            Minha IA (opcional)
          </Link>
        </div>
      )}

      {activeProjectId && (
        <Link
          href={`/p/${activeProjectId}/aprovar`}
          className="flex items-center justify-between rounded-xl bg-ia p-3 font-bold text-sobre-ia no-underline"
        >
          Fila de aprovação
          <span className="grid h-[26px] min-w-[26px] place-items-center rounded-full bg-painel px-1.5 text-[13px] text-ia">
            {pendingTotal ?? 0}
          </span>
        </Link>
      )}

      <div className="mt-auto flex flex-col gap-1 text-sm">
        <TrashLink on={active === "lixeira"} />
        {isAdmin && (
          <Link href="/admin" className="rounded-[10px] px-3 py-2 text-[#D6D4E3] no-underline hover:bg-[#25233A] hover:text-white">
            Administração
          </Link>
        )}
        <Link href="/conta" className="rounded-[10px] px-3 py-2 text-[#D6D4E3] no-underline hover:bg-[#25233A] hover:text-white">
          Minha conta
        </Link>
        <ThemeToggle className="rounded-[10px] px-3 py-2 text-left text-[#D6D4E3] hover:bg-[#25233A] hover:text-white" />
      </div>

      <div className="flex items-center gap-2.5 text-sm">
        <Avatar initials={me.initials} color={me.color} />
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <strong className="truncate">{me.name}</strong>
          {me.roleLabel && <span className="text-[#A9A7BD]">{me.roleLabel}</span>}
        </span>
        <form action={signOut}>
          <button className="rounded-md px-2 py-1 text-xs text-[#A9A7BD] hover:bg-[#2E2C45] hover:text-white">Sair</button>
        </form>
      </div>
    </nav>
  );
}

export function PeopleIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="8" r="3" />
      <circle cx="17" cy="10" r="2.5" />
      <path d="M3 19c.6-3 2.6-5 5-5s4.4 2 5 5M14 19c.4-2 1.6-3.5 3-3.5s2.6 1.5 3 3.5" />
    </svg>
  );
}

// Atividades fica no menu principal, acima dos projetos. O selo conta os pedidos que esperam você.
// Projetos agrupados por pasta (Brainstorm, TRAVESSIA...). O nome da pasta leva até ela.
async function ProjectsNav({ projects, activeProjectId }: { projects: ProjectLink[]; activeProjectId?: string }) {
  const folders = await getFolders();
  const loose = projects.filter((p) => !folders.some((f) => f.id === p.folderId));
  const groups = [
    ...folders.map((f) => ({ key: f.id, folder: f as { id: string; name: string } | null, items: projects.filter((p) => p.folderId === f.id) })),
    ...(loose.length || !folders.length ? [{ key: "soltos", folder: null, items: loose }] : []),
  ];
  // "+ Novo projeto" abre o formulário na pasta do projeto aberto (ou na primeira pasta).
  const current = folders.find((f) => f.id === projects.find((p) => p.id === activeProjectId)?.folderId) ?? folders[0];
  return (
    <div className="flex flex-col gap-1">
      {groups.map((g, i) => (
        <div key={g.key} className={`flex flex-col gap-1 ${i > 0 ? "mt-3" : ""}`}>
          {g.folder ? (
            <Link href={`/pasta/${g.folder.id}`} className="mb-1.5 flex items-center gap-1.5 text-[13px] text-[#A9A7BD] no-underline hover:text-white">
              <FolderIcon size={14} />
              {g.folder.name}
            </Link>
          ) : (
            <p className="mb-1.5 text-[13px] text-[#A9A7BD]">Seus projetos</p>
          )}
          {g.items.map((p) => {
            const on = p.id === activeProjectId;
            return (
              <Link
                key={p.id}
                href={`/p/${p.id}`}
                aria-current={on ? "page" : undefined}
                className={`flex justify-between gap-2 rounded-[10px] px-3 py-2.5 no-underline ${
                  on ? "bg-[#2E2C45] font-semibold text-white" : "text-[#D6D4E3] hover:bg-[#25233A]"
                }`}
              >
                <span className="truncate">{p.name}</span>
                <span className={on ? "font-medium text-[#C9C7DA]" : "text-[#A9A7BD]"}>{p.ideas}</span>
              </Link>
            );
          })}
          {g.folder && g.items.length === 0 && <p className="m-0 px-3 py-1 text-sm text-[#A9A7BD]">Nenhum projeto ainda</p>}
        </div>
      ))}
      <Link
        href={current ? `/pasta/${current.id}#novo-projeto` : "/#novo-projeto"}
        className="mt-1.5 rounded-[10px] border-[1.5px] border-dashed border-[#57557A] px-3 py-2.5 text-[#D6D4E3] no-underline hover:bg-[#25233A]"
      >
        + Novo projeto
      </Link>
    </div>
  );
}

async function ActivitiesLink({ on }: { on: boolean }) {
  const incoming = await getIncomingTasks();
  return (
    <Link
      href="/atividades"
      aria-current={on ? "page" : undefined}
      className={`-mt-2 flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 font-semibold no-underline ${
        on ? "bg-[#2E2C45] text-white" : "text-[#D6D4E3] hover:bg-[#25233A] hover:text-white"
      }`}
    >
      <PeopleIcon />
      Atividades
      {incoming > 0 && (
        <span className="ml-auto grid h-[22px] min-w-[22px] place-items-center rounded-full bg-[#93A8F6] px-1.5 text-xs text-[#14131E]" aria-label={`${incoming} pedido(s) para você`}>
          {incoming}
        </span>
      )}
    </Link>
  );
}

// Lixeira: projetos excluídos, guardados para restaurar. Só aparece quando há algum.
async function TrashLink({ on }: { on: boolean }) {
  const count = await getTrashCount();
  if (count === 0 && !on) return null;
  return (
    <Link
      href="/lixeira"
      aria-current={on ? "page" : undefined}
      className={`flex items-center justify-between rounded-[10px] px-3 py-2 no-underline hover:bg-[#25233A] hover:text-white ${on ? "bg-[#2E2C45] font-semibold text-white" : "text-[#D6D4E3]"}`}
    >
      Lixeira
      <span className="text-[#A9A7BD]">{count}</span>
    </Link>
  );
}
