import { Sidebar } from "@/components/sidebar";
import { IdeaColumn } from "@/components/idea-column";
import { MobileNav } from "@/components/mobile-nav";
import { getMe, getProjectContext } from "@/lib/data";

export default async function ProjectLayout({ children, params }: LayoutProps<"/p/[id]">) {
  const { id } = await params;
  const [ctx, me] = await Promise.all([getProjectContext(id), getMe()]);
  const isOrganizer = ctx.me.role === "organizer" || me.isAdmin;
  const pendingTotal = ctx.pendingIdeas + ctx.pendingContributions;

  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar
        projects={ctx.myProjects}
        activeProjectId={id}
        me={{ ...ctx.me, roleLabel: isOrganizer ? "Organizadora do projeto" : "Colaboradora" }}
        pendingTotal={pendingTotal}
        isAdmin={me.isAdmin}
      />
      <IdeaColumn project={ctx.project} ideas={ctx.ideas} people={ctx.people} />
      <div className="min-w-0 flex-1 pb-24 lg:pb-0">{children}</div>
      <MobileNav projectId={id} pending={isOrganizer ? pendingTotal : undefined} />
    </div>
  );
}
