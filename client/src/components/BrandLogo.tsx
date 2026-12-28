type Props = {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  onClick?: () => void;
  className?: string;
};

export default function BrandLogo({
  size = "md",
  showWordmark = true,
  onClick,
  className = "",
}: Props) {
  const iconHeight = size === "sm" ? 36 : size === "md" ? 48 : 64;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2.5 select-none focus:outline-none group ${className}`}
      title="E-Find"
    >
      {/* Icon Mark */}
      <svg
        width={iconHeight * 1.05}
        height={iconHeight}
        viewBox="0 0 110 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="drop-shadow-sm shrink-0"
      >
        <defs>
          <linearGradient
            id="efindBagGrad"
            x1="20"
            y1="30"
            x2="75"
            y2="85"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#4DA3FF" />
            <stop offset="55%" stopColor="#0A6CFF" />
            <stop offset="100%" stopColor="#061A40" />
          </linearGradient>
          <linearGradient
            id="efindSwoosh"
            x1="10"
            y1="70"
            x2="95"
            y2="25"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#0A6CFF" />
            <stop offset="100%" stopColor="#4DA3FF" />
          </linearGradient>
        </defs>

        {/* Shopping bag handle */}
        <path
          d="M36 32C36 16 50 10 58 10C66 10 78 16 78 32"
          stroke="#061A40"
          strokeWidth="6"
          strokeLinecap="round"
        />

        {/* Bag body with E cutout feel */}
        <path d="M20 30H74L67 76H14L20 30Z" fill="#061A40" />
        <path d="M27 37H65L61 70H22L27 37Z" fill="url(#efindBagGrad)" />

        {/* Stylized E bars */}
        <path d="M30 40H58L57 46H31L30 40Z" fill="#061A40" />
        <path d="M29 52H54L53 58H28L29 52Z" fill="#061A40" />
        <path d="M27 64H51L50 70H26L27 64Z" fill="#061A40" />

        {/* Orbit swoosh */}
        <path
          d="M7 64C18 86 76 88 94 42C99 30 95 20 86 19C96 26 92 48 72 65C50 83 21 80 7 64Z"
          fill="url(#efindSwoosh)"
        />

        {/* Magnifying glass */}
        <circle
          cx="84"
          cy="66"
          r="11"
          fill="white"
          stroke="#061A40"
          strokeWidth="5"
        />
        <line
          x1="92"
          y1="74"
          x2="102"
          y2="86"
          stroke="#061A40"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
      </svg>

      {showWordmark && (
        <div className="flex flex-col items-start leading-none">
          <div className="flex items-baseline">
            <span
              className="efind-brand-text text-2xl sm:text-3xl"
              style={{
                background: "linear-gradient(180deg, #0A6CFF 0%, #061A40 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              E
            </span>
            <span className="efind-brand-text text-2xl sm:text-3xl text-[#061A40]">
              -Find
            </span>
          </div>
          <span className="mt-0.5 font-display italic text-[10px] sm:text-xs text-[#061A40]/80 tracking-wide">
            Discover. Shop Smarter.
          </span>
        </div>
      )}
    </button>
  );
}