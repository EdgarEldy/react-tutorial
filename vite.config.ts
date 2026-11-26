import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'path'
// defineConfig is overloaded to accept both Vite config and Vitest config.
// Importing from 'vitest/config' gives the merged type.
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  // tailwindcss() must come before react() so Tailwind processes CSS before
  // React Fast Refresh transforms JSX. Order matters for Vite plugin pipelines.
  plugins: [tailwindcss(), react()],
  resolve: {
    alias: {
      // '@' maps to the 'src' directory. This must match the 'paths' entry in
      // tsconfig.app.json so TypeScript and Vite agree on the same resolution.
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      // Proxy all /api/v1 requests to the Spring Boot backend during development.
      // This avoids CORS issues: the browser thinks it is talking to localhost:5173
      // while Vite forwards the request to localhost:8080.
      // In production, nginx handles the same proxy (see nginx.conf).
      '/api/v1': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        // Do not rewrite the path: /api/v1/categories -> http://localhost:8080/api/v1/categories
        rewrite: (path) => path,
      },
    },
  },
  test: {
    // jsdom simulates a browser DOM in Node.js so React components can render.
    environment: 'jsdom',
    // Run the global test setup file before each test suite.
    // This is where @testing-library/jest-dom matchers are registered.
    setupFiles: ['./src/test/setup.ts'],
    // Make describe/it/expect available globally (like Jest) so test files do
    // not need to import them manually.
    globals: true,
    // Collect coverage from all source files, not just those imported by tests.
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
    },
  },
})
