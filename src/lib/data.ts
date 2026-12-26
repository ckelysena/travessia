import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { initials } from "@/lib/format";
import type {
  HistoryEntry,
  IdeaDetail,
  IdeaSummary,
  ItemOrigin,
  ItemStatus,
  Paragraph,
  PendingContribution,
  PendingIdea,
  Person,
  ProjectContext,
  ProjectLink,
  Folder,
} from "@/lib/types";

export type { ItemStatus, ItemOrigin } from "@/lib/types";

// Modo de demonstração, só em desenvolvimento, para ver as telas sem banco.
export const MOCK = process.env.TRAVESSIA_MOCK === "1" && process.env.NODE_ENV !== "production";

export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");
  return { supabase, userId };
}

export const getMe = cache(async () => {
  if (MOCK) return (await import("@/lib/mock")).mockMe();
  const { supabase, userId } = await requireUser();
  const { data } = await supabase.from("profiles").select("display_name, color, is_admin").eq("id", userId).single();
  const name = data?.display_name || "Você";
  return { id: userId, name, initials: initials(name), color: data?.color ?? "#3B5BDB", isAdmin: !!data?.is_admin };
});

// Lista os projetos com a pasta de cada um. Se a migration das pastas ainda não
// rodou no banco, cai para a consulta antiga, e o app segue funcionando.
async function listProjectsWithFolder(supabase: Awaited<ReturnType<typeof createClient>>) {
  const withFolder = await supabase
    .from("projects")
    .select("id, name, folder_id, folders(name)")
    .is("deleted_at", null)
    .order("created_at", { ascending: true });
  if (!withFolder.error) return withFolder;
  return supabase.from("projects").select("id, name").is("deleted_at", null).order("created_at", { ascending: true });
}

export const getMyProjects = cache(async (): Promise<ProjectLink[]> => {
  if (MOCK) return (await import("@/lib/mock")).mockProjects();
  const { supabase, userId } = await requireUser();
  const [{ data: memberships }, { data: ideaRows }, { data: allProjects }] = await Promise.all([
    supabase
      .from("project_members")
      .select("joined_at, projects!inner(id)")
      .eq("user_id", userId)
      .is("projects.deleted_at", null)
      .order("joined_at", { ascending: true }),
    supabase.from("ideas").select("project_id").neq("status", "discarded"),
    // Todo mundo vê todos os projetos, inclusive aqueles de que não participa (decisão de Ckely).
    // Os que estão na Lixeira ficam fora.
    listProjectsWithFolder(supabase),
  ]);
  const counts = new Map<string, number>();
  for (const r of ideaRows ?? []) counts.set(r.project_id, (counts.get(r.project_id) ?? 0) + 1);
  type Row = { id: string; name: string; folder_id: string | null; folders: { name: string } | null };
  const list = new Map<string, Row>();
  const byId = new Map(((allProjects ?? []) as unknown as Row[]).map((p) => [p.id, p]));
  // Primeiro os projetos em que a pessoa entrou (na ordem em que entrou), depois os outros.
  for (const m of memberships ?? []) {
    const p = byId.get((m.projects as unknown as { id: string } | null)?.id ?? "");
    if (p) list.set(p.id, p);
  }
  for (const p of byId.values()) if (!list.has(p.id)) list.set(p.id, p);
  return [...list.values()].map((p) => ({
    id: p.id,
    name: p.name,
    ideas: counts.get(p.id) ?? 0,
    folderId: p.folder_id ?? null,
    folderName: p.folders?.name ?? null,
  }));
});

// Pastas da tela inicial (ex.: Brainstorm), com quantos projetos e ideias cada uma guarda.
export const getFolders = cache(async (): Promise<Folder[]> => {
  const projects = await getMyProjects();
  let rows: { id: string; name: string }[] = [];
  if (MOCK) rows = (await import("@/lib/mock")).mockFolders();
  else {
    const { supabase } = await requireUser();
    const { data, error } = await supabase.from("folders").select("id, name").order("created_at", { ascending: true });
    // Se a migration das pastas ainda não rodou, a tela continua mostrando os projetos soltos.
    rows = error ? [] : data ?? [];
  }
  return rows.map((f) => {
    const inside = projects.filter((p) => p.folderId === f.id);
    return { id: f.id, name: f.name, projects: inside.length, ideas: inside.reduce((n, p) => n + p.ideas, 0) };
  });
});

