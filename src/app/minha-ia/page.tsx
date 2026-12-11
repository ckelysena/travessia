import { Sidebar } from "@/components/sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { MobileTop } from "@/components/mobile-top";
import { getMe, getMyProjects } from "@/lib/data";
import { getAiStatus } from "@/lib/ai";
import { providerById } from "@/lib/ai-providers";
import { shortDate } from "@/lib/format";
import { removeAiKey } from "./actions";
import { AiKeyForm } from "./ai-key-form";

const CARE = [
  ["É opcional.", "Tudo no TravessIA funciona sem IA. Conecte só se quiser conversar sobre as ideias."],
  ["Grátis tem limites.", "Gemini, Groq e OpenRouter têm plano grátis, mas com um número máximo de perguntas por minuto e por dia. Quando acabar, é só esperar."],
  ["Grátis pode custar privacidade.", "Nos planos grátis, o serviço pode guardar e usar o que você envia para treinar ou melhorar os modelos. Use um plano pago se o projeto tiver informação sigilosa."],
  ["Nos pagos, você paga pelo uso.", "Claude e ChatGPT cobram cada pergunta na sua conta do serviço, não no TravessIA. Defina um limite de gasto mensal lá antes de começar."],
  ["Crie uma chave só para o TravessIA.", "Assim, se algo parecer estranho, você apaga essa chave no site do serviço sem afetar outros usos."],
  ["Nunca compartilhe a chave.", "Não envie por e-mail, WhatsApp ou chat, nem para alguém da equipe. Quem tem a chave gasta o seu crédito."],
  ["As ideias vão para o serviço escolhido.", "Quando você conversa, as ideias e contribuições do projeto são enviadas à empresa da IA escolhida para gerar a resposta. Não use se o projeto tiver informação que não pode sair da empresa."],
  ["Se suspeitar de algo, apague a chave.", "Apague no site do serviço e clique em “Remover minha chave” aqui. Depois é só criar outra."],
];

export default async function MyAiPage() {
  const [me, projects] = await Promise.all([getMe(), getMyProjects()]);
  const status = await getAiStatus(me.id);
  const info = status.state !== "none" ? providerById(status.provider) : undefined;

  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar projects={projects} me={me} isAdmin={me.isAdmin} />
      <div className="min-w-0 flex-1 pb-24 lg:pb-0">
        <MobileTop me={me} isAdmin={me.isAdmin} />
        <main className="grid max-w-[1100px] grid-cols-[minmax(0,1fr)] gap-6 px-5 pt-6 pb-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:px-8 lg:pt-7">
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="m-0 text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[44px]">Minha IA</h1>
              <p className="mt-1.5 text-tinta-suave">
                Use a sua própria conta de IA, grátis ou paga. O TravessIA envia as ideias do projeto junto com cada pergunta.
              </p>
            </div>

            {status.state === "ok" && info && (
              <div className="flex flex-wrap items-center gap-3 rounded-[14px] bg-aprovado-fundo p-4 text-aprovado-tinta">
                <span className="size-2.5 rounded-full bg-aprovado" aria-hidden="true" />
                <span className="flex-1">
                  <strong>{info.label} conectado</strong> · chave {status.hint} · {info.models.find((m) => m.id === status.model)?.label.split(" (")[0] ?? status.model} · salvo em {shortDate(status.updatedAt)}
                </span>
                <form action={removeAiKey}>
                  <button className="min-h-10 rounded-[10px] px-3 text-sm font-semibold text-erro hover:bg-erro-fundo">Remover minha chave</button>
                </form>
              </div>
            )}
            {status.state === "unreadable" && (
              <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[14px] bg-erro-fundo p-4 text-erro">
                <span className="flex-1">
                  <strong>Sua chave precisa ser colada de novo.</strong> A proteção do servidor foi trocada e a chave salva ({status.hint}) não pode mais ser lida.
                </span>
                <form action={removeAiKey}>
                  <button className="min-h-10 rounded-[10px] px-3 text-sm font-semibold text-erro underline">Remover a antiga</button>
                </form>
              </div>
            )}

            <AiKeyForm current={status.state === "ok" ? { provider: status.provider, model: status.model } : undefined} />
          </div>

          <aside aria-label="Cuidados" className="flex flex-col gap-3 self-start rounded-[18px] border-2 border-dashed border-ia-borda bg-ia-fundo p-5">
            <h2 className="m-0 flex items-center gap-2 text-xl font-bold">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--color-ia-tinta)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 2 20h20L12 3Z" /><path d="M12 10v4M12 17.5v.01" /></svg>
              Antes de conectar
            </h2>
            <ul className="m-0 flex list-none flex-col gap-3 p-0 text-sm text-ia-tinta">
              {CARE.map(([t, d]) => (
                <li key={t} className="flex gap-2.5">
                  <span className="mt-[7px] size-2 shrink-0 rounded-full bg-ia" aria-hidden="true" />
                  <span><strong className="text-tinta">{t}</strong> {d}</span>
                </li>
              ))}
            </ul>
            <p className="m-0 rounded-xl bg-cartao/70 p-3 text-sm text-tinta">
              <strong>Ninguém da equipe vê sua chave.</strong> Ela fica criptografada no servidor e é usada só nas conversas que você iniciar. O que a IA sugerir só entra numa ideia depois da aprovação de quem organiza o projeto.
            </p>
          </aside>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
