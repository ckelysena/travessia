// Serviços de IA aceitos e como conseguir a chave em cada um.
export type ProviderId = "anthropic" | "openai" | "google" | "groq" | "openrouter";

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
  free: boolean;
  // Aviso específico do serviço (limites, privacidade).
  note: string;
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
      "Em API Keys, clique em Create Key, dê o nome TravessIA e copie a chave.",
    ],
    free: false,
    note: "Pago por uso. Bom se você já tem conta na Anthropic.",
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
      "Em API keys, clique em Create new secret key, dê o nome TravessIA e copie a chave.",
    ],
    free: false,
    note: "Pago por uso. A assinatura do ChatGPT Plus não vale aqui: a API é cobrada à parte.",
  },
  {
    id: "google",
    label: "Gemini",
    company: "Google · grátis",
    keyHint: "Começa com AIza",
    models: [
      { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash (equilibrado, recomendado, grátis)" },
      { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (mais rápido, grátis)" },
      { id: "gemini-3.1-pro-preview", label: "Gemini 3.1 Pro (mais capaz, pode exigir plano pago)" },
    ],
    keyUrl: "https://aistudio.google.com/apikey",
    billingUrl: "https://console.cloud.google.com/billing/budgets",
    billingLabel: "Orçamentos no Google Cloud",
    steps: [
      "Entre no Google AI Studio com sua conta Google.",
      "Clique em Create API key, dê o nome TravessIA e copie a chave. Não precisa de cartão.",
      "Se um dia ativar o faturamento pago, crie um orçamento com alerta no Google Cloud.",
    ],
    free: true,
    note: "Há um limite de perguntas por minuto e por dia. No plano grátis, o Google pode usar o que você envia para melhorar os produtos dele, e pessoas podem revisar.",
  },
  {
    id: "groq",
    label: "Groq",
    company: "Groq · grátis",
    keyHint: "Começa com gsk_",
    models: [
      { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B (equilibrado, recomendado)" },
      { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B (bom em português)" },
      { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B (mais rápido)" },
    ],
    keyUrl: "https://console.groq.com/keys",
    billingUrl: "https://console.groq.com/settings/limits",
    billingLabel: "Seus limites na Groq",
    steps: [
      "Crie uma conta grátis no GroqCloud com seu e-mail ou conta Google.",
      "Em API Keys, clique em Create API Key, dê o nome TravessIA e copie a chave.",
      "Não precisa de cartão. Fique no plano gratuito (Free).",
    ],
    free: true,
    note: "Há um limite de perguntas por minuto e por dia. Respostas muito rápidas, mas os modelos são abertos e um pouco menos capazes que os pagos.",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    company: "Vários modelos · grátis",
    keyHint: "Começa com sk-or-",
    models: [
      { id: "openrouter/free", label: "Escolha automática entre os modelos grátis (recomendado)" },
    ],
    keyUrl: "https://openrouter.ai/settings/keys",
    billingUrl: "https://openrouter.ai/settings/privacy",
    billingLabel: "Privacidade no OpenRouter",
    steps: [
      "Crie uma conta grátis no OpenRouter.",
      "Em Settings > Privacy, permita os modelos gratuitos (sem isso eles não respondem).",
      "Em Keys, clique em Create Key, dê o nome TravessIA e, se quiser, coloque limite de crédito 0.",
      "Copie a chave. Não precisa de cartão.",
    ],
    free: true,
    note: "O limite diário é pequeno. O OpenRouter escolhe um modelo grátis a cada pergunta, então a qualidade varia. Os provedores dos modelos grátis podem guardar e usar o que você envia.",
  },
];

export const providerById = (id: string) => PROVIDERS.find((p) => p.id === id);
