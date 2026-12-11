# Travessia

App de ideação em equipe: registre ideias, receba contribuições de outras pessoas e use uma IA (com a sua própria chave) para pensar junto. Só a organizadora aprova, edita ou descarta. A IA nunca adiciona nada sozinha.

**Stack:** Next.js 16 (App Router, TypeScript, Tailwind 4) · Supabase (Auth, Postgres com RLS, Realtime) · Vercel · Vercel AI SDK.

## O que já existe

- Login sem senha por link no e-mail (Supabase Auth).
- Projetos: quem cria vira a organizadora; convite por link (14 dias).
- Ideias com autoria, cor por pessoa e status (pendente, aprovada, descartada).
- Regras no banco (RLS + gatilhos): só a organizadora muda status; ideias de outras pessoas e da IA entram pendentes; autoria não pode ser alterada.
- Histórico automático de toda criação, edição e decisão (`activity_log`).
- Tabela de chaves de API criptografadas (AES-256-GCM), acessível só pelo servidor.

## Como rodar localmente

1. `npm install`
2. Copie `.env.example` para `.env.local` e preencha com os dados do seu projeto Supabase.
3. Aplique o banco: cole `supabase/migrations/20261211000000_init.sql` no **SQL Editor** do Supabase e clique em **Run** (ou use `supabase db push` com a CLI).
4. `npm run dev` e abra http://localhost:3000

## Configuração do Supabase

- **Authentication › URL Configuration**: em *Site URL* coloque a URL do app (ex.: `https://travessia.vercel.app`) e em *Redirect URLs* adicione `http://localhost:3000/**` e `https://SEU-APP.vercel.app/**`.

## Estrutura

```
src/
  proxy.ts                 protege as rotas e renova a sessão
  lib/supabase/            clientes do navegador, do servidor e admin
  lib/crypto.ts            criptografia das chaves de API
  app/login/               tela de login
  app/auth/                retorno do link mágico
  app/page.tsx             lista de projetos
  app/p/[id]/              página do projeto
  app/convite/[token]/     aceitar convite
supabase/migrations/       esquema do banco
```
