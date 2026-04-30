import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/**/*.ts', 'src/**/*.tsx'],
  loader: { '.css': 'text' },
  tsconfig: './tsconfig.json',
  unbundle: true,
  platform: 'neutral',
  dts: { sourcemap: true, tsgo: true },
});
