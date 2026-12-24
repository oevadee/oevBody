import type { ReactNode } from 'react';

const PATHS = {
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M18 6 6 18M6 6l12 12" />,
  left: <path d="m15 18-6-6 6-6" />,
  right: <path d="m9 18 6-6-6-6" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  sparkles: <><path d="M11 4l1.7 4.8a2 2 0 0 0 1.2 1.2L18.7 11.7l-4.8 1.7a2 2 0 0 0-1.2 1.2L11 19.4l-1.7-4.8a2 2 0 0 0-1.2-1.2L3.3 11.7l4.8-1.7a2 2 0 0 0 1.2-1.2z" /><path d="M19 3v4M21 5h-4" /></>,
  breakfast: <path d="M12 3v5M9 5.5 12 3l3 2.5M5 12l1.4 1.2M19 12l-1.4 1.2M2 18h20M7 18a5 5 0 0 1 10 0M6 21.5h12" />,
  lunch: <path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7M17 14c-2 0-3-2-3-5s1.2-6 3-6z" />,
  dinner: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5zM17 3v4M19 5h-4" />,
  snack: <path d="M12 8c-1.5-1.8-3.3-2.2-5-1.5C4.3 7.6 3.7 11 4.7 14.5 5.7 18 7.8 21 9.8 21c.9 0 1.3-.5 2.2-.5s1.3.5 2.2.5c2 0 4.1-3 5.1-6.5 1-3.5.4-6.9-2.3-8-1.7-.7-3.5-.3-5 1.5zM12 8c0-2.5 1-4.3 3-5" />,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  person: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /></>,
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <Svg size={size}>{PATHS[name]}</Svg>;
}

/** The heart and pulse line of the app icon. */
export function Logo({ size = 26 }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M12 8.3A3.85 3.85 0 0 0 4.3 9.9c0 4.2 3.7 6.6 7.7 9.5 4-2.9 7.7-5.3 7.7-9.5A3.85 3.85 0 0 0 12 8.3z" />
      <path d="M5.6 12.4h3.8l1.3-2.5 1.7 4.8 1.5-3.6 1 1.3h3.5" />
    </Svg>
  );
}

function Svg({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
    >
      {children}
    </svg>
  );
}
