import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Logo } from "@/components/logo";
import { signOut } from "@/app/login/actions";
import { ThemeToggle } from "@/components/theme";

// Topo do celular: logo e quem está logado.
export function MobileTop({ me, isAdmin }: { me: { name: string; initials: string; color: string }; isAdmin?: boolean }) {
  return (
    <div className="flex items-center justify-between px-5 pt-5 lg:hidden">
      <Link href="/" aria-label="TravessIA, início" className="no-underline">
        <Logo size={24} textSize={21} />
      </Link>
      <div className="flex items-center gap-3 text-xs">
        <ThemeToggle compact className="grid size-9 place-items-center rounded-full text-tinta-suave hover:text-tinta" />
        {isAdmin && <Link href="/admin" className="text-tinta-suave">Admin</Link>}
        <form action={signOut}>
          <button className="text-xs text-tinta-suave">Sair</button>
        </form>
        <Link href="/conta" aria-label={`Minha conta, ${me.name}`} className="no-underline">
          <Avatar initials={me.initials} color={me.color} />
        </Link>
      </div>
    </div>
  );
}
