import path from 'node:path'
import { defineConfig } from 'vitest/config'

// Config aparte de vite.config.ts a propósito: los tests no necesitan el
// plugin de PWA (ni generar un service worker) y así arrancan más rápido.
export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    globalSetup: ['./src/test/globalSetup.ts'],
    // IndexedDB en memoria para poder probar la capa de Dexie sin navegador.
    setupFiles: ['./src/test/setup.ts'],
  },
})
