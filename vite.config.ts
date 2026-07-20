import { defineConfig, type Plugin } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import tailwindcss from '@tailwindcss/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { resolve } from 'node:path'
import { readUploadResponse } from './src/lib/serve-upload'

const nitroPreset = process.env.NITRO_PRESET ?? 'bun'

/**
 * Nitro's Vite dev middleware treats Sec-Fetch-Dest: image|audio|… as static
 * assets and never hits TanStack server routes (see nitro vite.dev.mjs +
 * TanStack/router#7403). Serve /api/files/* ourselves first.
 */
function serveUploadsPlugin(): Plugin {
  const uploadsRoot = resolve(
    process.env.DATA_DIR ?? resolve(process.cwd(), '.data'),
    'uploads',
  )

  return {
    name: 'voice-forms-serve-uploads',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        try {
          const rawUrl = req.url || ''
          if (!rawUrl.startsWith('/api/files/')) return next()

          const pathname = rawUrl.split(/[?#]/, 1)[0] || ''
          const encodedId = decodeURIComponent(
            pathname.slice('/api/files/'.length),
          )
          if (!encodedId) {
            res.statusCode = 404
            res.end('Not found')
            return
          }

          const response = await readUploadResponse({
            encodedId,
            uploadsRoot,
            rangeHeader: req.headers.range,
          })

          res.statusCode = response.status
          response.headers.forEach((value, key) => {
            res.setHeader(key, value)
          })
          const buf = Buffer.from(await response.arrayBuffer())
          res.end(buf)
        } catch {
          next()
        }
      })
    },
  }
}

export default defineConfig({
  server: {
    port: 3000,
  },
  resolve: {
    tsconfigPaths: true,
  },
  optimizeDeps: {
    exclude: [
      'onnxruntime-web',
      '@ricky0123/vad-web',
      '@shiguredo/rnnoise-wasm',
    ],
  },
  ssr: {
    // Never evaluate these on the server (they use require/WASM for browser only)
    external: [
      'onnxruntime-web',
      '@ricky0123/vad-web',
      '@shiguredo/rnnoise-wasm',
      'wavesurfer.js',
    ],
    noExternal: [],
  },
  plugins: [
    // Must run before Nitro so <img> requests (Sec-Fetch-Dest: image) work
    serveUploadsPlugin(),
    tanstackStart(),
    nitro({ preset: nitroPreset }),
    viteReact(),
    tailwindcss(),
  ],
})
