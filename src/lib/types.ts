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

export type ProjectLink = { id: string; name: string; ideas: number };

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
};
