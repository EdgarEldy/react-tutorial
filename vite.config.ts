import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { defineConfig } from 'vite'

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
})
