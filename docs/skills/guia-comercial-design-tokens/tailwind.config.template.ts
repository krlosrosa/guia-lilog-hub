import type { Config } from 'tailwindcss';

/** GERADO manualmente a partir de tokens.json (bootstrap) — preferir build-tokens.mjs quando existir. */
export const tailwindThemeExtend = {
  colors: {
    primary: {
      DEFAULT: '#18181b',
      foreground: '#fafafa',
      hover: '#27272a',
      muted: '#f4f4f5',
    },
    success: {
      DEFAULT: '#16a34a',
      surface: '#dcfce7',
      foreground: '#14532d',
    },
    error: {
      DEFAULT: '#dc2626',
      surface: '#fee2e2',
      foreground: '#7f1d1d',
    },
  },
  fontFamily: {
    sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
  },
  borderRadius: {
    lg: '0.75rem',
    md: '0.5rem',
    sm: '0.375rem',
  },
} satisfies Config['theme'];

export default tailwindThemeExtend;
