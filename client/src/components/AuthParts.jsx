/* Small inline icons  */
const iconProps = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

export function UserIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="8" r="3.8" />
      <path d="M4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5" />
    </svg>
  );
}

export function MailIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m4 7.5 8 5.5 8-5.5" />
    </svg>
  );
}

export function LockIcon() {
  return (
    <svg {...iconProps}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="3" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </svg>
  );
}

export function EyeIcon() {
  return (
    <svg {...iconProps}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function EyeOffIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3 3l18 18" />
      <path d="M10.6 6A9.9 9.9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.8" />
      <path d="M6.5 7.6A16 16 0 0 0 2.5 12S6 18.5 12 18.5c1.4 0 2.7-.3 3.8-.8" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}

export function LogoMark() {
  return (
    <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id="kf-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent-strong)" />
          <stop offset="1" stopColor="var(--accent)" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#kf-logo)" />
      <path
        d="M11 25c4 0 5-10 9-10s5 10 9 10"
        fill="none"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/* Animated "knowledge flow" visual*/
export function FlowVisual() {
  return (
    <svg
      className="kf-flow"
      viewBox="0 0 420 330"
      role="img"
      aria-label="A question flows into an explanation, then into practice"
    >
      <defs>
        <linearGradient id="kf-line" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent-strong)" />
          <stop offset="1" stopColor="var(--accent)" />
        </linearGradient>
      </defs>

      {/* connecting lines */}
      <path className="kf-line-base" d="M180 67 C 270 67, 300 90, 300 150" />
      <path className="kf-line-flow" d="M180 67 C 270 67, 300 90, 300 150" />
      <path className="kf-line-base" d="M300 204 C 300 250, 130 215, 130 262" />
      <path
        className="kf-line-flow kf-line-flow--late"
        d="M300 204 C 300 250, 130 215, 130 262"
      />

      {/* nodes */}
      <g className="kf-node kf-node--1">
        <rect x="40" y="40" width="140" height="54" rx="14" />
        <text x="110" y="72" textAnchor="middle">
          Ask
        </text>
      </g>
      <g className="kf-node kf-node--2">
        <rect x="230" y="150" width="140" height="54" rx="14" />
        <text x="300" y="182" textAnchor="middle">
          Understand
        </text>
      </g>
      <g className="kf-node kf-node--3">
        <rect x="60" y="262" width="140" height="54" rx="14" />
        <text x="130" y="294" textAnchor="middle">
          Practice
        </text>
      </g>
    </svg>
  );
}
