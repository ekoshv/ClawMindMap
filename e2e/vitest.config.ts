import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['../frontend/tests/setup.ts'],
    include: ['./smoke.test.tsx'],
  },
})
