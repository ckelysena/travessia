import { Sidebar } from "@/components/sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { MobileTop } from "@/components/mobile-top";
import { getMe, getMyProjects } from "@/lib/data";
import { signOut } from "@/app/login/actions";
import { NameForm, PasswordForm } from "./forms";

export default async function AccountPage() {
  const [me, projects] = await Promise.all([getMe(), getMyProjects()]);
  return (
    <div className="flex min-h-dvh w-full">
      <Sidebar projects={projects} me={me} isAdmin={me.isAdmin} />
      <div className="min-w-0 flex-1 pb-24 lg:pb-0">
        <MobileTop me={me} isAdmin={me.isAdmin} />
        <main className="flex max-w-[640px] flex-col gap-5 px-5 pt-6 pb-10 lg:px-8 lg:pt-7">
          <h1 className="m-0 text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[44px]">Minha conta</h1>
          <NameForm name={me.name} />
          <PasswordForm />
          <form action={signOut}>
            <button className="min-h-11 rounded-xl border-[1.5px] border-tinta px-5 font-semibold">Sair deste aparelho</button>
          </form>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
