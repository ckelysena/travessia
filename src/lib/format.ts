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
