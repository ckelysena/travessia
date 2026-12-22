"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { registerAttachments } from "@/app/actions";
import { ClipIcon } from "@/components/logo";
import { ATTACHMENTS_BUCKET, fileExt, fileSize, MAX_FILE_BYTES, MAX_FILES, TOTAL_BYTES } from "@/lib/attachments";
import { createClient } from "@/lib/supabase/client";

// Envio de arquivos pela tela inicial. `children` é a escolha de projetos.
export function AttachmentForm({ userId, used, children }: { userId: string; used: number; children: React.ReactNode }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState<number | null>(null);
  const [over, setOver] = useState(false);
  const busy = sending !== null;

  function add(list: FileList | null) {
    const picked = Array.from(list ?? []);
    const tooBig = picked.filter((f) => f.size > MAX_FILE_BYTES);
    const empty = picked.filter((f) => f.size === 0);
    const ok = picked.filter(
      (f) => f.size > 0 && f.size <= MAX_FILE_BYTES && !files.some((x) => x.name === f.name && x.size === f.size),
    );
    const next = [...files, ...ok];
    const notes: string[] = [];
    if (tooBig.length) notes.push(`Passa de ${fileSize(MAX_FILE_BYTES)} e ficou de fora: ${tooBig.map((f) => f.name).join(", ")}.`);
    if (empty.length) notes.push(`Arquivo vazio, ficou de fora: ${empty.map((f) => f.name).join(", ")}.`);
    if (next.length > MAX_FILES) notes.push(`São até ${MAX_FILES} arquivos por vez. Envie os outros depois.`);
    setFiles(next.slice(0, MAX_FILES));
    setError(notes.join(" "));
    // Permite escolher de novo o mesmo arquivo depois de tirar da lista.
    if (input.current) input.current.value = "";
  }

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const element = e.currentTarget;
    const form = new FormData(element);
    const all = form.get("all") === "1";
    const projects = form.getAll("projects").map(String);
    if (!files.length) return setError("Escolha pelo menos um arquivo.");
    if (!all && !projects.length) return setError("Marque pelo menos um projeto, ou escolha “Todos os projetos”.");
    if (used + files.reduce((n, f) => n + f.size, 0) > TOTAL_BYTES) {
      return setError("Não cabe no espaço que resta. Exclua anexos antigos ou envie menos arquivos.");
    }

    setError("");
    const bucket = createClient().storage.from(ATTACHMENTS_BUCKET);
    const done: { path: string; name: string }[] = [];
    try {
      for (const [i, file] of files.entries()) {
        setSending(i + 1);
        const ext = fileExt(file.name);
        // O nome original fica no banco; no storage vai um nome sem acento nem repetição.
        const path = `${userId}/${crypto.randomUUID()}${ext ? `.${ext}` : ""}`;
        const { error: failed } = await bucket.upload(path, file, { contentType: file.type || undefined });
        if (failed) throw failed;
        done.push({ path, name: file.name });
      }
      const result = await registerAttachments({ files: done, description: String(form.get("description") ?? ""), all, projects });
      if (!result.ok) throw new Error("registro");
      router.push(`/?registrado=anexo&arquivos=${done.length}&n=${result.projects}${all ? "&todos=1" : ""}`);
      setFiles([]);
      setSending(null);
      element.reset();
      element.closest("details")?.removeAttribute("open");
    } catch {
      // Nada fica pela metade: tira o que já tinha subido (o que foi registrado o banco protege).
      if (done.length) await bucket.remove(done.map((d) => d.path)).catch(() => {});
      setError("O envio falhou e nada foi salvo. Confira a internet e tente de novo; os arquivos continuam na lista.");
      setSending(null);
    }
  }

  return (
    <form onSubmit={send} className="mt-4 flex flex-col gap-3.5" aria-busy={busy}>
      <fieldset disabled={busy} className="m-0 flex min-w-0 flex-col gap-3.5 border-0 p-0">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Arquivos</span>
          <label
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) add(e.dataTransfer.files); }}
            className={`flex min-h-24 cursor-pointer items-center justify-center gap-3 rounded-xl border-[1.5px] border-dashed px-4 py-5 text-[15px] hover:border-tinta has-focus-visible:border-tinta has-focus-visible:ring-2 has-focus-visible:ring-tinta ${over ? "border-tinta bg-fundo" : "border-campo"}`}
          >
            <input ref={input} type="file" multiple onChange={(e) => add(e.target.files)} className="sr-only" aria-describedby="anexo-limites" />
            <ClipIcon size={20} />
            <span>
              <strong className="font-semibold">Escolher arquivos</strong>
              <span className="hidden text-tinta-suave lg:inline"> ou arrastar para cá</span>
            </span>
          </label>
          <p id="anexo-limites" className="m-0 text-[13px] text-tinta-suave">
            Até {fileSize(MAX_FILE_BYTES)} por arquivo, {MAX_FILES} por vez. Espaço da equipe: {used ? fileSize(used) : "0 MB"} de {fileSize(TOTAL_BYTES)} em uso.
          </p>
        </div>

        {files.length > 0 && (
          <ul aria-label="Arquivos escolhidos" className="m-0 flex list-none flex-col gap-1.5 p-0">
            {files.map((f, i) => (
              <li key={`${f.name}-${f.size}`} className="flex items-center gap-3 rounded-xl bg-fundo py-1 pr-1 pl-3.5 text-sm">
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="shrink-0 text-tinta-suave">{fileSize(f.size)}</span>
                <button
                  type="button"
                  onClick={() => { setFiles(files.filter((_, j) => j !== i)); setError(""); }}
                  aria-label={`Tirar ${f.name} da lista`}
                  className="grid size-11 shrink-0 place-items-center rounded-[10px] text-lg text-tinta-suave hover:text-tinta"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}

        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Sobre o que é (opcional)
          <textarea name="description" rows={2} maxLength={1000} placeholder="Ex.: contrato revisado, telas de referência." className="rounded-xl border-[1.5px] border-campo bg-cartao px-3.5 py-3 font-normal" />
        </label>
        {children}
        <p className="m-0 text-[13px] text-tinta-suave">Aparece na aba Anexos de cada projeto escolhido, aguardando a aprovação de quem organiza.</p>
      </fieldset>
      {error && <p role="alert" className="m-0 rounded-xl bg-erro-fundo px-4 py-3 text-sm text-erro">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="min-h-11 self-start rounded-xl bg-botao px-5 font-semibold text-sobre-botao disabled:cursor-wait disabled:opacity-60"
      >
        <span aria-live="polite">{busy ? `Enviando ${sending} de ${files.length}…` : "Enviar anexos"}</span>
      </button>
    </form>
  );
}
