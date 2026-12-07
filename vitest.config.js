import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    include: [
      'tests/admin-questions/**/*.{test,spec}.{js,jsx}',
      'tests/usage-analytics/**/*.{test,spec}.{js,jsx}',
      'tests/flashcards-v2/**/*.{test,spec}.{js,jsx}',
      'tests/topic-summaries/**/*.{test,spec}.{js,jsx}',
      'tests/textbook/**/*.{test,spec}.{js,jsx}',
      'tests/dashboard-nav/**/*.{test,spec}.{js,jsx}',
      'tests/osce/**/*.{test,spec}.{js,jsx}',
      'tests/stats/**/*.{test,spec}.{js,jsx}',
      'tests/psa/**/*.{test,spec}.{js,jsx}',
      'tests/psa-admin/**/*.{test,spec}.{js,jsx}',
      'tests/feature-flags/**/*.{test,spec}.{js,jsx}',
    ],
  },
})