function strandOf(parts: { authorId: string; len: number }[], people: Record<string, Person>, aiColor: string, aiIds: Set<string>) {
  const by = new Map<string, number>();
  for (const p of parts) {
    const key = aiIds.has(p.authorId) ? "__ai" : p.authorId;
    by.set(key, (by.get(key) ?? 0) + Math.max(p.len, 20));
  }
  return [...by.entries()].map(([k, w]) => ({ color: k === "__ai" ? aiColor : people[k]?.color ?? "#9A99AA", weight: w }));
}

export const getProjectContext = cache(async (projectId: string): Promise<ProjectContext> => {
  if (MOCK) return (await import("@/lib/mock")).mockContext(projectId);
  const { supabase, userId } = await requireUser();

  // Quem abre um projeto de que não participa entra nele como colaborador.
  await supabase.rpc("join_project", { p_project: projectId });

  const [{ data: project }, { data: members }, { data: ideas }, { data: contribs }, myProjects] = await Promise.all([
    supabase.from("projects").select("id, name, description, deleted_at").eq("id", projectId).maybeSingle(),
    supabase.from("project_members").select("user_id, role, color, profiles(display_name)").eq("project_id", projectId),
    supabase
      .from("ideas")
      .select("id, title, body, status, origin, author_id, created_at")
      .eq("project_id", projectId)
      .neq("status", "discarded")
      .order("created_at", { ascending: false }),
    supabase
      .from("contributions")
      .select("idea_id, author_id, body, status, origin")
      .eq("project_id", projectId)
      .neq("status", "discarded"),
    getMyProjects(),
  ]);
  if (!project) notFound();
  // Projeto na Lixeira não abre; a Lixeira mostra e permite restaurar.
  if (project.deleted_at) redirect("/lixeira");

  const people: Record<string, Person> = {};
  for (const m of members ?? []) {
    const name = (m.profiles as unknown as { display_name: string } | null)?.display_name || "Alguém";
    people[m.user_id] = { id: m.user_id, name, initials: initials(name), color: m.color, role: m.role };
  }
  const me = people[userId] ?? { id: userId, name: "Você", initials: "VC", color: "#5B5BD6", role: "member" as const };

  const ideaList: IdeaSummary[] = (ideas ?? []).map((i) => {
    const mine = (contribs ?? []).filter((c) => c.idea_id === i.id);
    const approved = mine.filter((c) => c.status === "approved");
    const aiIds = new Set<string>();
    const parts = [{ authorId: i.origin === "ai" ? "__ai" : i.author_id, len: (i.title + i.body).length }];
    if (i.origin === "ai") aiIds.add("__ai");
    for (const c of approved) {
      const id = c.origin === "ai" ? "__ai" : c.author_id;
      if (c.origin === "ai") aiIds.add("__ai");
      parts.push({ authorId: id, len: c.body.length });
    }
    return {
      id: i.id,
      title: i.title,
      authorId: i.author_id,
      status: i.status as ItemStatus,
      origin: i.origin as ItemOrigin,
      createdAt: i.created_at,
      contributions: approved.length,
      strand: strandOf(parts, people, "#B07A00", aiIds),
    };
  });

  const pendingContribs = (contribs ?? []).filter((c) => c.status === "pending");
  return {
    project: { id: project.id, name: project.name, description: project.description ?? "" },
    me,
    people,
    ideas: ideaList,
    pendingIdeas: ideaList.filter((i) => i.status === "pending").length,
    pendingContributions: pendingContribs.length,
    pendingAi:
      pendingContribs.filter((c) => c.origin === "ai").length +
      ideaList.filter((i) => i.status === "pending" && i.origin === "ai").length,
    myProjects,
  };
});

