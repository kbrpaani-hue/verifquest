const DIE_PINS_TOP = [16, 30, 44, 58, 74, 88, 102];
const DIE_PINS_SIDE = [16, 30, 44, 58, 74, 88, 102];

/**
 * Decorative PCB + silicon die artwork for the dashboard hero.
 * Pure inline SVG so it renders identically offline (web, PWA, APK).
 */
export function HeroCircuit() {
  return (
    <svg
      className="hero-circuit"
      viewBox="0 0 640 360"
      fill="none"
      preserveAspectRatio="xMaxYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      {/* copper + signal traces */}
      <g stroke="#67e8f9" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M236 44H352l32 32h48" opacity="0.26" />
        <path d="M224 96h94l48 48h66" opacity="0.34" />
        <path d="M200 150h86l46 46v64" opacity="0.2" />
        <path d="M226 250h74l48-48v-22" opacity="0.3" />
        <path d="M294 334h68l38-38h60" opacity="0.32" />
        <path d="M406 334v-28l34-32" opacity="0.2" />
        <path d="M566 38v54l20 20v44" opacity="0.3" />
        <path d="M626 88h-46l-24 24" opacity="0.22" />
        <path d="M590 236h-34l-36 36h-58" opacity="0.36" />
        <path d="M580 322h-48l-38-38" opacity="0.24" />
        <path d="M566 270h38v34" opacity="0.2" />
        <path d="M322 18v42l26 26" opacity="0.2" />
        <path d="M164 302h72l34 32" opacity="0.24" />
        <path d="M400 18h52l24 24h28" opacity="0.22" />
      </g>
      <g stroke="#f6b95a" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M276 26h54l30 30h48" opacity="0.4" />
        <path d="M178 196h76l36 36h24" opacity="0.3" />
        <path d="M606 192h-30l-22-22v-28" opacity="0.38" />
        <path d="M210 364v-28l32-32" opacity="0.3" />
        <path d="M514 334v-24l28-28" opacity="0.36" />
        <path d="M446 62h40l22 22" opacity="0.3" />
      </g>

      {/* vias / test pads */}
      <g fill="#060d19" strokeWidth="1.4">
        <circle cx="384" cy="76" r="4" stroke="#67e8f9" strokeOpacity="0.55" />
        <circle cx="332" cy="198" r="4" stroke="#67e8f9" strokeOpacity="0.5" />
        <circle cx="364" cy="262" r="4" stroke="#67e8f9" strokeOpacity="0.45" />
        <circle cx="398" cy="296" r="4" stroke="#67e8f9" strokeOpacity="0.5" />
        <circle cx="556" cy="236" r="4" stroke="#67e8f9" strokeOpacity="0.55" />
        <circle cx="330" cy="26" r="3.4" stroke="#f6b95a" strokeOpacity="0.7" />
        <circle cx="360" cy="56" r="3.4" stroke="#f6b95a" strokeOpacity="0.65" />
        <circle cx="586" cy="112" r="3.2" stroke="#f6b95a" strokeOpacity="0.6" />
        <circle cx="254" cy="232" r="3.4" stroke="#f6b95a" strokeOpacity="0.55" />
        <circle cx="586" cy="86" r="3.2" stroke="#67e8f9" strokeOpacity="0.5" />
        <circle cx="462" cy="302" r="3.6" stroke="#67e8f9" strokeOpacity="0.5" />
      </g>

      {/* silicon die with bond pads */}
      <g transform="translate(448 108)">
        <g stroke="#67e8f9" strokeOpacity="0.5" strokeWidth="1.6" strokeLinecap="round">
          {DIE_PINS_TOP.map((x) => (
            <path key={`t${x}`} d={`M${x} -9V0`} />
          ))}
          {DIE_PINS_TOP.map((x) => (
            <path key={`b${x}`} d={`M${x} 118v9`} />
          ))}
          {DIE_PINS_SIDE.map((y) => (
            <path key={`l${y}`} d={`M-9 ${y}H0`} />
          ))}
          {DIE_PINS_SIDE.map((y) => (
            <path key={`r${y}`} d={`M118 ${y}h9`} />
          ))}
        </g>
        <rect
          x="0"
          y="0"
          width="118"
          height="118"
          rx="13"
          fill="rgba(5, 14, 27, 0.62)"
          stroke="#67e8f9"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
        <rect x="12" y="12" width="94" height="94" rx="7" stroke="#67e8f9" strokeOpacity="0.22" />
        <text
          x="59"
          y="60"
          textAnchor="middle"
          fill="#9fe9fb"
          fillOpacity="0.78"
          fontFamily="'JetBrains Mono', monospace"
          fontSize="15"
          fontWeight="700"
          letterSpacing="1"
        >
          VQ-01
        </text>
        <text
          x="59"
          y="76"
          textAnchor="middle"
          fill="#67e8f9"
          fillOpacity="0.5"
          fontFamily="'JetBrains Mono', monospace"
          fontSize="6.5"
          letterSpacing="2.2"
        >
          DV CORE
        </text>
        <g fill="#f6b95a" fillOpacity="0.75">
          <rect x="20" y="20" width="4" height="4" rx="1" />
          <rect x="27" y="20" width="4" height="4" rx="1" />
          <rect x="88" y="20" width="4" height="4" rx="1" />
          <rect x="95" y="20" width="4" height="4" rx="1" />
          <rect x="20" y="94" width="4" height="4" rx="1" />
          <rect x="27" y="94" width="4" height="4" rx="1" />
          <rect x="88" y="94" width="4" height="4" rx="1" />
          <rect x="95" y="94" width="4" height="4" rx="1" />
        </g>
      </g>

      {/* timing diagram: CLK + DATA */}
      <g strokeLinejoin="round" strokeLinecap="round">
        <path
          d="M26 318h44v-18h44v18h44v-18h44v18h44v-18h44"
          stroke="#67e8f9"
          strokeOpacity="0.34"
          strokeWidth="1.5"
        />
        <path
          d="M26 344h58v-12h66v12h74v-12h58v12h48"
          stroke="#f6b95a"
          strokeOpacity="0.36"
          strokeWidth="1.5"
        />
        <g
          fill="#67e8f9"
          fillOpacity="0.55"
          fontFamily="'JetBrains Mono', monospace"
          fontSize="7.5"
          letterSpacing="1.4"
        >
          <text x="26" y="292">
            CLK
          </text>
          <text x="26" y="366" fill="#f6b95a">
            D[0]
          </text>
        </g>
        <g fill="#f6b95a" fillOpacity="0.65">
          <circle cx="70" cy="300" r="2.2" />
          <circle cx="158" cy="300" r="2.2" />
          <circle cx="246" cy="300" r="2.2" />
        </g>
      </g>
    </svg>
  );
}
