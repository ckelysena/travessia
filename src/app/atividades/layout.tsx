import { Sidebar } from "@/components/sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { MobileTop } from "@/components/mobile-top";
import { getMe, getMyProjects } from "@/lib/data";

// Atividades fica no menu principal: reúne o que cada pessoa faz em todos os projetos.
export default async function TasksLayout({ children }: LayoutProps<"/atividades">) {
  const [me, projects] = await Promise.all([getMe(), getMyProjects()]);
  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar projects={projects} me={me} isAdmin={me.isAdmin} active="atividades" />
      <div className="min-w-0 flex-1 pb-24 lg:pb-0">
        <MobileTop me={me} isAdmin={me.isAdmin} />
        {children}
      </div>
      <MobileNav />
    </div>
  );
}