export async function getIdeaDetail(projectId: string, ideaId: string): Promise<IdeaDetail> {
  if (MOCK) return (await import("@/lib/mock")).mockIdea(ideaId);
  const { supabase } = await requireUser();

  const [{ data: idea }, { data: contribs }, { data: activity }] = await Promise.all([
    supabase
      .from("ideas")
      .select("id, title, body, status, origin, author_id, created_at, updated_at")
      .eq("id", ideaId)
      .eq("project_id", projectId)
      .maybeSingle(),
    supabase
      .from("contributions")
      .select("id, body, status, origin, author_id, created_at, updated_at")
      .eq("idea_id", ideaId)
      .order("created_at", { ascending: true }),
    supabase
      .from("activity_log")
      .select("id, action, actor_id, contribution_id, created_at")
      .eq("idea_id", ideaId)
      .order("created_at", { ascending: false })
      .limit(40),
  ]);
  if (!idea) notFound();

  const edited = (a: string, b: string) => new Date(b).getTime() - new Date(a).getTime() > 60_000;
  const paragraphs: Paragraph[] = [];
  if (idea.body) {
    paragraphs.push({
      key: idea.id,
      authorId: idea.author_id,
      when: idea.created_at,
      text: idea.body,
      ai: idea.origin === "ai",
      edited: edited(idea.created_at, idea.updated_at),
    });
  }
  const pending: PendingContribution[] = [];
  for (const c of contribs ?? []) {
    if (c.status === "approved") {
      paragraphs.push({ key: c.id, contributionId: c.id, authorId: c.author_id, when: c.created_at, text: c.body, ai: c.origin === "ai" });
    } else if (c.status === "pending") {
      pending.push({ id: c.id, ideaId, authorId: c.author_id, body: c.body, origin: c.origin, createdAt: c.created_at });
    }
  }
  const contributors = new Set((contribs ?? []).filter((c) => c.status === "approved").map((c) => c.author_id));
  contributors.delete(idea.author_id);

  const history: HistoryEntry[] = (activity ?? []).map((a) => ({
    id: a.id,
    actorId: a.actor_id,
    action: a.action,
    onContribution: !!a.contribution_id,
    createdAt: a.created_at,
  }));

  return {
    id: idea.id,
    title: idea.title,
    body: idea.body,
    status: idea.status,
    origin: idea.origin,
    authorId: idea.author_id,
    createdAt: idea.created_at,
    paragraphs,
    pending,
    history,
    contributors: contributors.size,
  };
}

export async function getApprovalQueue(projectId: string) {
  if (MOCK) return (await import("@/lib/mock")).mockQueue();
  const { supabase } = await requireUser();
  const [{ data: ideas }, { data: contribs }] = await Promise.all([
    supabase
      .from("ideas")
      .select("id, title, body, origin, author_id, created_at")
      .eq("project_id", projectId)
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
    supabase
      .from("contributions")
      .select("id, idea_id, body, origin, author_id, created_at, ideas(title)")
      .eq("project_id", projectId)
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
  ]);
  const pendingIdeas: PendingIdea[] = (ideas ?? []).map((i) => ({
    id: i.id, title: i.title, body: i.body, authorId: i.author_id, origin: i.origin, createdAt: i.created_at,
  }));
  const pendingContribs: PendingContribution[] = (contribs ?? []).map((c) => ({
    id: c.id,
    ideaId: c.idea_id,
    ideaTitle: (c.ideas as unknown as { title: string } | null)?.title,
    authorId: c.author_id,
    body: c.body,
    origin: c.origin,
    createdAt: c.created_at,
  }));
  return { pendingIdeas, pendingContribs };
}

export type ProjectEvent = { id: number; actorId: string | null; action: string; title: string; createdAt: string };

