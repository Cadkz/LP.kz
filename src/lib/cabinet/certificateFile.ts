import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Payload, PayloadRequest } from 'payload'
import { createLocalReq } from 'payload'
import type { Certificate } from '../../../payload-types'

type Handler = (
  req: PayloadRequest,
  args: { doc: unknown; headers?: Headers; params: { collection: string; filename: string } },
) => Promise<Response | null | undefined> | Response | null | undefined

/**
 * Содержимое файла сертификата: из облачного хранилища (S3) теми же обработчиками, что и у самой
 * админки, без него — из папки на диске. Права проверены раньше (findCertificate).
 */
export async function certificateBody(
  payload: Payload,
  file: Certificate,
): Promise<ArrayBuffer | null> {
  const filename = file.filename ?? ''
  if (!/^[0-9a-f-]{36}(-\d+)?\.pdf$/.test(filename)) return null
  const { upload } = payload.collections.certificates.config
  const handlers = (upload.handlers ?? []) as Handler[]
  if (handlers.length) {
    const req = await createLocalReq({}, payload)
    for (const handler of handlers) {
      const response = await handler(req, {
        doc: file,
        params: { collection: 'certificates', filename },
      })
      if (response instanceof Response) return response.ok ? response.arrayBuffer() : null
    }
  }
  try {
    const body = await readFile(path.resolve(upload.staticDir ?? 'certificates', filename))
    return new Uint8Array(body).buffer
  } catch {
    return null
  }
}
