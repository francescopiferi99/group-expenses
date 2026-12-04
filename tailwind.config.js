/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg-canvas)',
        surface: {
          lowest: 'var(--surface-lowest)',
          low: 'var(--surface-low)',
          DEFAULT: 'var(--surface)',
          container: 'var(--surface-container)',
          high: 'var(--surface-container-high)',
          highest: 'var(--surface-container-highest)',
          elevated: 'var(--surface-elevated)',
        },
        fg: {
          DEFAULT: 'var(--text-primary)',
          muted: 'var(--text-secondary)',
          subtle: 'var(--text-muted)',
        },
        primary: {
          DEFAULT: 'var(--primary)',
          fg: 'var(--primary-fg)',
          container: 'var(--primary-container)',
          'container-fg': 'var(--primary-container-fg)',
        },
        secondary: {
          container: 'var(--secondary-container)',
          'container-fg': 'var(--secondary-container-fg)',
        },
        positive: {
          DEFAULT: 'var(--positive)',
          bg: 'var(--positive-bg)',
          fg: 'var(--positive-fg)',
        },
        negative: {
          DEFAULT: 'var(--negative)',
          bg: 'var(--negative-bg)',
          fg: 'var(--negative-fg)',
        },
        warning: {
          DEFAULT: 'var(--warning)',
          bg: 'var(--warning-bg)',
        },
        border: {
          DEFAULT: 'var(--border-color)',
          strong: 'var(--border-strong)',
        },
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        floating: 'var(--shadow-floating)',
        fab: 'var(--shadow-fab)',
      },
    },
  },
  plugins: [],
};
