"use client";

import { useEffect, useRef, useState } from "react";

// Ditado por voz com o reconhecimento de fala do próprio navegador (Chrome, Edge, Safari no
// iPhone e no Mac). Funciona sem chave de IA: o texto cai no campo e a pessoa revisa antes de enviar.

type Result = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { results: ArrayLike<Result> };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionCtor = new () => Recognition;

function getRecognition(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERRORS: Record<string, string> = {
  "not-allowed":
    "O navegador não deixou usar o microfone. Permita o microfone para este site. No iPhone, veja também se o Ditado está ligado em Ajustes > Geral > Teclado.",
  "service-not-allowed":
    "O navegador não deixou usar o microfone. Permita o microfone para este site. No iPhone, veja também se o Ditado está ligado em Ajustes > Geral > Teclado.",
  "audio-capture": "Não encontrei um microfone neste aparelho.",
  "no-speech": "Não ouvi nada. Toque no microfone e fale de novo.",
  network: "O ditado precisa de internet. Verifique a conexão e tente de novo.",
};

const UNSUPPORTED =
  "Este navegador não transforma fala em texto. Use o Chrome, o Edge ou o Safari, ou toque no microfone do teclado do celular.";

function join(base: string, said: string) {
  const s = said.trim();
  if (!s) return base;
  if (!base.trim()) return s.charAt(0).toUpperCase() + s.slice(1);
  return /\s$/.test(base) ? base + s : `${base} ${s}`;
}

function MicIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </svg>
  );
}

export function DictateButton({
  getValue,
  setValue,
  label = "Falar",
  compact = false,
  className = "",
  onListeningChange,
  stopKey,
}: {
  getValue: () => string;
  setValue: (v: string) => void;
  label?: string;
  // Só o ícone (para caber ao lado de um campo de uma linha).
  compact?: boolean;
  className?: string;
  onListeningChange?: (listening: boolean) => void;
  // Mude este número para encerrar a gravação (ex.: quando a mensagem é enviada).
  stopKey?: number;
}) {
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  // A pessoa ainda quer gravar? (o navegador encerra sozinho depois de uma pausa; aí religamos)
  const wanted = useRef(false);
  const heard = useRef(false);

  useEffect(
    () => () => {
      wanted.current = false;
      rec.current?.abort();
    },
    [],
  );
  useEffect(() => onListeningChange?.(listening), [listening, onListeningChange]);
  useEffect(() => {
    if (!stopKey) return;
    wanted.current = false;
    rec.current?.abort();
  }, [stopKey]);

  const stop = () => {
    wanted.current = false;
    rec.current?.stop();
  };

  // Uma rodada curta de escuta (continuous = false). Rodadas curtas funcionam bem no Safari do
  // iPhone, onde o modo contínuo às vezes não devolve texto nenhum.
  const listen = (Ctor: RecognitionCtor, first: boolean) => {
    const r = new Ctor();
    r.lang = "pt-BR";
    r.continuous = false;
    r.interimResults = true;
    const base = getValue();
    let failed = false;
    // Refaz o texto da rodada a cada resultado: evita repetir trechos (o Safari às vezes reenvia).
    r.onresult = (e) => {
      let said = "";
      for (let i = 0; i < e.results.length; i++) said += e.results[i][0].transcript;
      if (said.trim()) heard.current = true;
      setValue(join(base, said));
    };
    r.onerror = (e) => {
      if (e.error === "aborted") return;
      // "no-speech" no meio da gravação só quer dizer pausa: continua ouvindo.
      if (e.error === "no-speech" && heard.current) return;
      failed = true;
      wanted.current = false;
      setMessage(ERRORS[e.error] ?? `Não consegui ouvir agora (${e.error}). Tente de novo.`);
    };
    r.onend = () => {
      if (rec.current === r) rec.current = null;
      if (wanted.current && !failed) {
        listen(Ctor, false);
        return;
      }
      wanted.current = false;
      setListening(false);
      if (!failed && !heard.current) setMessage(ERRORS["no-speech"]);
    };
    rec.current = r;
    try {
      r.start();
      if (first) setListening(true);
    } catch {
      rec.current = null;
      wanted.current = false;
      setListening(false);
      setMessage("Não consegui ligar o microfone. Tente de novo.");
    }
  };

  const start = () => {
    setMessage(null);
    const Ctor = getRecognition();
    if (!Ctor) {
      setMessage(UNSUPPORTED);
      return;
    }
    wanted.current = true;
    heard.current = false;
    listen(Ctor, true);
  };

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={listening ? stop : start}
        aria-pressed={listening}
        aria-label={listening ? "Parar de gravar" : compact ? label : undefined}
        title={listening ? "Parar de gravar" : label}
        className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-[1.5px] font-semibold ${compact ? "min-w-11 px-2.5" : "px-3.5"} ${
          listening ? "border-erro bg-erro-fundo text-erro" : "border-campo bg-cartao text-tinta"
        }`}
      >
        {listening ? (
          <span className="relative flex size-3" aria-hidden="true">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-erro opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-3 rounded-full bg-erro" />
          </span>
        ) : (
          <MicIcon />
        )}
        {!compact && <span>{listening ? "Ouvindo… toque para parar" : label}</span>}
      </button>
      {listening && compact && <span className="text-xs font-semibold text-erro" role="status">Ouvindo…</span>}
      {message && (
        <p role="alert" className="m-0 max-w-[420px] text-[13px] text-erro">
          {message}
        </p>
      )}
    </div>
  );
}
