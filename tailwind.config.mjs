/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0a0a0a',
        surface: '#141414',
        line: '#242424',
        cloud: '#f5f5f5',
        muted: '#737373',
        accent: '#d4a843',
        paper: '#fafafa',
        'paper-ink': '#171717',
      },
      fontFamily: {
        display: ['Oswald', '"PT Sans Narrow"', '"Arial Narrow"', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
