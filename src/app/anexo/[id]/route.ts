import { NextResponse, type NextRequest } from "next/server";
import { ATTACHMENTS_BUCKET } from "@/lib/attachments";
import { requireUser } from "@/lib/data";

// Abre um anexo com um link temporário (1 minuto). Com ?baixar=1, baixa com o nome original.
export async function GET(request: NextRequest, { params }: RouteContext<"/anexo/[id]">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const { data: file } = await supabase.from("attachments").select("storage_path, file_name").eq("id", id).maybeSingle();
  if (!file) return new NextResponse("Este anexo não existe mais.", { status: 404 });
  const download = request.nextUrl.searchParams.get("baixar") === "1" ? file.file_name : undefined;
  const { data, error } = await supabase.storage.from(ATTACHMENTS_BUCKET).createSignedUrl(file.storage_path, 60, { download });
  if (error || !data) return new NextResponse("Não foi possível abrir o anexo. Tente de novo.", { status: 502 });
  const response = NextResponse.redirect(data.signedUrl);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
