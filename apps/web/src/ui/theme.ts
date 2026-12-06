import { createTheme } from '@mui/material/styles';

declare module '@mui/material/styles' {
  interface TypeBackground {
    /**
     * A second surface that sits on `paper`: a tinted inset in light mode and
     * a lifted layer in dark mode. Used for quoted comments and the receipt
     * tile, so a page reads as layers instead of identical boxes.
     */
    inset: string;
  }
}

/** System fonts only: no font package, no web-font request. */
export const systemFontStack =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/**
 * The single Material UI theme, "Review Desk": an expense ledger in ink blue
 * on a warm off-white canvas with clean white surfaces and fine rules, and
 * layered ink-slate surfaces in dark mode. Both colour schemes are generated
 * as CSS variables and the default mode is `system`, so the interface follows
 * the operating system's light or dark preference until a choice is made.
 *
 * Colour has jobs. Ink blue is for actions and focus. The status colours
 * (info, warning, success, error) are only for claim status, always beside
 * their text label. Everything else is a neutral.
 *
 * Contrast (WCAG 2.x): an automated pass over every visible text element on
 * the claim, queue, and list screens found none below 4.5:1 (3:1 for large
 * text) in either scheme. Input outlines are set to a 3:1 neutral; the fine
 * rules between surfaces are decoration, not control boundaries.
 */
export const theme = createTheme({
  // A scheme is activated through a `data-mui-color-scheme` attribute on the
  // document element, so an explicit choice overrides the operating system.
  // The default `media` selector would follow the system only.
  cssVariables: { colorSchemeSelector: 'data-mui-color-scheme' },
  colorSchemes: {
    light: {
      palette: {
        primary: {
          light: '#4a68b0',
          main: '#1d3a7a',
          dark: '#142a5c',
          contrastText: '#ffffff',
        },
        background: {
          default: '#f6f3ec',
          paper: '#ffffff',
          inset: '#f1ede3',
        },
        text: { primary: '#1a2230', secondary: '#4f5a6d' },
        divider: 'rgba(26, 34, 48, 0.14)',
      },
    },
    dark: {
      palette: {
        primary: {
          light: '#c3d4f7',
          main: '#9db9f2',
          dark: '#7396e3',
          contrastText: '#0b1530',
        },
        background: {
          default: '#0e131a',
          paper: '#151c27',
          inset: '#1d2735',
        },
        text: { primary: '#e9edf4', secondary: '#a6b0c2' },
        divider: 'rgba(233, 237, 244, 0.14)',
      },
    },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: systemFontStack,
    button: { textTransform: 'none', fontWeight: 600 },
    h5: { fontWeight: 650, letterSpacing: '-0.01em' },
    h6: { fontWeight: 650, fontSize: '1rem', letterSpacing: 0 },
  },
  components: {
    MuiAppBar: {
      defaultProps: { color: 'default', elevation: 0 },
      styleOverrides: {
        root: ({ theme: t }) => ({
          backgroundColor: (t.vars ?? t).palette.background.paper,
          color: (t.vars ?? t).palette.text.primary,
          backgroundImage: 'none',
        }),
      },
    },
    // Surfaces are flat and separated by a fine rule, not a shadow.
    MuiCard: {
      styleOverrides: {
        root: ({ theme: t }) => ({
          backgroundImage: 'none',
          backgroundColor: (t.vars ?? t).palette.background.paper,
          borderColor: (t.vars ?? t).palette.divider,
          borderRadius: 12,
        }),
      },
    },
    // Keyboard focus is a 3 px ink outline on every button and link-button,
    // the same ring the receipt tile uses; the default ripple alone is faint
    // on ink blue.
    MuiButtonBase: {
      styleOverrides: {
        root: ({ theme: t }) => ({
          '&.Mui-focusVisible': {
            outline: `3px solid ${(t.vars ?? t).palette.primary.main}`,
            outlineOffset: 2,
          },
        }),
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { '@media (pointer: coarse)': { minHeight: 44, minWidth: 44 } },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: { '@media (pointer: coarse)': { minHeight: 44, minWidth: 44 } },
      },
    },
    // Input outlines are a control boundary, so they meet 3:1 on the surface.
    MuiOutlinedInput: {
      styleOverrides: {
        notchedOutline: ({ theme: t }) => ({
          borderColor: '#7a8396',
          ...t.applyStyles('dark', { borderColor: '#7f8a9e' }),
        }),
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: ({ theme: t }) => ({
          borderBottomColor: (t.vars ?? t).palette.divider,
        }),
        head: ({ theme: t }) => ({
          color: (t.vars ?? t).palette.text.secondary,
          fontSize: '0.8125rem',
          fontWeight: 600,
        }),
      },
    },
  },
});
