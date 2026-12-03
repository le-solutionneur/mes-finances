// Line icons (UI only), drawn on a 24px grid with currentColor so they follow the theme.
import type { ReactNode, SVGProps } from 'react';

function Svg({ children, size = 24, ...props }: SVGProps<SVGSVGElement> & { size?: number; children: ReactNode }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}
      strokeLinecap="round" strokeLinejoin="round" {...props}>{children}</svg>
  );
}

type P = { size?: number; className?: string };

export const IconHome = (p: P) => <Svg {...p}><path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" /></Svg>;
export const IconList = (p: P) => <Svg {...p}><path d="M9 6.5h11M9 12h11M9 17.5h11" /><circle cx="4.5" cy="6.5" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="17.5" r="1" /></Svg>;
export const IconChart = (p: P) => <Svg {...p}><path d="M4 20h16" /><rect x="5.5" y="11" width="3" height="6.5" rx="1" /><rect x="10.5" y="6" width="3" height="11.5" rx="1" /><rect x="15.5" y="13.5" width="3" height="4" rx="1" /></Svg>;
export const IconGrid = (p: P) => <Svg {...p}><rect x="4" y="4" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="2" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" /></Svg>;
export const IconPlus = (p: P) => <Svg strokeWidth={2.4} {...p}><path d="M12 5v14M5 12h14" /></Svg>;
export const IconBack = (p: P) => <Svg strokeWidth={2.2} {...p}><path d="m14.5 5.5-6.5 6.5 6.5 6.5" /></Svg>;
export const IconClose = (p: P) => <Svg strokeWidth={2.1} {...p}><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></Svg>;
export const IconChevron = (p: P) => <Svg strokeWidth={2.1} {...p}><path d="m9.5 5.5 6.5 6.5-6.5 6.5" /></Svg>;
export const IconDelete = (p: P) => <Svg {...p}><path d="M9 5h10a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z" /><path d="m12 9.5 5 5M17 9.5l-5 5" /></Svg>;
export const IconUp = (p: P) => <Svg strokeWidth={2.2} {...p}><path d="M7 17 17 7M9 7h8v8" /></Svg>;
export const IconDown = (p: P) => <Svg strokeWidth={2.2} {...p}><path d="M17 7 7 17M15 17H7V9" /></Svg>;
export const IconEye = (p: P) => <Svg {...p}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></Svg>;
export const IconEyeOff = (p: P) => <Svg {...p}><path d="M10 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.2 7.4C3.9 9 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M4 4l16 16" /></Svg>;
export const IconSearch = (p: P) => <Svg strokeWidth={2.1} {...p}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></Svg>;
export const IconEdit = (p: P) => <Svg {...p}><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></Svg>;
export const IconTrash = (p: P) => <Svg {...p}><path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l1 12a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1l1-12M9.5 7V4.5h5V7" /></Svg>;
export const IconFilterDown = (p: P) => <Svg strokeWidth={2.3} {...p}><path d="m7 10 5 5 5-5" /></Svg>;
