import { createTheme } from '@mantine/core';

const fontFamily = "'Inter Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

/**
 * Blue is also the map's sketch/selection colour (#1C7ED6 = blue.7), so buttons and drawn shapes read as one UI.
 * Inter is self-hosted (@fontsource-variable/inter), so the Docker build works offline and needs no font CDN;
 * its latin-ext subset covers Turkish characters.
 */
export const theme = createTheme({
  primaryColor: 'blue',
  primaryShade: 7,
  fontFamily,
  headings: { fontFamily, fontWeight: '700' },
  defaultRadius: 'md',
});