// Exclusões e mudanças de projeto, que não aparecem no histórico de nenhuma ideia aberta.
export async function getProjectEvents(projectId: string): Promise<ProjectEvent[]> {
  if (MOCK) return [];
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("activity_log")
    .select("id, action, actor_id, before, after, idea_id, created_at")
    .eq("project_id", projectId)
    .in("action", ["deleted", "moved", "moved_out", "tool_deleted", "project_edited", "project_restored", "project_folder", "attachment_deleted"])
    .order("created_at", { ascending: false })
    .limit(15);
  return (data ?? [])
    .filter((e) => e.action !== "deleted" || !e.idea_id) // só ideias inteiras apagadas
    .map((e) => {
      const b = (e.before ?? {}) as { title?: string; body?: string; name?: string };
      const a = (e.after ?? {}) as { title?: string; name?: string; folder?: string };
      let title = e.action.startsWith("project_") ? a.name ?? b.name ?? "" : b.title ?? a.title ?? b.name ?? b.body ?? "";
      if (e.action === "project_folder" && a.folder) title += `” para “${a.folder}`;
      return { id: e.id, actorId: e.actor_id, action: e.action, title, createdAt: e.created_at };
    });
}

// Projetos para onde uma ideia pode ser movida (o banco confere a permissão de novo).
export async function getMoveTargets(currentProjectId: string) {
  if (MOCK) return [{ id: "loja", name: "Loja física 2027" }];
  const { supabase, userId } = await requireUser();
  const me = await getMe();
  if (me.isAdmin) {
    const { data } = await supabase.from("projects").select("id, name").neq("id", currentProjectId).is("deleted_at", null).order("name");
    return data ?? [];
  }
  const { data } = await supabase
    .from("project_members")
    .select("projects!inner(id, name)")
    .eq("user_id", userId)
    .eq("role", "organizer")
    .is("projects.deleted_at", null)
    .neq("project_id", currentProjectId);
  return (data ?? []).map((m) => m.projects as unknown as { id: string; name: string }).filter(Boolean);
}

// Pessoas cadastradas (só nomes), para escolher quem organiza um projeto novo.
export async function getPeopleToChoose(): Promise<{ id: string; name: string }[]> {
  const me = await getMe();
  if (MOCK) return [{ id: me.id, name: me.name }, { id: "u-diego", name: "Diego Rocha" }, { id: "u-julia", name: "Júlia Prado" }];
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const { data } = await createAdminClient().from("profiles").select("id, display_name").order("display_name");
  // Quem teve o acesso bloqueado não aparece.
  const { data: list } = await createAdminClient().auth.admin.listUsers({ perPage: 1000 });
  const banned = new Set((list?.users ?? []).filter((u) => u.banned_until && new Date(u.banned_until) > new Date()).map((u) => u.id));
  return (data ?? []).filter((p) => !banned.has(p.id)).map((p) => ({ id: p.id, name: p.display_name || "Sem nome" }));
}

// Ferramentas do projeto (partes técnicas). Descartadas ficam fora.
export async function getTools(projectId: string): Promise<import("@/lib/types").Tool[]> {
  if (MOCK) return (await import("@/lib/mock")).mockTools();
  const { supabase } = await requireUser();
  const cols = "id, name, category, description, link, status, origin, author_id, created_at";
  // shared_id só existe depois da migration 20261213170000; sem ela, a consulta antiga.
  let res = await supabase.from("tools").select(`${cols}, shared_id`).eq("project_id", projectId).neq("status", "discarded").order("created_at");
  if (res.error) res = (await supabase.from("tools").select(cols).eq("project_id", projectId).neq("status", "discarded").order("created_at")) as typeof res;
  const data = (res.data ?? []) as Array<Record<string, string> & { shared_id?: string | null }>;

  // Ferramentas registradas na tela inicial para vários projetos: em quantos estão.
  const sharedIds = [...new Set(data.map((t) => t.shared_id).filter((x): x is string => !!x))];
  const shared = new Map<string, { all: boolean; projects: number }>();
  if (sharedIds.length) {
    const [{ data: items }, { data: copies }] = await Promise.all([
      supabase.from("shared_items").select("id, all_projects").in("id", sharedIds),
      supabase.from("tools").select("shared_id, projects!inner(deleted_at)").in("shared_id", sharedIds).is("projects.deleted_at", null),
    ]);
    for (const it of items ?? []) shared.set(it.id, { all: it.all_projects, projects: 0 });
    for (const c of copies ?? []) {
      const s = shared.get(c.shared_id as string);
      if (s) s.projects += 1;
    }
  }

  return data.map((t) => ({
    id: t.id,
    name: t.name,
    category: t.category,
    description: t.description,
    link: t.link,
    status: t.status as import("@/lib/types").ItemStatus,
    origin: t.origin as import("@/lib/types").ItemOrigin,
    authorId: t.author_id,
    createdAt: t.created_at,
    shared: t.shared_id ? shared.get(t.shared_id) : undefined,
  }));
}

