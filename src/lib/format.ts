export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : parts[0][1] ?? "";
  return (first + last).toUpperCase();
}

export function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "America/Sao_Paulo" }).replace(".", "");
}

export function longDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
}

// Datas sem hora (AAAA-MM-DD), como a previsão de entrega. O ano só aparece quando não é o atual.
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

export function dayDate(day: string) {
  const year = day.slice(0, 4) === today().slice(0, 4) ? undefined : "numeric";
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("pt-BR", { day: "numeric", month: "short", year, timeZone: "UTC" }).replace(".", "");
}

// O dia (AAAA-MM-DD) e a hora de um registro, no horário de Brasília.
export const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

export function hourOf(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
}

// Título de um dia: "Hoje, 24 de dezembro", "Ontem, 23 de dezembro", "Terça-feira, 22 de dezembro".
export function dayTitle(day: string) {
  const now = today();
  const date = new Date(`${day}T00:00:00Z`);
  const daysAgo = Math.round((Date.parse(now) - date.getTime()) / 86_400_000);
  const year = day.slice(0, 4) === now.slice(0, 4) ? undefined : "numeric";
  const weekday = date.toLocaleDateString("pt-BR", { weekday: "long", timeZone: "UTC" });
  const name = daysAgo === 0 ? "Hoje" : daysAgo === 1 ? "Ontem" : weekday[0].toUpperCase() + weekday.slice(1);
  return `${name}, ${date.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year, timeZone: "UTC" })}`;
}

export function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export const STATUS_LABEL = {
  pending: "Aguardando aprovação",
  approved: "Aprovada",
  discarded: "Descartada",
} as const;

export const ACTION_LABEL: Record<string, [string, string]> = {
  // [sobre a ideia, sobre uma contribuição]
  created: ["criou a ideia", "contribuiu com um trecho"],
  edited: ["editou a ideia", "editou uma contribuição"],
  approved: ["aprovou a ideia", "aprovou uma contribuição"],
  discarded: ["descartou a ideia", "descartou uma contribuição"],
  reopened: ["reabriu a ideia", "reabriu uma contribuição"],
  deleted: ["excluiu um trecho", "excluiu um trecho"],
  moved: ["trouxe a ideia de outro projeto", "trouxe a ideia de outro projeto"],
};

export const AI_COLOR = "#B07A00";

// Um projeto pode ter mais de uma pessoa organizando: "Malu", "Malu ou Ckely", "Ana, Bia ou Caio".
export function organizerNames(names: string[]): string | undefined {
  if (names.length === 0) return undefined;
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(", ")} ou ${names[names.length - 1]}`;
}

export function organizerOf<T extends { name: string; role: string }>(people: T[]): { name: string } | undefined {
  const name = organizerNames(people.filter((p) => p.role === "organizer").map((p) => p.name));
  return name ? { name } : undefined;
}
