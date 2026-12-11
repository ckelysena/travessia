// Dados de exemplo para o modo de demonstração (TRAVESSIA_MOCK=1, só em dev).
import type { IdeaDetail, Person, ProjectContext, PendingContribution, PendingIdea } from "@/lib/types";

const P: Record<string, Person> = {
  ma: { id: "ma", name: "Marina Alves", initials: "MA", color: "#3B5BDB", role: "organizer" },
  dr: { id: "dr", name: "Diego Rocha", initials: "DR", color: "#C2410C", role: "member" },
  jp: { id: "jp", name: "Júlia Prado", initials: "JP", color: "#2B8A3E", role: "member" },
  cm: { id: "cm", name: "Caio Mendes", initials: "CM", color: "#A61E78", role: "member" },
};
const role = process.env.TRAVESSIA_MOCK_ROLE === "member" ? "member" : "organizer";
const meP = () => (role === "organizer" ? P.ma : P.jp);

export const mockMe = () => ({ id: meP().id, name: meP().name, initials: meP().initials, color: meP().color, isAdmin: role === "organizer" });
export const mockProjects = () => [
  { id: "demo", name: "Onboarding de clientes", ideas: 4 },
  { id: "loja", name: "Loja física 2027", ideas: 9 },
  { id: "zap", name: "Atendimento por WhatsApp", ideas: 2 },
];

const seg = (k: string, w: number) => ({ color: P[k].color, weight: w });

export function mockContext(projectId: string): ProjectContext {
  return {
    project: {
      id: projectId,
      name: "Onboarding de clientes",
      description: "Como fazer o cliente novo chegar ao primeiro resultado na primeira semana.",
    },
    me: meP(),
    people: P,
    ideas: [
      { id: "tour", title: "Tour guiado no primeiro acesso", authorId: "dr", status: "approved", origin: "human", createdAt: "2026-12-02T12:00:00Z", contributions: 3, strand: [seg("dr", 40), seg("jp", 25), seg("cm", 20), seg("ma", 15)] },
      { id: "check", title: "Checklist compartilhado com o gerente de conta", authorId: "jp", status: "approved", origin: "human", createdAt: "2026-12-03T12:00:00Z", contributions: 1, strand: [seg("jp", 60), seg("ma", 40)] },
      { id: "video", title: "Vídeo de boas-vindas gravado pela equipe", authorId: "cm", status: "pending", origin: "human", createdAt: "2026-12-08T12:00:00Z", contributions: 0, strand: [seg("cm", 100)] },
      { id: "metas", title: "Primeira semana com metas pequenas", authorId: "ma", status: "approved", origin: "human", createdAt: "2026-12-05T12:00:00Z", contributions: 2, strand: [seg("ma", 45), seg("dr", 30), seg("jp", 25)] },
    ],
    pendingIdeas: 1,
    pendingContributions: 2,
    pendingAi: 0,
    myProjects: mockProjects(),
  };
}

export function mockIdea(ideaId: string): IdeaDetail {
  return {
    id: ideaId,
    title: "Tour guiado no primeiro acesso",
    body: "",
    status: "approved",
    origin: "human",
    authorId: "dr",
    createdAt: "2026-12-02T12:00:00Z",
    contributors: 3,
    paragraphs: [
      { key: "1", authorId: "dr", when: "2026-12-02T12:00:00Z", ai: false, text: "Quando o cliente entra pela primeira vez, mostramos um tour de quatro passos pelas telas que ele mais vai usar: painel, pedidos, relatórios e suporte." },
      { key: "2", authorId: "jp", when: "2026-12-04T12:00:00Z", ai: false, text: "O tour pode ser pulado e retomado depois pelo menu de ajuda. Quem pula no primeiro dia costuma voltar na segunda semana." },
      { key: "3", authorId: "cm", when: "2026-12-07T12:00:00Z", ai: false, text: "Cada passo termina com uma ação real, como criar o primeiro pedido, em vez de só apontar para o botão." },
      { key: "4", authorId: "ma", when: "2026-12-09T12:00:00Z", ai: false, edited: true, text: "Medir quantos clientes concluem o tour e quantos criam um pedido nos três primeiros dias." },
    ],
    pending: [
      { id: "p1", ideaId, authorId: "jp", origin: "human", createdAt: "2026-12-10T12:00:00Z", body: "E se o tour mostrar o nome do gerente de conta no último passo, com um botão para falar com ele?" },
    ],
    history: [
      { id: 5, actorId: "jp", action: "created", onContribution: true, createdAt: "2026-12-10T12:00:00Z" },
      { id: 4, actorId: "ma", action: "edited", onContribution: true, createdAt: "2026-12-09T12:00:00Z" },
      { id: 3, actorId: "cm", action: "created", onContribution: true, createdAt: "2026-12-07T12:00:00Z" },
      { id: 2, actorId: "jp", action: "created", onContribution: true, createdAt: "2026-12-04T12:00:00Z" },
      { id: 1, actorId: "dr", action: "created", onContribution: false, createdAt: "2026-12-02T12:00:00Z" },
    ],
  };
}

