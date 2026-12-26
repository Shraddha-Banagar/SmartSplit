/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: '#403D88',
        secondary: '#8B639B',
        highlight: '#AF719D',
        soft: '#F8B2B2',
        ink: '#1F1D2B',
        muted: '#6B6880',
        surface: '#FFFFFF',
        surfaceAlt: '#F7F6FA',
        border: '#E6E4EE',
        darkbg: '#16151D',
        darkcard: '#1F1E2A',
        darkborder: '#2E2C3A',
        darkmuted: '#A8A6B5',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(31,29,43,0.04), 0 6px 16px rgba(64,61,136,0.04)',
      }
    },
  },
  plugins: [],
}
