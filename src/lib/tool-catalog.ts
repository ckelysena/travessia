// Ferramentas comuns para construir e manter sistemas, pensadas como DevOps:
// do código à entrega, da nuvem ao monitoramento. Aparecem na lista suspensa
// de "Nova ferramenta"; a pessoa sempre pode escolher "Outra" e digitar.

export type CatalogTool = { name: string; description: string; link: string };
export type CatalogGroup = { category: string; tools: CatalogTool[] };

const t = (name: string, description: string, link: string): CatalogTool => ({ name, description, link });

export const TOOL_CATALOG: CatalogGroup[] = [
  {
    category: "Código e versões",
    tools: [
      t("GitHub", "Guardar o código, revisar mudanças e acompanhar tarefas da equipe.", "https://github.com"),
      t("GitLab", "Guardar o código com esteira de entrega já embutida.", "https://gitlab.com"),
      t("Bitbucket", "Guardar o código, integrado ao Jira.", "https://bitbucket.org"),
    ],
  },
  {
    category: "Entrega automática (CI/CD)",
    tools: [
      t("GitHub Actions", "Testar e publicar o sistema sozinho a cada mudança no código.", "https://github.com/features/actions"),
      t("GitLab CI/CD", "Testar e publicar o sistema sozinho, dentro do GitLab.", "https://docs.gitlab.com/ci/"),
      t("Jenkins", "Servidor de automação para testar e publicar.", "https://www.jenkins.io"),
      t("CircleCI", "Esteira de testes e publicação na nuvem.", "https://circleci.com"),
      t("Argo CD", "Publicar no Kubernetes a partir do que está no Git.", "https://argo-cd.readthedocs.io"),
    ],
  },
  {
    category: "Contêineres e orquestração",
    tools: [
      t("Docker", "Empacotar o sistema para rodar igual em qualquer máquina.", "https://www.docker.com"),
      t("Docker Compose", "Subir vários serviços juntos (app, banco, fila) com um comando.", "https://docs.docker.com/compose/"),
      t("Kubernetes", "Rodar e escalar muitos contêineres com segurança.", "https://kubernetes.io"),
      t("Helm", "Instalar e atualizar aplicações no Kubernetes.", "https://helm.sh"),
    ],
  },
  {
    category: "Infraestrutura como código",
    tools: [
      t("Terraform", "Descrever servidores, redes e bancos em arquivos e criar tudo sozinho.", "https://www.terraform.io"),
      t("OpenTofu", "Alternativa aberta ao Terraform.", "https://opentofu.org"),
      t("Ansible", "Configurar servidores de forma automática e repetível.", "https://www.ansible.com"),
      t("Pulumi", "Criar a infraestrutura usando linguagem de programação.", "https://www.pulumi.com"),
    ],
  },
  {
    category: "Nuvem e hospedagem",
    tools: [
      t("Vercel", "Publicar o site ou app web a cada mudança no código.", "https://vercel.com"),
      t("Netlify", "Hospedar sites e apps web com publicação automática.", "https://www.netlify.com"),
      t("AWS", "Nuvem da Amazon: servidores, arquivos, bancos e muito mais.", "https://aws.amazon.com"),
      t("Google Cloud", "Nuvem do Google: servidores, bancos e IA.", "https://cloud.google.com"),
      t("Microsoft Azure", "Nuvem da Microsoft.", "https://azure.microsoft.com"),
      t("Cloudflare", "Domínio, DNS, proteção contra ataques e site mais rápido.", "https://www.cloudflare.com"),
      t("Render", "Hospedar apps, bancos e tarefas agendadas de forma simples.", "https://render.com"),
      t("DigitalOcean", "Servidores e bancos na nuvem com preço previsível.", "https://www.digitalocean.com"),
    ],
  },
  {
    category: "Banco de dados",
    tools: [
      t("Supabase", "Banco Postgres com login, arquivos e tempo real prontos.", "https://supabase.com"),
      t("PostgreSQL", "Banco de dados relacional robusto e gratuito.", "https://www.postgresql.org"),
      t("MySQL", "Banco de dados relacional muito usado.", "https://www.mysql.com"),
      t("MongoDB", "Banco de dados de documentos.", "https://www.mongodb.com"),
      t("Redis", "Memória rápida para cache, filas e sessões.", "https://redis.io"),
      t("Firebase", "Banco, login e hospedagem do Google.", "https://firebase.google.com"),
    ],
  },
  {
    category: "Monitoramento e logs",
    tools: [
      t("Sentry", "Avisar quando o sistema dá erro, com o detalhe do que aconteceu.", "https://sentry.io"),
      t("Grafana", "Painéis para acompanhar o sistema e o negócio.", "https://grafana.com"),
      t("Prometheus", "Coletar métricas do sistema (uso, lentidão, quedas).", "https://prometheus.io"),
      t("Datadog", "Monitoramento completo: métricas, logs e alertas.", "https://www.datadoghq.com"),
      t("Better Stack", "Ver se o site está no ar e receber alerta quando cair.", "https://betterstack.com"),
    ],
  },
  {
    category: "Segurança e segredos",
    tools: [
      t("HashiCorp Vault", "Guardar senhas e chaves do sistema com segurança.", "https://www.vaultproject.io"),
      t("Doppler", "Gerenciar as variáveis secretas de cada ambiente.", "https://www.doppler.com"),
      t("Snyk", "Achar falhas de segurança nas bibliotecas usadas.", "https://snyk.io"),
      t("Dependabot", "Atualizar bibliotecas com falha de segurança sozinho.", "https://github.com/dependabot"),
    ],
  },
  {
    category: "Testes e qualidade",
    tools: [
      t("Playwright", "Testar as telas do sistema como se fosse uma pessoa usando.", "https://playwright.dev"),
      t("Vitest", "Testes automáticos rápidos do código.", "https://vitest.dev"),
      t("SonarQube", "Medir a qualidade do código e apontar problemas.", "https://www.sonarsource.com/products/sonarqube/"),
    ],
  },
  {
    category: "Login e acesso",
    tools: [
      t("Supabase Auth", "Login por e-mail, senha e redes sociais.", "https://supabase.com/auth"),
      t("Auth0", "Login e controle de acesso prontos.", "https://auth0.com"),
      t("Clerk", "Telas de login e cadastro prontas.", "https://clerk.com"),
      t("Keycloak", "Login centralizado, de código aberto.", "https://www.keycloak.org"),
    ],
  },
  {
    category: "Automação e integrações",
    tools: [
      t("n8n", "Ligar sistemas e automatizar tarefas sem muito código.", "https://n8n.io"),
      t("Zapier", "Automatizar tarefas entre aplicativos.", "https://zapier.com"),
      t("Make", "Fluxos de automação visuais entre aplicativos.", "https://www.make.com"),
    ],
  },
  {
    category: "Alertas e comunicação",
    tools: [
      t("Slack", "Conversa da equipe e alertas do sistema.", "https://slack.com"),
      t("Discord", "Conversa da equipe e alertas do sistema.", "https://discord.com"),
      t("PagerDuty", "Chamar quem está de plantão quando algo cai.", "https://www.pagerduty.com"),
    ],
  },
  {
    category: "Gestão do trabalho",
    tools: [
      t("Jira", "Organizar tarefas e entregas da equipe.", "https://www.atlassian.com/software/jira"),
      t("Linear", "Organizar tarefas e entregas de forma simples.", "https://linear.app"),
      t("Trello", "Quadro de tarefas em colunas.", "https://trello.com"),
      t("Notion", "Documentos, wiki e tarefas num só lugar.", "https://www.notion.so"),
    ],
  },
  {
    category: "Pagamentos",
    tools: [
      t("Stripe", "Receber pagamentos e assinaturas online.", "https://stripe.com"),
      t("Mercado Pago", "Receber por Pix, cartão e boleto.", "https://www.mercadopago.com.br"),
      t("Pagar.me", "Receber pagamentos online no Brasil.", "https://pagar.me"),
    ],
  },
  {
    category: "Inteligência artificial",
    tools: [
      t("Claude (Anthropic)", "IA para conversar, resumir e escrever.", "https://www.anthropic.com"),
      t("OpenAI", "IA do ChatGPT para o sistema.", "https://openai.com"),
      t("Google Gemini", "IA do Google, com plano grátis.", "https://ai.google.dev"),
    ],
  },
];
