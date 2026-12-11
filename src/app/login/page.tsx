import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme";
import { BridgeScene } from "./bridge-scene";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, erro } = await searchParams;
  const nextPath = typeof next === "string" && next.startsWith("/") ? next : "/";

  return (
    <main className="login flex flex-1 flex-col px-5 py-5 sm:px-10 sm:py-8">
      <header className="flex items-center justify-between">
        <Logo size={28} textSize={22} />
        <ThemeToggle className="min-h-10 rounded-full border-[1.5px] border-campo px-3.5 text-sm font-semibold text-tinta hover:bg-cartao" />
      </header>

      <div className="mx-auto grid w-full max-w-[1080px] flex-1 items-center gap-8 py-8 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <section className="flex flex-col gap-4 lg:gap-6">
          <BridgeScene className="w-full max-w-[520px] max-lg:max-w-[300px]" />
          <h1 className="m-0 max-w-[16ch] font-display text-[clamp(2rem,5vw,3.6rem)] leading-[1.02] font-extrabold tracking-[-0.03em]">
            Cada ideia guarda quem a fez crescer.
          </h1>
          <p className="m-0 max-w-[44ch] text-[17px] text-tinta-suave">
            Registre ideias, receba contribuições e veja de quem é cada parte, com a cor de cada pessoa.
          </p>
        </section>

        <section aria-labelledby="entrar" className="w-full max-w-[420px] rounded-[24px] border border-linha bg-cartao p-7 sm:p-9 lg:justify-self-end">
          <h2 id="entrar" className="m-0 mb-1 text-[26px] font-bold">Entrar</h2>
          <p className="mt-0 mb-6 text-tinta-suave">Use o e-mail e a senha que o administrador cadastrou para você.</p>
          {erro && (
            <p role="alert" className="mb-4 rounded-xl bg-erro-fundo p-3 text-sm text-erro">
              Não foi possível entrar por esse link. Entre com seu e-mail e senha.
            </p>
          )}
          <LoginForm next={nextPath} />
        </section>
      </div>
    </main>
  );
}
