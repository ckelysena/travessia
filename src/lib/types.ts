export type ItemStatus = "pending" | "approved" | "discarded";
export type ItemOrigin = "human" | "ai";

export type Person = {
  id: string;
  name: string;
  initials: string;
  color: string;
  role: "organizer" | "member";
};

export type StrandPart = { color: string; weight: number };

export type IdeaSummary = {
  id: string;
  title: string;
  authorId: string;
  status: ItemStatus;
  origin: ItemOrigin;
  createdAt: string;
  contributions: number;
  strand: StrandPart[];
};

export type ProjectLink = { id: string; name: string; ideas: number; folderId?: string | null; folderName?: string | null };

// Pasta acima dos projetos (ex.: Brainstorm). Cada projeto dentro dela continua com tudo o que tem.
export type Folder = { id: string; name: string; projects: number; ideas: number };

export type ProjectContext = {
  project: { id: string; name: string; description: string };
  me: Person;
  people: Record<string, Person>;
  ideas: IdeaSummary[];
  pendingIdeas: number;
  pendingContributions: number;
  pendingAi: number;
  myProjects: ProjectLink[];
};

export type Paragraph = {
  key: string;
  authorId: string;
  when: string;
  text: string;
  ai: boolean;
  edited?: boolean;
  contributionId?: string;
};

export type PendingContribution = {
  id: string;
  ideaId: string;
  ideaTitle?: string;
  authorId: string;
  body: string;
  origin: ItemOrigin;
  createdAt: string;
};

export type HistoryEntry = {
  id: number;
  actorId: string | null;
  action: string;
  onContribution: boolean;
  createdAt: string;
};

export type IdeaDetail = {
  id: string;
  title: string;
  body: string;
  status: ItemStatus;
  origin: ItemOrigin;
  authorId: string;
  createdAt: string;
  paragraphs: Paragraph[];
  pending: PendingContribution[];
  history: HistoryEntry[];
  contributors: number;
};

export type PendingIdea = {
  id: string;
  title: string;
  body: string;
  authorId: string;
  origin: ItemOrigin;
  createdAt: string;
};

export type Tool = {
  id: string;
  name: string;
  category: string;
  description: string;
  link: string;
  status: ItemStatus;
  origin: ItemOrigin;
  authorId: string;
  createdAt: string;
  // Registrada na tela inicial para vários projetos.
  shared?: { all: boolean; projects: number };
};

// Atividades: quem faz o quê, em todos os projetos.
export type TaskStatus = "todo" | "doing" | "done";

// Como uma atividade de várias pessoas termina: basta uma concluir, ou todas concluem.
export type TaskFinish = "any" | "all";

export type TaskPerson = { id: string; name: string; initials: string; color: string };

export type Task = {
  id: string;
  projectId: string;
  ideaId: string | null;
  ideaTitle: string | null;
  title: string;
  status: TaskStatus;
  authorId: string;
  doing: string[]; // quem está fazendo (uma, várias ou todas as pessoas)
  invites: TaskInvite[]; // quem foi chamada e ainda não respondeu
  finish: TaskFinish;
  finished: string[]; // em "all", quem já concluiu a sua parte
  dueOn: string | null; // previsão de entrega (AAAA-MM-DD)
  createdAt: string;
};

// "replaces": quem sai da atividade se a pessoa aceitar. Vazio = ela entra junto.
export type TaskInvite = { to: string; by: string | null; replaces: string | null; note: string; at: string };

export type TaskEvent = {
  id: number;
  actorId: string | null;
  action: string;
  projectId: string;
  after: Record<string, string | null>;
  people?: string[]; // quem entrou, saiu ou foi chamada
  createdAt: string;
};

export type TasksBoard = {
  me: TaskPerson & { isAdmin: boolean };
  tasks: Task[];
  people: Record<string, TaskPerson>;
  available: string[]; // quem pode receber atividades (sem os acessos bloqueados)
  projects: { id: string; name: string }[];
  ideas: { id: string; projectId: string; title: string }[];
  moderated: string[];
  history: TaskEvent[];
};

export type TrashedProject = {
  id: string;
  name: string;
  description: string;
  deletedAt: string;
  deletedBy: string;
  ideas: number;
  canRestore: boolean;
};

// Arquivo ligado a um projeto. O mesmo arquivo pode estar em vários.
export type Attachment = {
  linkId: string; // a ligação com este projeto
  id: string; // o arquivo
  name: string;
  size: number;
  description: string;
  status: ItemStatus;
  authorId: string;
  createdAt: string;
  shared?: { all: boolean; projects: number };
};
