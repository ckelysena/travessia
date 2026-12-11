import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, erro } = await searchParams;
  const nextPath = typeof next === "string" && next.startsWith("/") ? next : "/";

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-3xl bg-cartao p-8 shadow-sm">
        <h1 className="mb-1 text-3xl font-bold">Travessia</h1>
        <p className="mb-6 text-tinta-suave">Registre ideias e construa com outras pessoas.</p>
        {erro && (
          <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            O link expirou ou já foi usado. Peça um novo abaixo.
          </p>
        )}
        <LoginForm next={nextPath} />
      </div>
    </main>
  );
}
