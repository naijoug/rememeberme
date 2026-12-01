import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'path';

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'happy-dom',
    setupFiles: ['./tests/setup-network.ts'],
    globals: true,
    server: { deps: { inline: ['wxt'] } },
  },
  resolve: {
    alias: {
      '~': resolve(__dirname, './'),
    },
  },
});
