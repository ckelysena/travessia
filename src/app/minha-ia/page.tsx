import { Sidebar } from "@/components/sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { MobileTop } from "@/components/mobile-top";
import { getMe, getMyProjects } from "@/lib/data";

export default async function MyAiPage() {
  const [me, projects] = await Promise.all([getMe(), getMyProjects()]);
  const meView = me;
  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar projects={projects} me={meView} isAdmin={me.isAdmin} />
      <div className="min-w-0 flex-1 pb-24 lg:pb-0">
        <MobileTop me={meView} isAdmin={me.isAdmin} />
        <main className="flex max-w-[720px] flex-col gap-4 px-5 pt-6 pb-10 lg:px-8 lg:pt-7">
          <h1 className="m-0 text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[44px]">Minha IA</h1>
          <p className="m-0 text-tinta-suave">
            Aqui você vai colar a sua própria chave de API (Claude, ChatGPT ou Gemini). Ela fica criptografada no servidor e só é usada nas conversas que você iniciar.
          </p>
          <div className="flex flex-col gap-2 rounded-[18px] border-2 border-dashed border-[#D9A21B] bg-[#FBF3DC] p-5">
            <strong>Em construção</strong>
            <p className="m-0 text-[#5C4A12]">
              Esta tela é a próxima a ficar pronta. Enquanto isso, use o Travessia normalmente: a IA é opcional e nada depende dela.
            </p>
          </div>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
