"use server";

import { generateText } from "ai";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptSecret, keyHint } from "@/lib/crypto";
import { explainAiError, modelFor } from "@/lib/ai";
import { providerById } from "@/lib/ai-providers";

export type AiKeyState = { ok: boolean; message: string } | null;

export async function saveAiKey(_prev: AiKeyState, formData: FormData): Promise<AiKeyState> {
  const { userId } = await requireUser();
  const provider = providerById(String(formData.get("provider") ?? ""));
  const apiKey = String(formData.get("apiKey") ?? "").trim();
  const model = String(formData.get("model") ?? "").trim();
  if (!provider) return { ok: false, message: "Escolha o serviço de IA." };
  if (apiKey.length < 20) return { ok: false, message: "Cole a chave inteira. Ela costuma ter mais de 40 caracteres." };
  if (!provider.models.some((m) => m.id === model)) return { ok: false, message: "Escolha um modelo da lista." };

  // Testa antes de salvar: uma pergunta mínima, que custa frações de centavo.
  try {
    await generateText({
      model: modelFor(provider.id, apiKey, model),
      prompt: "Responda apenas com a palavra: ok",
      maxOutputTokens: 16,
      abortSignal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    console.error("teste de chave de IA falhou:", (err as Error)?.message);
    return { ok: false, message: `A chave não foi salva. ${explainAiError(err)}` };
  }

  let encrypted: string;
  try {
    encrypted = encryptSecret(apiKey);
  } catch {
    return { ok: false, message: "O servidor não está configurado para guardar chaves (falta a APP_ENCRYPTION_KEY na Vercel)." };
  }

  const admin = createAdminClient();
  // Uma IA por pessoa: a nova substitui a anterior.
  await admin.from("user_ai_keys").delete().eq("user_id", userId).neq("provider", provider.id);
  const { error } = await admin.from("user_ai_keys").upsert({
    user_id: userId,
    provider: provider.id,
    encrypted_key: encrypted,
    key_hint: keyHint(apiKey),
    model,
    updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false, message: "A chave funcionou, mas não consegui salvá-la. Tente de novo." };
  revalidatePath("/", "layout");
  return { ok: true, message: `Chave salva. ${provider.label} respondeu ao teste.` };
}

export async function removeAiKey() {
  const { userId } = await requireUser();
  await createAdminClient().from("user_ai_keys").delete().eq("user_id", userId);
  revalidatePath("/", "layout");
}
