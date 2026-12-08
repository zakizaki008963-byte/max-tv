export function MaxBadge({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="mb-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent-2)" />
          <stop offset="0.55" stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--accent-deep)" />
        </linearGradient>
        <linearGradient id="mb-shine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#mb-g)" />
      <rect x="2" y="2" width="60" height="30" rx="16" fill="url(#mb-shine)" />
      <path d="M26 20.5 45 32 26 43.5Z" fill="#171307" />
      <path d="M26 20.5 45 32 26 43.5Z" fill="#fff" opacity="0.9" transform="translate(-1.5 0) scale(0.92) translate(2 1.8)" />
      <rect x="2" y="2" width="60" height="60" rx="16" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
    </svg>
  );
}

export function MaxLogo({ size = 44, withWord = true }: { size?: number; withWord?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none" dir="ltr">
      <MaxBadge size={size} />
      {withWord && (
        <div className="leading-none">
          <div className="font-display text-white" style={{ fontSize: size * 0.78, letterSpacing: "0.04em" }}>
            MAX<span className="accent-text"> TV</span>
          </div>
          <div className="text-[0.55em] tracking-[0.42em] text-white/70 font-bold" style={{ fontSize: size * 0.2 }}>
            — STREAM —
          </div>
        </div>
      )}
    </div>
  );
}

export function CatAvatar({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden className="rounded-[22%]">
      <defs>
        <radialGradient id="cat-bg" cx="0.5" cy="0.35" r="1">
          <stop offset="0" stopColor="#ff6a4d" />
          <stop offset="1" stopColor="#c81e1e" />
        </radialGradient>
        <linearGradient id="cat-fur" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b9bcc4" />
          <stop offset="1" stopColor="#8a8e99" />
        </linearGradient>
      </defs>
      <rect width="96" height="96" fill="url(#cat-bg)" />
      {/* hoodie */}
      <path d="M18 96c2-20 14-30 30-30s28 10 30 30Z" fill="#a41616" />
      <path d="M30 70c4-6 10-9 18-9s14 3 18 9c-5 5-11 8-18 8s-13-3-18-8Z" fill="#7f1010" />
      {/* ears */}
      <path d="M26 34 22 12l20 10Z" fill="url(#cat-fur)" />
      <path d="M70 34 74 12 54 22Z" fill="url(#cat-fur)" />
      <path d="M28 30 26 18l10 5Z" fill="#e8a0a0" />
      <path d="M68 30 70 18l-10 5Z" fill="#e8a0a0" />
      {/* head */}
      <ellipse cx="48" cy="44" rx="26" ry="23" fill="url(#cat-fur)" />
      <ellipse cx="48" cy="52" rx="17" ry="13" fill="#e9e6df" />
      {/* 3D glasses */}
      <rect x="24" y="36" width="48" height="14" rx="5" fill="#f4f1ea" />
      <rect x="27" y="38.5" width="20" height="9" rx="3" fill="#2b6fd4" />
      <rect x="49" y="38.5" width="20" height="9" rx="3" fill="#d43a2b" />
      <rect x="27" y="38.5" width="20" height="3.5" rx="2" fill="#fff" opacity="0.35" />
      <rect x="49" y="38.5" width="20" height="3.5" rx="2" fill="#fff" opacity="0.35" />
      {/* nose + mouth */}
      <path d="M45 55h6l-3 4Z" fill="#e2707a" />
      <path d="M42 62c2 2 4 2 6 0 2 2 4 2 6 0" stroke="#5c5f68" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      {/* whiskers */}
      <g stroke="#ffffffcc" strokeWidth="1.4" strokeLinecap="round">
        <path d="M20 50h12M21 55h11" />
        <path d="M76 50H64M75 55H64" />
      </g>
    </svg>
  );
}

export function ProfileAvatar({ hue, size = 64, label }: { hue: number; size?: number; label?: string }) {
  return (
    <div
      className="rounded-[24%] grid place-items-center font-display text-white/90 shadow-inner"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `linear-gradient(140deg, hsl(${hue} 70% 55%), hsl(${(hue + 40) % 360} 75% 32%))`,
      }}
    >
      {label?.charAt(0) ?? "؟"}
    </div>
  );
}
