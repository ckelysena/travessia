import Link from "next/link";
import { signOut } from "@/app/login/actions";

export function Header({ name, color }: { name: string; color: string }) {
  return (
    <header className="flex items-center justify-between px-6 py-4">
      <Link href="/" className="font-display text-xl font-bold">Travessia</Link>
      <div className="flex items-center gap-3">
        <span className="flex items-center gap-2 text-sm">
          <span aria-hidden className="size-3 rounded-full" style={{ background: color }} />
          {name}
        </span>
        <form action={signOut}>
          <button className="rounded-lg px-3 py-1.5 text-sm text-tinta-suave hover:bg-cartao">Sair</button>
        </form>
      </div>
    </header>
  );
}
