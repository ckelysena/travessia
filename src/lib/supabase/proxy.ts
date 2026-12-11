import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { LAST_PROJECT_COOKIE } from "@/lib/last-project";

const PUBLIC_PATHS = ["/login", "/auth"];

export async function updateSession(request: NextRequest) {
  if (process.env.TRAVESSIA_MOCK === "1" && process.env.NODE_ENV !== "production") {
    return NextResponse.next({ request });
  }
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Não coloque código entre createServerClient e getClaims.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + "/"));

  // Quem entrou com senha provisória precisa criar a própria senha antes de usar o app.
  const mustChange = (user?.app_metadata as { must_change_password?: boolean } | undefined)?.must_change_password;
  if (user && mustChange && !isPublic && path !== "/conta") {
    const url = request.nextUrl.clone();
    url.pathname = "/conta";
    url.search = "?trocar=1";
    return NextResponse.redirect(url);
  }

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", path + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  // Lembra o último projeto aberto, para abrir direto nele na próxima entrada.
  const opened = user ? path.match(/^\/p\/([0-9a-f-]{36})(?:\/|$)/i) : null;
  if (opened) {
    response.cookies.set(LAST_PROJECT_COOKIE, opened[1], {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
      httpOnly: true,
    });
  }

  return response;
}
