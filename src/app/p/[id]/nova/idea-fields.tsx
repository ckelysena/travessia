"use client";

import { useRef } from "react";
import { DictateButton } from "@/components/dictate-button";

// Campos da nova ideia com microfone: a fala vira texto no campo, e a pessoa revisa antes de registrar.
export function IdeaFields() {
  const title = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLTextAreaElement>(null);

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="idea-title" className="font-semibold">A ideia em uma frase</label>
        <div className="flex items-start gap-2">
          <input ref={title} id="idea-title" name="title" required maxLength={200} className="h-12 min-w-0 flex-1 rounded-xl border-[1.5px] border-campo px-3.5 font-normal" />
          <DictateButton
            compact
            label="Falar a frase da ideia"
            className="shrink-0 items-center [&>button]:h-12"
            getValue={() => title.current?.value ?? ""}
            setValue={(v) => {
              if (title.current) title.current.value = v.slice(0, 200);
            }}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="idea-body" className="font-semibold">Conte mais (opcional)</label>
        <textarea ref={body} id="idea-body" name="body" rows={6} placeholder="O problema, para quem é, como funcionaria." className="rounded-xl border-[1.5px] border-campo px-3.5 py-3 font-normal" />
        <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
          <DictateButton
            label="Gravar áudio"
            getValue={() => body.current?.value ?? ""}
            setValue={(v) => {
              if (body.current) {
                body.current.value = v;
                body.current.scrollTop = body.current.scrollHeight;
              }
            }}
          />
          <span className="pt-3 text-[13px] text-tinta-suave">Fale e o texto aparece no campo. Revise antes de registrar.</span>
        </div>
      </div>
    </>
  );
}
