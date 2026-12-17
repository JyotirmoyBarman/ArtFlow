export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="af-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset=".5" stopColor="#ec4899" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="#12121c" />
      <rect x="1" y="1" width="62" height="62" rx="17" fill="none" stroke="url(#af-g)" strokeOpacity=".35" strokeWidth="2" />
      <path d="M13 44c8-20 15-28 22-22s9 16 16 0" fill="none" stroke="url(#af-g)" strokeWidth="6" strokeLinecap="round" />
      <circle cx="47" cy="18" r="5" fill="url(#af-g)" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="leading-none">
        <span className="block font-display text-[19px] font-bold tracking-tight text-white">
          Art<span className="text-gradient">Flow</span>
        </span>
        <span className="hidden text-[10px] font-medium uppercase tracking-[0.2em] text-ink-400 sm:block">Create without limits</span>
      </span>
    </span>
  );
}
