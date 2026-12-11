import { MobileNavClient } from "@/components/mobile-nav-client";
import { getIncomingTasks } from "@/lib/data";

// Busca quantos pedidos de passagem esperam a pessoa e desenha a barra do celular.
export async function MobileNav({ projectId, pending }: { projectId?: string; pending?: number }) {
  const incoming = await getIncomingTasks();
  return <MobileNavClient projectId={projectId} pending={pending} incoming={incoming} />;
}
