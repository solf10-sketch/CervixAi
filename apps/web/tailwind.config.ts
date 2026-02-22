import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#eff6ff',
          100: '#dbeafe',
          600: '#1e40af',
          700: '#1e3a5f',
          800: '#1e3a5f',
        },
        risk: {
          normal:      '#16a34a',
          intermediary:'#ca8a04',
          high:        '#dc2626',
          inconclusive:'#6b7280',
        },
      },
    },
  },
  plugins: [],
};

export default config;
