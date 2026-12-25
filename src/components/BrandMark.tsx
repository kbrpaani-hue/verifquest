export function BrandMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {/* package pins */}
      <path
        d="M11 2.6v4.4M16 2.6v4.4M21 2.6v4.4M11 25v4.4M16 25v4.4M21 25v4.4M2.6 11H7M2.6 16H7M2.6 21H7M25 11h4.4M25 16h4.4M25 21h4.4"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* silicon die */}
      <rect x="7" y="7" width="18" height="18" rx="3.6" stroke="currentColor" strokeWidth="2" />
      {/* verification pass trace */}
      <path
        d="M11.3 16.5l3 3.7 6.4-7.9"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* pin-1 marker */}
      <circle cx="22.7" cy="9.3" r="1.5" fill="currentColor" />
    </svg>
  );
}
