import { sentryVitePlugin } from '@sentry/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import { resolve } from 'path'

export default defineConfig({
  main: {
    build: {
      // Hidden maps let Sentry resolve bundled main-process frames back to TypeScript without shipping .map files.
      sourcemap: 'hidden'
    },
    plugins: process.env.SENTRY_AUTH_TOKEN
      ? [
          sentryVitePlugin({
            org: 'familybrain',
            project: 'family-brain',
            url: 'https://de.sentry.io',
            authToken: process.env.SENTRY_AUTH_TOKEN,
            telemetry: false,
            // Debug IDs link maps to frames; the release comes from app.getVersion() at runtime, and both OS jobs would race to create a SHA release.
            release: { create: false, inject: false },
            sourcemaps: { filesToDeleteAfterUpload: ['out/main/**/*.map'] }
          })
        ]
      : []
  },
  preload: {},
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    plugins: [react(), tailwindcss()]
  }
})
