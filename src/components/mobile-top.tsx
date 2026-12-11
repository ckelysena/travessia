import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Logo } from "@/components/logo";
import { signOut } from "@/app/login/actions";

// Topo do celular: logo e quem está logado.
export function MobileTop({ me }: { me: { name: string; initials: string; color: string } }) {
  return (
    <div className="flex items-center justify-between px-5 pt-5 lg:hidden">
      <Link href="/" aria-label="Travessia, início" className="no-underline">
        <Logo size={24} textSize={21} />
      </Link>
      <form action={signOut} className="flex items-center gap-2">
        <button className="text-xs text-tinta-suave">Sair</button>
        <Avatar initials={me.initials} color={me.color} label={me.name} />
      </form>
    </div>
  );
}
