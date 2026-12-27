type Props = {
  className?: string;
  size?: number;
  showWordmark?: boolean;
};

export function EskiLogo({ className, size = 36, showWordmark = true }: Props) {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className ?? ""}`} aria-label="Eski">
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="eski-g" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop stopColor="#1F7A5A" />
            <stop offset="1" stopColor="#14543E" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="44" height="44" rx="14" fill="url(#eski-g)" />
        <path
          d="M16 15.5H30.5M16 24H27.5M16 32.5H30.5"
          stroke="white"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="32.5" cy="30.5" r="7.5" fill="#ECFDF7" />
        <path
          d="M29.2 30.6L31.6 33L36 28.2"
          stroke="#167A58"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span className="text-[1.35rem] font-semibold tracking-tight text-slate-900">
          Eski
        </span>
      )}
    </div>
  );
}
