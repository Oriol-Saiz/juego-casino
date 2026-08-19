import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: true,
    port: 5173,
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Las simulaciones de RTP mueven millones de tiradas: necesitan margen.
    testTimeout: 180_000,
    // Esos mismos tests bloquean el hilo varios segundos seguidos y el worker
    // por hilos pierde el latido con el proceso principal ("Timeout calling
    // onTaskUpdate"). Con procesos aparte no pasa.
    pool: 'forks',
  },
});
