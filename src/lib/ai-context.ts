import "server-only";
import { organizerNames } from "@/lib/format";
import type { SupabaseClient } from "@supabase/supabase-js";

const MAX_CHARS = 60_000;

// Monta o texto que vai para a IA: objetivo do projeto, ideias e contribuições
// aprovadas, sempre com o nome de quem escreveu. Respeita a RLS de quem pergunta.
export async function buildProjectContext(supabase: SupabaseClient, projectId: string) {
  const [{ data: project }, { data: members }, { data: ideas }, { data: contribs }, { data: tools }] = await Promise.all([
    supabase.from("projects").select("name, description").eq("id", projectId).maybeSingle(),
    supabase.from("project_members").select("user_id, role, profiles(display_name)").eq("project_id", projectId),
    supabase
      .from("ideas")
      .select("id, title, body, status, origin, author_id, created_at")
      .eq("project_id", projectId)
      .neq("status", "discarded")
      .order("created_at", { ascending: true }),
    supabase
      .from("contributions")
      .select("idea_id, body, author_id, origin, created_at")
      .eq("project_id", projectId)
      .eq("status", "approved")
      .order("created_at", { ascending: true }),
    supabase
      .from("tools")
      .select("name, category, description, link, author_id, origin")
      .eq("project_id", projectId)
      .eq("status", "approved")
      .order("created_at", { ascending: true }),
  ]);
  if (!project) return null;

  const names = new Map(
    (members ?? []).map((m) => [m.user_id, (m.profiles as unknown as { display_name: string } | null)?.display_name || "Alguém"]),
  );
  const who = (id: string, origin: string) => (origin === "ai" ? "IA" : names.get(id) ?? "Alguém");
  const organizer = organizerNames((members ?? []).filter((m) => m.role === "organizer").map((m) => names.get(m.user_id) ?? "Alguém"));

  const lines: string[] = [
    `# Projeto: ${project.name}`,
    project.description ? `Objetivo: ${project.description}` : "",
    `Quem organiza: ${organizer ?? "não definido"}`,
    "",
  ];
  for (const [i, idea] of (ideas ?? []).entries()) {
    lines.push(`## Ideia ${i + 1}: ${idea.title}`);
    lines.push(`Status: ${idea.status === "approved" ? "aprovada" : "aguardando aprovação"} · criada por ${who(idea.author_id, idea.origin)}`);
    if (idea.body) lines.push(`${who(idea.author_id, idea.origin)}: ${idea.body}`);
    for (const c of (contribs ?? []).filter((c) => c.idea_id === idea.id)) {
      lines.push(`${who(c.author_id, c.origin)}: ${c.body}`);
    }
    lines.push("");
  }
  if (tools && tools.length > 0) {
    lines.push("# Ferramentas (partes técnicas aprovadas)");
    for (const t of tools) {
      const extra = [t.category, t.description, t.link].filter(Boolean).join(" · ");
      lines.push(`- ${t.name}${extra ? `: ${extra}` : ""} (registrada por ${who(t.author_id, t.origin)})`);
    }
    lines.push("");
  }
  let text = lines.filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n");
  if (text.length > MAX_CHARS) text = text.slice(0, MAX_CHARS) + "\n[…contexto cortado por tamanho]";

  return {
    text,
    projectName: project.name,
    ideas: (ideas ?? []).map((i) => ({ id: i.id, title: i.title })),
    stats: { tools: tools?.length ?? 0, ideas: ideas?.length ?? 0, contributions: contribs?.length ?? 0, people: members?.length ?? 0 },
    organizerName: organizer ?? "quem organiza",
  };
}

export function systemPrompt(context: string) {
  return [
    "Você é a IA de apoio do Travessia, um app de ideação em equipe. Responda sempre em português do Brasil, de forma clara e direta.",
    "Você ajuda a pessoa a pensar sobre as ideias do projeto abaixo: encontrar lacunas, comparar ideias, propor caminhos e ideias novas.",
    "Você NÃO adiciona nada ao projeto. Se propuser algo concreto, escreva a proposta num parágrafo próprio, curto e autocontido: a pessoa pode enviá-la para a aprovação da organizadora com um botão do app.",
    "Cite as pessoas pelo nome quando se basear no que elas escreveram. Não invente fatos sobre o projeto.",
    "",
    context,
  ].join("\n");
}
