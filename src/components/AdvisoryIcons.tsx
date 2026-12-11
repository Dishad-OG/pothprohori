const base = {
  width: 40,
  height: 40,
  viewBox: '0 0 48 48',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

/** Phone and bag */
export const PhoneBagIcon = () => (
  <svg {...base}>
    <rect x="6" y="8" width="16" height="28" rx="3" />
    <path d="M12 31h4" />
    <path d="M26 24h16v14a3 3 0 0 1-3 3H29a3 3 0 0 1-3-3z" />
    <path d="M30 24v-3a4 4 0 0 1 8 0v3" />
  </svg>
);

/** Moon over a dark alley */
export const NightIcon = () => (
  <svg {...base}>
    <path d="M30 8a13 13 0 1 0 10 18A10 10 0 0 1 30 8z" />
    <path d="M6 42V30l6-4v16M18 42V32l6-3v13M6 42h36" />
  </svg>
);

/** Rain cloud with water */
export const RainIcon = () => (
  <svg {...base}>
    <path d="M14 28a8 8 0 0 1 1-15.900A10 10 0 0 1 34 14a7 7 0 0 1 0 14z" />
    <path d="M16 33l-2 5M25 33l-2 5M34 33l-2 5M6 44c3 0 3-2 6-2s3 2 6 2 3-2 6-2 3 2 6 2 3-2 6-2 3 2 6 2" />
  </svg>
);

/** Family with a location pin */
export const FamilyPinIcon = () => (
  <svg {...base}>
    <circle cx="14" cy="18" r="4" />
    <circle cx="26" cy="20" r="3" />
    <path d="M7 38v-6a7 7 0 0 1 14 0v6M21 38v-4a5 5 0 0 1 10 0v4" />
    <path d="M38 10c-3.300 0-6 2.600-6 5.800C32 20 38 26 38 26s6-6 6-10.200C44 12.600 41.300 10 38 10z" />
    <circle cx="38" cy="15.500" r="1.800" />
  </svg>
);

/** Zebra crossing / footbridge */
export const CrossingIcon = () => (
  <svg {...base}>
    <path d="M4 18h40M8 18v-5h32v5" />
    <path d="M10 18v24M38 18v24" />
    <path d="M16 30h16M16 36h16M16 42h16" />
    <circle cx="24" cy="8" r="2" />
  </svg>
);
