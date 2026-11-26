import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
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
})
