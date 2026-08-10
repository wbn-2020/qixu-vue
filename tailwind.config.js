/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{vue,ts}'],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        ink: 'hsl(var(--ink))',
        sidebar: {
          DEFAULT: 'hsl(var(--sidebar))',
          foreground: 'hsl(var(--sidebar-foreground))',
          muted: 'hsl(var(--sidebar-muted))',
          hover: 'hsl(var(--sidebar-hover))',
          active: 'hsl(var(--sidebar-active))',
          panel: 'hsl(var(--sidebar-panel))',
          badge: 'hsl(var(--sidebar-badge))',
        },
        'primary-soft': 'hsl(var(--primary-soft))',
        'primary-strong': 'hsl(var(--primary-strong))',
        'blue-soft': 'hsl(var(--blue-soft))',
        'blue-strong': 'hsl(var(--blue-strong))',
        'rose-soft': 'hsl(var(--rose-soft))',
        'rose-strong': 'hsl(var(--rose-strong))',
        'amber-soft': 'hsl(var(--amber-soft))',
        'amber-strong': 'hsl(var(--amber-strong))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        soft: '0 12px 30px hsl(var(--shadow) / 0.08)',
      },
    },
  },
  plugins: [],
}
