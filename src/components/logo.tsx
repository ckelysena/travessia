export function BridgeIcon({ size = 30, ink = "var(--color-tinta)" }: { size?: number; ink?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
      <path d="M4 22C8 10 22 10 26 22" stroke={ink} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M2 24h26" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="4" cy="22" r="3.2" fill="#7C93F0" />
      <circle cx="26" cy="22" r="3.2" fill="#F0B429" />
    </svg>
  );
}

export function Logo({
  size = 30,
  ink = "var(--color-tinta)",
  accent = "var(--ia-borda)",
  textSize = 24,
}: {
  size?: number;
  ink?: string;
  accent?: string;
  textSize?: number;
}) {
  return (
    <span className="flex items-center gap-2.5">
      <BridgeIcon size={size} ink={ink} />
      <span className="font-display font-extrabold tracking-[-0.02em]" style={{ fontSize: textSize, color: ink }}>
        travess<span style={{ color: accent }}>IA</span>
      </span>
    </span>
  );
}

export function SparkIcon({ size = 18, stroke = "#1C1B29" }: { size?: number; stroke?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />
    </svg>
  );
}

export function ChatIcon({ size = 18, stroke = "currentColor" }: { size?: number; stroke?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5h16v11H9l-5 4z" />
    </svg>
  );
}

export function ToolIcon({ size = 18, stroke = "currentColor" }: { size?: number; stroke?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" />
    </svg>
  );
}

export function ClipIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L14.5 7" />
    </svg>
  );
}
