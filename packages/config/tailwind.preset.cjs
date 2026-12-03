/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fff5f0',
          100: '#ffe7db',
          200: '#ffcab3',
          300: '#ffa482',
          400: '#ff784c',
          500: '#f4511e',
          600: '#e03e12',
          700: '#ba2d0c',
          800: '#942510',
          900: '#782112',
        },
        surface: {
          light: '#faf7f2',
          card: '#fffdf9',
          dark: '#0d0b0e',
          darkCard: '#171419',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 10px -2px rgba(42, 33, 28, 0.06), 0 1px 3px -1px rgba(42, 33, 28, 0.04)',
        elevated: '0 14px 36px -12px rgba(42, 33, 28, 0.14)',
      },
    },
  },
};
