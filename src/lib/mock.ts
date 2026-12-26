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
export const mockFolders = () => [{ id: "brainstorm", name: "Brainstorm" }, { id: "atmanira", name: "ATMANIRA" }];

export const mockProjects = () => [
  { id: "demo", name: "Onboarding de clientes", ideas: 4, folderId: "brainstorm", folderName: "Brainstorm" },
  { id: "loja", name: "Loja física 2027", ideas: 9, folderId: "brainstorm", folderName: "Brainstorm" },
  { id: "zap", name: "Atendimento por WhatsApp", ideas: 2, folderId: "brainstorm", folderName: "Brainstorm" },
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
    { id: "t1", name: "Supabase", category: "Banco de dados", description: "Guardar clientes, etapas do onboarding e o progresso de cada um.", link: "https://supabase.com", status: "approved", origin: "human", authorId: "ma", createdAt: "2026-12-03T12:00:00Z", shared: { all: true, projects: 3 } },
    { id: "t2", name: "WhatsApp Business API", category: "Integração", description: "Mandar o lembrete de cada etapa no WhatsApp do cliente.", link: "", status: "approved", origin: "human", authorId: "dr", createdAt: "2026-12-04T12:00:00Z" },
    { id: "t3", name: "Loom", category: "Vídeo", description: "Gravar o vídeo de boas-vindas e os tutoriais curtos.", link: "https://loom.com", status: "pending", origin: "human", authorId: "cm", createdAt: "2026-12-09T12:00:00Z" },
    { id: "t5", name: "GitHub Actions", category: "Entrega automática (CI/CD)", description: "Testar e publicar o sistema sozinho a cada mudança no código.", link: "https://github.com/features/actions", status: "pending", origin: "human", authorId: "ma", createdAt: "2026-12-13T12:00:00Z", shared: { all: false, projects: 2 } },
    { id: "t4", name: "Painel de métricas", category: "Relatórios", description: "Ver quantos clientes chegam ao primeiro resultado na primeira semana.", link: "", status: "approved", origin: "human", authorId: "jp", createdAt: "2026-12-06T12:00:00Z" },
  ];
}

