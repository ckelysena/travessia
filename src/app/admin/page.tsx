import { Avatar } from "@/components/avatar";
import { Sidebar } from "@/components/sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { MobileTop } from "@/components/mobile-top";
import { getAdminData, requireAdmin } from "@/lib/admin";
import { getMyProjects } from "@/lib/data";
import { shortDate } from "@/lib/format";
import { addToProject, removeFromProject, setAdmin, setProjectRole, unbanUser } from "./actions";
import { CreateUserForm, DeleteUserForm, ResetPasswordForm } from "./forms";

const ROLE = { organizer: "Organizador", member: "Colaborador" } as const;

export default async function AdminPage() {
  const me = await requireAdmin();
  const [{ users, projects }, myProjects] = await Promise.all([getAdminData(), getMyProjects()]);
  const select = "h-10 rounded-[10px] border-[1.5px] border-campo bg-cartao px-2 text-sm";
  const small = "min-h-10 rounded-[10px] px-3 text-sm font-semibold";

  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar projects={myProjects} me={me} isAdmin />
      <div className="min-w-0 flex-1 pb-24 lg:pb-0">
        <MobileTop me={me} isAdmin />
        <main className="flex max-w-[900px] flex-col gap-5 px-5 pt-6 pb-10 lg:px-8 lg:pt-7">
          <div>
            <h1 className="m-0 text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[44px]">Administração</h1>
            <p className="mt-1.5 text-tinta-suave">
              Cadastre pessoas, defina quem organiza e quem colabora em cada projeto (pode haver mais de um organizador), redefina senhas e inclua ou exclua usuários.
            </p>
          </div>

          <CreateUserForm projects={projects} />

          <section aria-label="Usuários" className="flex flex-col gap-3">
            <h2 className="m-0 text-xl font-bold">Usuários ({users.length})</h2>
            {users.map((u) => {
              const outside = projects.filter((p) => !u.memberships.some((m) => m.projectId === p.id));
              return (
                <article key={u.id} className={`flex flex-col gap-3 rounded-[18px] bg-cartao p-4 ${u.banned ? "opacity-70" : ""}`}>
                  <div className="flex flex-wrap items-center gap-3">
                    <Avatar initials={u.initials} color={u.color} />
                    <div className="min-w-0 flex-1">
                      <strong className="block">{u.name}</strong>
                      <span className="block truncate text-sm text-tinta-suave">{u.email}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {u.isAdmin && <span className="rounded-full bg-azul-fundo px-2.5 py-1 font-semibold text-azul-tinta">Administrador</span>}
                      {u.banned && <span className="rounded-full bg-erro-fundo px-2.5 py-1 font-semibold text-erro">Acesso bloqueado</span>}
                      <span className="text-tinta-suave">{u.lastSignIn ? `Último acesso em ${shortDate(u.lastSignIn)}` : "Ainda não entrou"}</span>
                    </div>
                  </div>

                  <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {u.memberships.map((m) => (
                      <li key={m.projectId} className="flex flex-wrap items-center gap-2 rounded-xl bg-fundo px-3 py-2">
                        <span className="min-w-0 flex-1 text-sm font-semibold">{m.projectName}</span>
                        <form key={m.role} action={setProjectRole.bind(null, m.projectId, u.id)} className="flex items-center gap-1.5">
                          <label className="sr-only" htmlFor={`r-${u.id}-${m.projectId}`}>Papel em {m.projectName}</label>
                          <select id={`r-${u.id}-${m.projectId}`} name="role" defaultValue={m.role} className={select}>
                            <option value="member">{ROLE.member}</option>
                            <option value="organizer">{ROLE.organizer}</option>
                          </select>
                          <button className={`${small} border-[1.5px] border-tinta`}>Salvar</button>
                        </form>
                        {m.role === "organizer" && m.organizers <= 1 ? (
                          <span className="text-xs text-tinta-suave">Único organizador: defina outro antes de tirar</span>
                        ) : (
                          <form action={removeFromProject.bind(null, m.projectId, u.id)}>
                            <button className={`${small} text-erro hover:bg-erro-fundo`}>Remover do projeto</button>
                          </form>
                        )}
                      </li>
                    ))}
                    {u.memberships.length === 0 && <li className="text-sm text-tinta-suave">Não participa de nenhum projeto.</li>}
                  </ul>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    {outside.length > 0 && !u.banned && (
                      <form action={addToProject.bind(null, u.id)} className="flex flex-wrap items-center gap-1.5">
                        <label className="sr-only" htmlFor={`p-${u.id}`}>Projeto</label>
                        <select id={`p-${u.id}`} name="projectId" className={select}>
                          {outside.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                        <label className="sr-only" htmlFor={`pr-${u.id}`}>Papel</label>
                        <select id={`pr-${u.id}`} name="role" defaultValue="member" className={select}>
                          <option value="member">{ROLE.member}</option>
                          <option value="organizer">{ROLE.organizer}</option>
                        </select>
                        <button className={`${small} bg-botao text-sobre-botao`}>Incluir no projeto</button>
                      </form>
                    )}
                    {u.id !== me.id && !u.banned && (
                      <form action={setAdmin.bind(null, u.id, !u.isAdmin)}>
                        <button className={`${small} text-azul-tinta hover:bg-azul-fundo`}>
                          {u.isAdmin ? "Tirar administração" : "Tornar administrador"}
                        </button>
                      </form>
                    )}
                    {u.banned && (
                      <form action={unbanUser.bind(null, u.id)}>
                        <button className={`${small} border-[1.5px] border-tinta`}>Liberar acesso</button>
                      </form>
                    )}
                  </div>
                  {!u.banned && (
                    <div className="flex flex-col gap-2">
                      <ResetPasswordForm userId={u.id} name={u.name} />
                      {u.id !== me.id && <DeleteUserForm userId={u.id} name={u.name} />}
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
