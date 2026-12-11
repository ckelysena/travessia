import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest, ctx: RouteContext<"/convite/[token]">) {
  const { token } = await ctx.params;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invite", { p_token: token });
  if (error || !data) {
    return new NextResponse("Este convite é inválido ou expirou. Peça um novo à organizadora.", {
      status: 410,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  return NextResponse.redirect(new URL(`/p/${data}`, request.url));
}