export function mockTasksBoard(): import("@/lib/types").TasksBoard {
  const me = meP();
  const people = Object.fromEntries(Object.values(P).map((p) => [p.id, { id: p.id, name: p.name, initials: p.initials, color: p.color }]));
  const t = (id: string, projectId: string, title: string, ideaTitle: string | null, status: "todo" | "doing" | "done", ownerId: string, extra: Partial<import("@/lib/types").Task> = {}) => ({
    id, projectId, title, ideaId: ideaTitle ? id + "-i" : null, ideaTitle, status, doing: [ownerId], authorId: ownerId, invites: [], finish: "all" as const, finished: [], dueOn: null, createdAt: "2026-12-05T12:00:00Z", ...extra,
  });
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return {
    me: { id: me.id, name: me.name, initials: me.initials, color: me.color, isAdmin: role === "organizer" },
    people,
    available: Object.keys(people),
    projects: mockProjects().map(({ id, name }) => ({ id, name })),
    ideas: [{ id: "tour", projectId: "demo", title: "Tour guiado no primeiro acesso" }, { id: "metas", projectId: "demo", title: "Primeira semana com metas pequenas" }],
    moderated: role === "organizer" ? ["demo", "loja", "zap"] : [],
    tasks: [
      t("a1", "demo", "Definir as metas da primeira semana", "Metas pequenas", "todo", "ma", { dueOn: day(12) }),
      t("a2", "demo", "Revisar o roteiro do vídeo", "Vídeo de boas-vindas", "doing", "ma", { dueOn: day(0) }),
      t("a3", "demo", "Desenhar as telas do tour guiado", "Tour guiado", "doing", "dr", { doing: ["dr", "ma", "jp"], finish: "all", finished: ["jp"], dueOn: day(-2) }),
      t("a4", "demo", "Escrever os textos do tour", "Tour guiado", "todo", "dr", { dueOn: day(5), invites: [{ to: me.id, by: "dr", replaces: "dr", note: "Você já está no roteiro do vídeo, e os textos do tour falam a mesma língua.", at: "2026-12-10T12:00:00Z" }] }),
      t("a5", "demo", "Montar o checklist compartilhado", "Checklist", "done", "jp", { dueOn: day(-6) }),
      t("a6", "demo", "Avisar o gerente de conta no 3º dia", "Tour guiado", "todo", "jp"),
      t("a7", "demo", "Gravar o vídeo de boas-vindas", "Vídeo de boas-vindas", "doing", "cm"),
      t("a8", "demo", "Legendar o vídeo", "Vídeo de boas-vindas", "todo", me.id, { invites: [{ to: "cm", by: me.id, replaces: me.id, note: "Você conhece o roteiro.", at: "2026-12-11T12:00:00Z" }] }),
      t("b1", "loja", "Pesquisar pontos para a loja", "Bairro com movimento", "doing", "jp"),
      t("b2", "loja", "Fechar o orçamento da reforma", "Reforma enxuta", "todo", "ma", { doing: Object.keys(P), finish: "any" }),
      t("c1", "zap", "Montar as respostas prontas", "Respostas rápidas", "doing", "dr"),
      t("c2", "zap", "Gravar o áudio de boas-vindas", null, "done", "cm"),
    ],
    history: [
      { id: 11, actorId: "jp", action: "task_part_done", projectId: "demo", after: { title: "Desenhar as telas do tour guiado" }, createdAt: "2026-12-12T16:00:00Z" },
      { id: 10, actorId: "dr", action: "task_finish_rule", projectId: "demo", after: { title: "Desenhar as telas do tour guiado", finish: "all" }, createdAt: "2026-12-12T15:00:00Z" },
      { id: 9, actorId: "ma", action: "task_due", projectId: "demo", after: { title: "Definir as metas da primeira semana", from_due: day(5), to_due: day(12) }, createdAt: "2026-12-12T14:00:00Z" },
      { id: 8, actorId: "ma", action: "task_people_added", projectId: "demo", after: { title: "Desenhar as telas do tour guiado" }, people: ["ma", "jp"], createdAt: "2026-12-12T12:00:00Z" },
      { id: 7, actorId: "dr", action: "task_renamed", projectId: "demo", after: { title: "Desenhar as telas do tour guiado", from_title: "Desenhar telas" }, createdAt: "2026-12-12T10:00:00Z" },
      { id: 6, actorId: me.id, action: "task_handoff_requested", projectId: "demo", after: { title: "Legendar o vídeo", to: "cm" }, createdAt: "2026-12-11T12:00:00Z" },
      { id: 5, actorId: "dr", action: "task_handoff_requested", projectId: "demo", after: { title: "Escrever os textos do tour", to: me.id }, createdAt: "2026-12-10T12:00:00Z" },
      { id: 4, actorId: "jp", action: "task_status", projectId: "demo", after: { title: "Montar o checklist compartilhado", from_status: "doing", to_status: "done" }, createdAt: "2026-12-07T12:00:00Z" },
      { id: 3, actorId: "cm", action: "task_handoff_accepted", projectId: "demo", after: { title: "Gravar o vídeo de boas-vindas", from: "ma" }, createdAt: "2026-12-06T12:00:00Z" },
      { id: 2, actorId: "ma", action: "task_reassigned", projectId: "demo", after: { title: "Avisar o gerente de conta no 3º dia", from: "ma", to: "jp" }, createdAt: "2026-12-06T10:00:00Z" },
      { id: 1, actorId: "ma", action: "task_created", projectId: "loja", after: { title: "Fechar o orçamento da reforma" }, createdAt: "2026-12-04T12:00:00Z" },
    ],
  };
}

export const mockTrash = () => [
  { id: "feira", name: "Feira de bairro", description: "Banca da marca na feira de domingo.", deletedAt: "2026-12-12T15:00:00Z", deletedBy: "Marina Alves", ideas: 5, canRestore: role === "organizer" },
  { id: "news", name: "Newsletter mensal", description: "", deletedAt: "2026-12-09T15:00:00Z", deletedBy: "Diego Rocha", ideas: 2, canRestore: false },
];

export function mockAttachments(): import("@/lib/types").Attachment[] {
  return [
    { linkId: "l1", id: "x1", name: "Jornada do cliente - versão final.pdf", size: 2_411_000, description: "Mapa que saiu da oficina de novembro.", status: "pending", authorId: "dr", createdAt: "2026-12-20T12:00:00Z", shared: { all: true, projects: 3 } },
    { linkId: "l2", id: "x2", name: "tela-de-boas-vindas.png", size: 684_000, description: "", status: "approved", authorId: "ma", createdAt: "2026-12-15T12:00:00Z" },
    { linkId: "l3", id: "x3", name: "Orçamento 2027.xlsx", size: 91_000, description: "Valores por etapa.", status: "approved", authorId: "jp", createdAt: "2026-12-12T12:00:00Z", shared: { all: false, projects: 2 } },
  ];
}
