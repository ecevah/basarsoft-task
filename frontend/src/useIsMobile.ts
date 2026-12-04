import { useMediaQuery } from '@mantine/hooks';

/** Mantine's `sm` breakpoint (48em = 768 px); app.css uses the same value in its media queries. */
export const MOBILE_QUERY = '(max-width: 48em)';

/** Narrow screens: modals open full screen, the result panel becomes a bottom sheet (in CSS). */
export function useIsMobile(): boolean {
  return useMediaQuery(MOBILE_QUERY) ?? false;
}