// Atividades de todos os projetos, para a tela do menu principal.
export async function getTasksBoard(): Promise<import("@/lib/types").TasksBoard> {
  if (MOCK) return (await import("@/lib/mock")).mockTasksBoard();
  const { supabase, userId } = await requireUser();
  const me = await getMe();
  const [{ data: tasks }, { data: profiles }, { data: projects }, { data: ideas }, { data: roles }, { data: log }] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, project_id, idea_id, title, status, author_id, due_on, finish, created_at, task_people(user_id, state, invited_by, replaces, note, done_at, created_at)")
      .order("created_at", { ascending: true })
      .order("created_at", { referencedTable: "task_people", ascending: true }),
    // Quem teve o acesso bloqueado sai de todos os projetos; aqui basta saber se está em algum.
    supabase
      .from("profiles")
      .select("id, display_name, color, project_members(project_id)")
      .order("display_name")
      .limit(1, { referencedTable: "project_members" }),
    supabase.from("projects").select("id, name, folder_id, folders(name)").is("deleted_at", null).order("created_at", { ascending: true }),
    supabase.from("ideas").select("id, project_id, title").eq("status", "approved").order("created_at", { ascending: true }),
    supabase.from("project_members").select("project_id").eq("user_id", userId).eq("role", "organizer"),
    supabase
      .from("activity_log")
      .select("id, actor_id, action, project_id, after, created_at")
      // Pelo nome da ação: quando a atividade é excluída, task_id fica vazio, e o histórico precisa continuar.
      .like("action", "task_%")
      .order("created_at", { ascending: false })
      .limit(300),
  ]);
  const people: Record<string, import("@/lib/types").TaskPerson> = {};
  for (const p of profiles ?? []) {
    const name = p.display_name || "Sem nome";
    people[p.id] = { id: p.id, name, initials: initials(name), color: p.color };
  }
  const ideaTitle = new Map((ideas ?? []).map((i) => [i.id, i.title]));
  // Atividades de projetos na Lixeira ficam guardadas, mas fora do quadro.
  const alive = new Set((projects ?? []).map((p) => p.id));
  return {
    me: { id: me.id, name: me.name, initials: me.initials, color: me.color, isAdmin: me.isAdmin },
    tasks: (tasks ?? []).filter((t) => alive.has(t.project_id)).map((t) => ({
      id: t.id,
      projectId: t.project_id,
      ideaId: t.idea_id,
      ideaTitle: t.idea_id ? ideaTitle.get(t.idea_id) ?? null : null,
      title: t.title,
      status: t.status,
      authorId: t.author_id,
      doing: t.task_people.filter((p) => p.state === "active").map((p) => p.user_id),
      invites: t.task_people
        .filter((p) => p.state === "invited")
        .map((p) => ({ to: p.user_id, by: p.invited_by, replaces: p.replaces, note: p.note, at: p.created_at })),
      finish: t.finish,
      finished: t.task_people.filter((p) => p.done_at).map((p) => p.user_id),
      dueOn: t.due_on,
      createdAt: t.created_at,
    })),
    people,
    available: (profiles ?? []).filter((p) => p.id === userId || p.project_members.length > 0).map((p) => p.id),
    projects: projects ?? [],
    ideas: (ideas ?? []).filter((i) => alive.has(i.project_id)).map((i) => ({ id: i.id, projectId: i.project_id, title: i.title })),
    moderated: me.isAdmin ? (projects ?? []).map((p) => p.id) : (roles ?? []).map((r) => r.project_id),
    history: (log ?? []).filter((e) => alive.has(e.project_id)).map((e) => ({
      id: e.id,
      actorId: e.actor_id,
      action: e.action,
      projectId: e.project_id,
      after: (e.after ?? {}) as Record<string, string | null>,
      people: (e.after as { people?: string[] } | null)?.people,
      createdAt: e.created_at,
    })),
  };
}

