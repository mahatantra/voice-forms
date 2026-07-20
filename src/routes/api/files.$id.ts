import { createFileRoute } from '@tanstack/react-router'
import { resolve } from 'node:path'
import { getUploadsDir } from '~/lib/env.server'
import { readUploadResponse } from '~/lib/serve-upload'

export const Route = createFileRoute('/api/files/$id')({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        try {
          return await readUploadResponse({
            encodedId: params.id,
            uploadsRoot: resolve(getUploadsDir()),
            rangeHeader: request.headers.get('range'),
          })
        } catch {
          return new Response('Not found', { status: 404 })
        }
      },
    },
  },
})
