import { Badge, Button, createTheme, Menu, Modal, Popover, type CSSVariablesResolver } from '@mantine/core';

const fontFamily = "'Plus Jakarta Sans Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

/** Text colours of the UI; app.css uses the same values as --app-ink / --app-muted. */
const INK = '#0F1B2D';
const MUTED = '#5B6B82';

/**
 * Look: white rounded cards on a cool grey shell, soft navy-tinted shadows, one blue accent.
 * - Blue stays the map's sketch/selection hue (#1C7ED6 = blue.7). Filled buttons use blue.8 (#1971C2): white
 *   text on it has 5.0:1 contrast, on blue.7 only 4.2:1 (below WCAG AA for normal text).
 * - Plus Jakarta Sans is self-hosted (@fontsource-variable), so the Docker build works offline and needs no font
 *   CDN; its latin-ext subset covers Turkish characters.
 */
export const theme = createTheme({
  primaryColor: 'blue',
  primaryShade: 8,
  black: INK,
  fontFamily,
  headings: { fontFamily, fontWeight: '700' },
  defaultRadius: 'md',
  radius: { xs: '6px', sm: '8px', md: '10px', lg: '14px', xl: '20px' },
  shadows: {
    xs: '0 1px 2px rgba(15, 27, 45, 0.06)',
    sm: '0 1px 2px rgba(15, 27, 45, 0.06), 0 2px 8px -2px rgba(15, 27, 45, 0.08)',
    md: '0 1px 2px rgba(15, 27, 45, 0.06), 0 8px 24px -6px rgba(15, 27, 45, 0.14)',
    lg: '0 2px 4px rgba(15, 27, 45, 0.06), 0 16px 40px -8px rgba(15, 27, 45, 0.2)',
    xl: '0 4px 8px rgba(15, 27, 45, 0.06), 0 28px 64px -12px rgba(15, 27, 45, 0.26)',
  },
  components: {
    Button: Button.extend({ styles: { label: { fontWeight: 600 } } }),
    Badge: Badge.extend({ defaultProps: { radius: 'sm' }, styles: { root: { textTransform: 'none', fontWeight: 600 } } }),
    Modal: Modal.extend({
      defaultProps: { radius: 'lg', shadow: 'xl', overlayProps: { color: INK, backgroundOpacity: 0.4, blur: 3 } },
      styles: { title: { fontWeight: 700, fontSize: '1.0625rem' } },
    }),
    Popover: Popover.extend({ defaultProps: { radius: 'lg', shadow: 'lg' } }),
    Menu: Menu.extend({ defaultProps: { radius: 'lg', shadow: 'lg' } }),
  },
});

/** Mantine's default dimmed text (gray.6) has 3.3:1 contrast on white; this one has 5.4:1. */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: { '--mantine-color-dimmed': MUTED },
  dark: {},
});