// Quantos pedidos de passagem esperam a minha resposta (selo no menu).
export const getIncomingTasks = cache(async (): Promise<number> => {
  if (MOCK) return 1;
  try {
    const { supabase, userId } = await requireUser();
    const { count } = await supabase
      .from("task_people")
      .select("task_id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("state", "invited");
    return count ?? 0;
  } catch {
    return 0;
  }
});

// Projetos na Lixeira: guardados com tudo dentro, prontos para restaurar.
export async function getTrash(): Promise<import("@/lib/types").TrashedProject[]> {
  if (MOCK) return (await import("@/lib/mock")).mockTrash();
  const { supabase, userId } = await requireUser();
  const me = await getMe();
  const { data: projects } = await supabase
    .from("projects")
    .select("id, name, description, deleted_at, deleted_by")
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });
  if (!projects?.length) return [];
  const ids = projects.map((p) => p.id);
  const [{ data: ideas }, { data: roles }, { data: profiles }] = await Promise.all([
    supabase.from("ideas").select("project_id").in("project_id", ids).neq("status", "discarded"),
    supabase.from("project_members").select("project_id").eq("user_id", userId).eq("role", "organizer").in("project_id", ids),
    supabase.from("profiles").select("id, display_name").in("id", projects.map((p) => p.deleted_by).filter(Boolean) as string[]),
  ]);
  const counts = new Map<string, number>();
  for (const r of ideas ?? []) counts.set(r.project_id, (counts.get(r.project_id) ?? 0) + 1);
  const mine = new Set((roles ?? []).map((r) => r.project_id));
  const names = new Map((profiles ?? []).map((p) => [p.id, p.display_name || "Alguém"]));
  return projects.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description ?? "",
    deletedAt: p.deleted_at as string,
    deletedBy: p.deleted_by ? names.get(p.deleted_by) ?? "Alguém" : "Alguém",
    ideas: counts.get(p.id) ?? 0,
    canRestore: me.isAdmin || mine.has(p.id),
  }));
}

export const getTrashCount = cache(async (): Promise<number> => {
  if (MOCK) return 2;
  try {
    const { supabase } = await requireUser();
    const { count } = await supabase.from("projects").select("id", { count: "exact", head: true }).not("deleted_at", "is", null);
    return count ?? 0;
  } catch {
    return 0;
  }
});

// Espaço ocupado pelos anexos, em bytes. null = a migration dos anexos ainda não rodou.
export async function getAttachmentsUsage(): Promise<number | null> {
  if (MOCK) return 37 * 1024 * 1024;
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("attachments_usage");
  return error ? null : Number(data ?? 0);
}

// Anexos do projeto. null = a migration dos anexos ainda não rodou.
export const getAttachments = cache(async (projectId: string): Promise<import("@/lib/types").Attachment[] | null> => {
  if (MOCK) return (await import("@/lib/mock")).mockAttachments();
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("project_attachments")
    .select("id, status, created_at, attachments!inner(id, file_name, size_bytes, description, author_id, all_projects)")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });
  if (error) return null;
  type File = { id: string; file_name: string; size_bytes: number; description: string; author_id: string; all_projects: boolean };
  const rows = (data ?? []).map((r) => ({ ...r, file: r.attachments as unknown as File }));
  const counts = new Map<string, number>();
  if (rows.length) {
    const { data: links } = await supabase
      .from("project_attachments")
      .select("attachment_id, projects!inner(deleted_at)")
      .in("attachment_id", rows.map((r) => r.file.id))
      .is("projects.deleted_at", null);
    for (const l of links ?? []) counts.set(l.attachment_id, (counts.get(l.attachment_id) ?? 0) + 1);
  }
  return rows.map((r) => {
    const projects = counts.get(r.file.id) ?? 1;
    return {
      linkId: r.id,
      id: r.file.id,
      name: r.file.file_name,
      size: Number(r.file.size_bytes),
      description: r.file.description,
      status: r.status as ItemStatus,
      authorId: r.file.author_id,
      createdAt: r.created_at,
      shared: r.file.all_projects || projects > 1 ? { all: r.file.all_projects, projects } : undefined,
    };
  });
});
