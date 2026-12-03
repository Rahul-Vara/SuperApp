import type { Config } from 'tailwindcss';
import preset from '@superapp/config/tailwind-preset';

export default {
  presets: [preset as Partial<Config>],
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  plugins: [],
} satisfies Config;

