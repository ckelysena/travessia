// Serviços de IA aceitos e como conseguir a chave em cada um.
export type ProviderId = "anthropic" | "openai" | "google";

export type ProviderInfo = {
  id: ProviderId;
  label: string;
  company: string;
  keyHint: string;
  models: { id: string; label: string }[];
  keyUrl: string;
  billingUrl: string;
  billingLabel: string;
  steps: string[];
};

export const PROVIDERS: ProviderInfo[] = [
  {
    id: "anthropic",
    label: "Claude",
    company: "Anthropic",
    keyHint: "Começa com sk-ant-",
    models: [
      { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 (equilibrado, recomendado)" },
      { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (mais rápido e barato)" },
      { id: "claude-opus-5-5", label: "Claude Opus 5.5 (mais capaz e mais caro)" },
    ],
    keyUrl: "https://console.anthropic.com/settings/keys",
    billingUrl: "https://console.anthropic.com/settings/limits",
    billingLabel: "Limites de gasto na Anthropic",
    steps: [
      "Entre no Console da Anthropic com seu e-mail.",
      "Em Billing, adicione um cartão e um pouco de crédito.",
      "Em Limits, defina um limite mensal de gasto.",
      "Em API Keys, clique em Create Key, dê o nome Travessia e copie a chave.",
    ],
  },
  {
    id: "openai",
    label: "ChatGPT",
    company: "OpenAI",
    keyHint: "Começa com sk-",
    models: [
      { id: "gpt-6.2-sol", label: "GPT-6.2 Sol (equilibrado, recomendado)" },
      { id: "gpt-6-luna", label: "GPT-6 Luna (mais rápido e barato)" },
      { id: "gpt-6.2-astra", label: "GPT-6.2 Astra (mais capaz e mais caro)" },
    ],
    keyUrl: "https://platform.openai.com/api-keys",
    billingUrl: "https://platform.openai.com/settings/organization/limits",
    billingLabel: "Limites de gasto na OpenAI",
    steps: [
      "Entre na plataforma da OpenAI (é diferente da assinatura do ChatGPT).",
      "Em Billing, adicione um cartão e um pouco de crédito.",
      "Em Limits, defina um limite mensal de gasto.",
      "Em API keys, clique em Create new secret key, dê o nome Travessia e copie a chave.",
    ],
  },
  {
    id: "google",
    label: "Gemini",
    company: "Google",
    keyHint: "Começa com AIza",
    models: [
      { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash (equilibrado, recomendado)" },
      { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (mais rápido e barato)" },
      { id: "gemini-3.1-pro-preview", label: "Gemini 3.1 Pro (mais capaz, em prévia)" },
    ],
    keyUrl: "https://aistudio.google.com/apikey",
    billingUrl: "https://console.cloud.google.com/billing/budgets",
    billingLabel: "Orçamentos no Google Cloud",
    steps: [
      "Entre no Google AI Studio com sua conta Google.",
      "Clique em Create API key, dê o nome Travessia e copie a chave.",
      "Se ativar o faturamento pago, crie um orçamento com alerta no Google Cloud.",
    ],
  },
];

export const providerById = (id: string) => PROVIDERS.find((p) => p.id === id);
