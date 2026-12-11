// Ponte feita de fios: cada fio é a cor de uma pessoa, e juntos eles formam o arco
// que liga uma margem à outra. É a mesma ideia da faixa de autoria do app.
const STRANDS = [
  { color: "#3B5BDB", a: -34, b: 86 },
  { color: "#C2410C", a: 86, b: -34 },
  { color: "#2B8A3E", a: 4, b: 56 },
  { color: "#A61E78", a: 56, b: 4 },
  { color: "#F0B429", a: 30, b: 30, dashed: true },
];

// Estrelas só aparecem à noite.
const STARS = [
  [40, 34, 1.4], [92, 70, 1], [150, 22, 1.2], [214, 58, 0.9], [268, 18, 1.5], [330, 64, 1],
  [388, 30, 1.2], [446, 72, 0.9], [492, 26, 1.3], [120, 110, 0.8], [360, 118, 0.8], [470, 120, 1],
];

export function BridgeScene({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 520 300" className={className} role="presentation" aria-hidden="true">
      <g className="hidden dark:inline">
        {STARS.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#ECEBF4" opacity={0.35 + (i % 3) * 0.2} />
        ))}
      </g>

      {/* margens */}
      <path d="M0 232h96" stroke="var(--color-tinta)" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M520 232h-96" stroke="var(--color-tinta)" strokeWidth="5" fill="none" strokeLinecap="round" />

      {/* fios que formam o arco */}
      {STRANDS.map((s, i) => (
        <path
          key={s.color}
          className="strand"
          style={{ animationDelay: `${180 + i * 140}ms` }}
          d={`M96 232 C 168 ${100 - s.a}, 352 ${100 - s.b}, 424 232`}
          stroke={s.color}
          strokeWidth={s.dashed ? 3.5 : 4}
          strokeDasharray={s.dashed ? "0.004 0.022" : undefined}
          fill="none"
          strokeLinecap="round"
          pathLength={1}
        />
      ))}

      {/* pessoas nas pontas */}
      <circle cx="96" cy="232" r="11" fill="#7C93F0" />
      <circle cx="424" cy="232" r="11" fill="#F0B429" />

      {/* água */}
      <g stroke="var(--color-linha)" strokeWidth="3" strokeLinecap="round">
        <path d="M140 262h70M250 262h120" />
        <path d="M120 282h40M196 282h150M384 282h30" />
      </g>
    </svg>
  );
}
