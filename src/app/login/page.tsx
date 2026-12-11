import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, erro } = await searchParams;
  const nextPath = typeof next === "string" && next.startsWith("/") ? next : "/";

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-[22px] bg-cartao p-8">
        <h1 className="m-0 mb-2" aria-label="Travessia"><Logo size={34} textSize={30} /></h1>
        <p className="mb-6 text-tinta-suave">Registre ideias e construa com outras pessoas, com a autoria de cada uma.</p>
        {erro && (
          <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            Não foi possível entrar por esse link. Entre com seu e-mail e senha.
          </p>
        )}
        <LoginForm next={nextPath} />
      </div>
    </main>
  );
}
