// Limites dos anexos. O de 20 MB também está no bucket (migration 20261222220000).
export const ATTACHMENTS_BUCKET = "anexos";
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_FILES = 10;
// Plano gratuito do Supabase: 1 GB de arquivos no total.
export const TOTAL_BYTES = 1024 * 1024 * 1024;

export function fileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} GB`;
}

export function fileExt(name: string) {
  const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  return ext.slice(0, 8);
}
