import "server-only";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMe, MOCK } from "@/lib/data";
import { initials } from "@/lib/format";

export async function requireAdmin() {
  const me = await getMe();
  if (!me.isAdmin) redirect("/");
  return me;
}

export type AdminUser = {
  id: string;
  name: string;
  initials: string;
  email: string;
  color: string;
  isAdmin: boolean;
  banned: boolean;
  lastSignIn: string | null;
  memberships: { projectId: string; projectName: string; role: "organizer" | "member"; organizers: number }[];
};

export type AdminData = { users: AdminUser[]; projects: { id: string; name: string }[] };

export async function getAdminData(): Promise<AdminData> {
  await requireAdmin();
  if (MOCK) return (await import("@/lib/mock")).mockAdmin();
  const admin = createAdminClient();
  const [{ data: list, error }, { data: profiles }, { data: members }, { data: projects }] = await Promise.all([
    admin.auth.admin.listUsers({ perPage: 1000 }),
    admin.from("profiles").select("id, display_name, color, is_admin"),
    admin.from("project_members").select("project_id, user_id, role, projects(name)"),
    admin.from("projects").select("id, name").order("name"),
  ]);
  if (error) throw new Error("Não foi possível listar os usuários. Confira a SUPABASE_SECRET_KEY na Vercel.");
  const orgCount = new Map<string, number>();
  for (const m of members ?? []) if (m.role === "organizer") orgCount.set(m.project_id, (orgCount.get(m.project_id) ?? 0) + 1);
  const prof = new Map((profiles ?? []).map((p) => [p.id, p]));
  const users: AdminUser[] = (list?.users ?? []).map((u) => {
    const p = prof.get(u.id);
    const name = p?.display_name || u.email?.split("@")[0] || "Sem nome";
    return {
      id: u.id,
      name,
      initials: initials(name),
      email: u.email ?? "",
      color: p?.color ?? "#9A99AA",
      isAdmin: !!p?.is_admin,
      banned: !!u.banned_until && new Date(u.banned_until) > new Date(),
      lastSignIn: u.last_sign_in_at ?? null,
      memberships: (members ?? [])
        .filter((m) => m.user_id === u.id)
        .map((m) => ({
          projectId: m.project_id,
          projectName: (m.projects as unknown as { name: string } | null)?.name ?? "Projeto",
          role: m.role,
          organizers: orgCount.get(m.project_id) ?? 0,
        })),
    };
  });
  users.sort((a, b) => Number(b.isAdmin) - Number(a.isAdmin) || a.name.localeCompare(b.name, "pt-BR"));
  return { users, projects: projects ?? [] };
}
