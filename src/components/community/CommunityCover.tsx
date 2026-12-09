/**
 * Default community cover art: connected member dots around a letter mark. Used when
 * a community has no cover image, and on the homepage example card.
 */
const MEMBER_DOTS = [
  [160, 50, "var(--brand)"],
  [150, 140, "var(--good)"],
  [440, 45, "var(--warn)"],
  [455, 140, "var(--brand2)"],
  [230, 170, "var(--bad)"],
  [380, 172, "var(--brand)"],
] as const;

export function CommunityCoverArt({ mark = "C", idSuffix = "default" }: { mark?: string; idSuffix?: string }) {
  const grad = `cyt-comm-cover-${idSuffix}`;
  const glow = `cyt-comm-glow-${idSuffix}`;
  return (
    <svg
      viewBox="0 0 600 190"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    >
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1b2a4d" />
          <stop offset="1" stopColor="#2a1f55" />
        </linearGradient>
        <radialGradient id={glow} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="var(--brand2)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--brand2)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="600" height="190" fill={`url(#${grad})`} />
      <circle cx="300" cy="95" r="150" fill={`url(#${glow})`} />
      <g stroke="var(--brand)" strokeOpacity="0.45" strokeWidth="1.5">
        {MEMBER_DOTS.map(([x, y]) => (
          <line key={`l-${x}-${y}`} x1="300" y1="95" x2={x} y2={y} />
        ))}
        <line x1="160" y1="50" x2="150" y2="140" />
        <line x1="440" y1="45" x2="455" y2="140" />
      </g>
      {MEMBER_DOTS.map(([x, y, color]) => (
        <g key={`p-${x}-${y}`}>
          <circle cx={x} cy={y} r="15" fill={color} />
          <circle cx={x} cy={y - 4} r="5" fill="var(--bg)" fillOpacity="0.55" />
          <path d={`M${x - 8} ${y + 9} q8 -9 16 0`} fill="var(--bg)" fillOpacity="0.55" />
        </g>
      ))}
      <circle cx="300" cy="95" r="30" fill="var(--bg)" stroke="var(--brand2)" strokeWidth="3" />
      <text x="300" y="104" textAnchor="middle" fontSize="26" fontWeight="800" fill="var(--brand)" fontFamily="system-ui">
        {(mark.trim()[0] ?? "C").toUpperCase()}
      </text>
    </svg>
  );
}

/** Cover image if the community has one, otherwise the default art. */
export function CommunityCover({
  coverUrl,
  name,
  slug,
  className = "h-[150px]",
}: {
  coverUrl: string | null;
  name: string;
  slug: string;
  className?: string;
}) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <CommunityCoverArt mark={name} idSuffix={slug} />
      )}
    </div>
  );
}

export function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
