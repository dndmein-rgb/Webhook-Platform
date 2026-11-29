import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base(props: IconProps, paths: React.ReactNode) {
  const { size = 16, className, ...rest } = props;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
      {...rest}
    >
      {paths}
    </svg>
  );
}

export const Icons = {
  logo: (p: IconProps) =>
    base(
      p,
      <>
        <path d="M12 2L2 7l10 5 10-5-10-5z" />
        <path d="M2 17l10 5 10-5" />
        <path d="M2 12l10 5 10-5" />
      </>,
    ),
  projects: (p: IconProps) =>
    base(
      p,
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>,
    ),
  overview: (p: IconProps) =>
    base(
      p,
      <>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 9h18" />
        <path d="M9 21V9" />
      </>,
    ),
  connect: (p: IconProps) =>
    base(
      p,
      <>
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
      </>,
    ),
  endpoint: (p: IconProps) =>
    base(
      p,
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v3" />
        <path d="M12 19v3" />
        <path d="M2 12h3" />
        <path d="M19 12h3" />
        <path d="m4.9 4.9 2.1 2.1" />
        <path d="m17 17 2.1 2.1" />
        <path d="m4.9 19.1 2.1-2.1" />
        <path d="m17 7 2.1-2.1" />
      </>,
    ),
  key: (p: IconProps) =>
    base(
      p,
      <>
        <path d="m21 2-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4" />
      </>,
    ),
  event: (p: IconProps) =>
    base(
      p,
      <>
        <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
      </>,
    ),
  delivery: (p: IconProps) =>
    base(
      p,
      <>
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="17 8 12 3 7 8" />
        <line x1="12" y1="3" x2="12" y2="15" />
      </>,
    ),
  activity: (p: IconProps) =>
    base(
      p,
      <>
        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
      </>,
    ),
  search: (p: IconProps) =>
    base(
      p,
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m21 21-4.3-4.3" />
      </>,
    ),
  plus: (p: IconProps) =>
    base(
      p,
      <>
        <path d="M12 5v14" />
        <path d="M5 12h14" />
      </>,
    ),
  chevronRight: (p: IconProps) =>
    base(p, <path d="m9 18 6-6-6-6" />),
  chevronDown: (p: IconProps) =>
    base(p, <path d="m6 9 6 6 6-6" />),
  x: (p: IconProps) =>
    base(
      p,
      <>
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </>,
    ),
  check: (p: IconProps) => base(p, <path d="M20 6 9 17l-5-5" />),
  alert: (p: IconProps) =>
    base(
      p,
      <>
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </>,
    ),
  refresh: (p: IconProps) =>
    base(
      p,
      <>
        <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
        <path d="M21 3v5h-5" />
        <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
        <path d="M8 16H3v5" />
      </>,
    ),
  external: (p: IconProps) =>
    base(
      p,
      <>
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
        <polyline points="15 3 21 3 21 9" />
        <line x1="10" y1="14" x2="21" y2="3" />
      </>,
    ),
  copy: (p: IconProps) =>
    base(
      p,
      <>
        <rect x="9" y="9" width="13" height="13" rx="2" />
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
      </>,
    ),
  filter: (p: IconProps) =>
    base(p, <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />),
  logout: (p: IconProps) =>
    base(
      p,
      <>
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" y1="12" x2="9" y2="12" />
      </>,
    ),
  menu: (p: IconProps) =>
    base(
      p,
      <>
        <line x1="4" y1="6" x2="20" y2="6" />
        <line x1="4" y1="12" x2="20" y2="12" />
        <line x1="4" y1="18" x2="20" y2="18" />
      </>,
    ),
  inbox: (p: IconProps) =>
    base(
      p,
      <>
        <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
        <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
      </>,
    ),
  clock: (p: IconProps) =>
    base(
      p,
      <>
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </>,
    ),
  trash: (p: IconProps) =>
    base(
      p,
      <>
        <polyline points="3 6 5 6 21 6" />
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      </>,
    ),
  settings: (p: IconProps) =>
    base(
      p,
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
      </>,
    ),
} as const;

export type IconName = keyof typeof Icons;