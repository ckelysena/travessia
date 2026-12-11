import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { createAdminClient } from "@/lib/supabase/admin";
import { tryDecryptSecret } from "@/lib/crypto";
import { providerById, type ProviderId } from "@/lib/ai-providers";

export function modelFor(provider: ProviderId, apiKey: string, model: string) {
  switch (provider) {
    case "anthropic":
      return createAnthropic({ apiKey })(model);
    case "openai":
      return createOpenAI({ apiKey })(model);
    case "google":
      return createGoogleGenerativeAI({ apiKey })(model);
    case "groq":
      return createGroq({ apiKey })(model);
    case "openrouter":
      // OpenRouter fala o formato de chat da OpenAI.
      return createOpenAI({ apiKey, baseURL: "https://openrouter.ai/api/v1", name: "openrouter" }).chat(model);
  }
}

export type AiStatus =
  | { state: "none" }
  | { state: "unreadable"; provider: ProviderId; hint: string }
  | { state: "ok"; provider: ProviderId; hint: string; model: string; updatedAt: string };

type Row = { provider: ProviderId; encrypted_key: string; key_hint: string; model: string | null; updated_at: string };

async function loadRow(userId: string): Promise<Row | null> {
  const { data } = await createAdminClient()
    .from("user_ai_keys")
    .select("provider, encrypted_key, key_hint, model, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(1);
  return (data?.[0] as Row | undefined) ?? null;
}

// Só o servidor lê a chave. Para a tela, devolve apenas o final dela.
export async function getAiStatus(userId: string): Promise<AiStatus> {
  if (process.env.TRAVESSIA_MOCK === "1" && process.env.NODE_ENV !== "production") {
    return process.env.TRAVESSIA_MOCK_AI === "1"
      ? { state: "ok", provider: "anthropic", hint: "sk-a…k7Qx", model: "claude-sonnet-5-5", updatedAt: new Date().toISOString() }
      : { state: "none" };
  }
  const row = await loadRow(userId);
  if (!row) return { state: "none" };
  if (tryDecryptSecret(row.encrypted_key) === null) return { state: "unreadable", provider: row.provider, hint: row.key_hint };
  return {
    state: "ok",
    provider: row.provider,
    hint: row.key_hint,
    model: row.model ?? providerById(row.provider)!.models[0].id,
    updatedAt: row.updated_at,
  };
}

export async function getUserModel(userId: string) {
  const row = await loadRow(userId);
  if (!row) return null;
  const key = tryDecryptSecret(row.encrypted_key);
  if (!key) return null;
  const model = row.model ?? providerById(row.provider)!.models[0].id;
  return { provider: row.provider, model, languageModel: modelFor(row.provider, key, model) };
}

// Traduz os erros mais comuns dos serviços de IA.
export function explainAiError(err: unknown): string {
  const e = err as { statusCode?: number; status?: number; message?: string; responseBody?: string };
  const status = e?.statusCode ?? e?.status;
  const text = `${e?.message ?? ""} ${e?.responseBody ?? ""}`.toLowerCase();
  if (status === 401 || status === 403 || text.includes("invalid") && text.includes("key")) {
    return "O serviço recusou a chave. Confira se copiou a chave inteira e se ela ainda existe.";
  }
  if (status === 402 || text.includes("credit") || text.includes("billing") || text.includes("quota") || text.includes("insufficient")) {
    return "A conta no serviço de IA está sem crédito ou atingiu o limite de gasto.";
  }
  if (status === 404 || text.includes("model")) {
    return "Esse modelo não está disponível para a sua conta. Escolha outro modelo.";
  }
  if (text.includes("data policy") || text.includes("no endpoints found")) {
    return "No OpenRouter, abra Settings > Privacy e permita os modelos gratuitos. Depois tente de novo.";
  }
  if (status === 429) return "Você atingiu o limite do serviço de IA (comum nos planos grátis). Espere um pouco ou tente amanhã.";
  return "O serviço de IA não respondeu agora. Tente de novo em instantes.";
}