export function mockQueue(): { pendingIdeas: PendingIdea[]; pendingContribs: PendingContribution[] } {
  return {
    pendingIdeas: [
      { id: "video", title: "Vídeo de boas-vindas gravado pela equipe", body: "Um vídeo curto, de até dois minutos, com as pessoas que vão atender o cliente.", authorId: "cm", origin: "human", createdAt: "2026-12-08T12:00:00Z" },
    ],
    pendingContribs: [
      { id: "p1", ideaId: "tour", ideaTitle: "Tour guiado no primeiro acesso", authorId: "jp", origin: "human", createdAt: "2026-12-10T12:00:00Z", body: "E se o tour mostrar o nome do gerente de conta no último passo, com um botão para falar com ele?" },
      { id: "p2", ideaId: "metas", ideaTitle: "Primeira semana com metas pequenas", authorId: "dr", origin: "human", createdAt: "2026-12-10T15:00:00Z", body: "Três metas no máximo, e a primeira tem que ser possível no mesmo dia." },
    ],
  };
}

export function mockAdmin() {
  const m = (projectId: string, projectName: string, r: "organizer" | "member") => ({ projectId, projectName, role: r, organizers: 1 });
  return {
    projects: [{ id: "demo", name: "Onboarding de clientes" }, { id: "loja", name: "Loja física 2027" }],
    users: [
      { ...P.ma, email: "marina@exemplo.com", isAdmin: true, banned: false, lastSignIn: "2026-12-11T02:00:00Z", memberships: [m("demo", "Onboarding de clientes", "organizer"), m("loja", "Loja física 2027", "organizer")] },
      { ...P.cm, email: "caio@exemplo.com", isAdmin: false, banned: false, lastSignIn: null, memberships: [m("demo", "Onboarding de clientes", "member")] },
      { ...P.dr, email: "diego@exemplo.com", isAdmin: false, banned: false, lastSignIn: "2026-12-09T12:00:00Z", memberships: [m("demo", "Onboarding de clientes", "member")] },
      { ...P.jp, email: "julia@exemplo.com", isAdmin: false, banned: false, lastSignIn: "2026-12-10T12:00:00Z", memberships: [m("demo", "Onboarding de clientes", "member"), m("loja", "Loja física 2027", "member")] },
    ],
  };
}

export function mockTools(): import("@/lib/types").Tool[] {
  return [
    { id: "t1", name: "Supabase", category: "Banco de dados", description: "Guardar clientes, etapas do onboarding e o progresso de cada um.", link: "https://supabase.com", status: "approved", origin: "human", authorId: "ma", createdAt: "2026-12-03T12:00:00Z" },
    { id: "t2", name: "WhatsApp Business API", category: "Integração", description: "Mandar o lembrete de cada etapa no WhatsApp do cliente.", link: "", status: "approved", origin: "human", authorId: "dr", createdAt: "2026-12-04T12:00:00Z" },
    { id: "t3", name: "Loom", category: "Vídeo", description: "Gravar o vídeo de boas-vindas e os tutoriais curtos.", link: "https://loom.com", status: "pending", origin: "human", authorId: "cm", createdAt: "2026-12-09T12:00:00Z" },
    { id: "t4", name: "Painel de métricas", category: "Relatórios", description: "Ver quantos clientes chegam ao primeiro resultado na primeira semana.", link: "", status: "approved", origin: "human", authorId: "jp", createdAt: "2026-12-06T12:00:00Z" },
  ];
}
