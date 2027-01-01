import type { Config } from 'tailwindcss';
import defaultTheme from 'tailwindcss/defaultTheme';

/**
 * Visual identity. The palette comes from the trade itself: solder-mask green
 * and the pink of antistatic foam. Colors replace Tailwind's defaults so no
 * off-palette shade can slip in.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      white: '#ffffff',
      ink: '#16211e',
      muted: '#56635f',
      line: '#cbd4d0',
      mist: '#eef2f0',
      pine: { DEFAULT: '#12423a', dark: '#0b2e28', mid: '#2f8f79', light: '#bfe0d6' },
      foam: { DEFAULT: '#f3aebb', light: '#fbe4e8', deep: '#d9667f' },
      alert: '#b3261e',
      ochre: { DEFAULT: '#e0a526', dark: '#7a5600' },
    },
    extend: {
      fontFamily: {
        sans: ['"Sofia Sans Variable"', ...defaultTheme.fontFamily.sans],
        display: [
          '"Sofia Sans Extra Condensed Variable"',
          '"Arial Narrow"',
          ...defaultTheme.fontFamily.sans,
        ],
      },
    },
  },
  plugins: [],
} satisfies Config;
