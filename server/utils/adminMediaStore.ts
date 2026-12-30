import { randomBytes } from 'node:crypto'
import type { H3Event } from 'h3'
import { getCloudflareKv } from '~/server/utils/cloudflareKv'
import { validateUploadImageMeta } from '~/utils/adminValidation'

export interface StoredMediaAsset {
  id: string
  mimeType: string
  base64: string
  sizeBytes: number
  createdAt: string
}

const MEDIA_PREFIX = 'admin:media:'
const memoryMedia = new Map<string, StoredMediaAsset>()

export function __resetAdminMediaForTests(): void {
  memoryMedia.clear()
}

export async function saveAdminMedia(
  event: H3Event | undefined,
  input: { buffer: Buffer; mimeType: string; fileName?: string }
): Promise<{ id: string; url: string; mimeType: string; sizeBytes: number }> {
  const validationErr = validateUploadImageMeta({
    mimeType: input.mimeType,
    sizeBytes: input.buffer.byteLength,
    fileName: input.fileName
  })
  if (validationErr) {
    throw createError({ statusCode: 400, statusMessage: validationErr })
  }

  const id = `img_${Date.now().toString(36)}_${randomBytes(4).toString('hex')}`
  const asset: StoredMediaAsset = {
    id,
    mimeType: input.mimeType,
    base64: input.buffer.toString('base64'),
    sizeBytes: input.buffer.byteLength,
    createdAt: new Date().toISOString()
  }

  const kv = getCloudflareKv(event)
  if (kv) {
    await kv.put(`${MEDIA_PREFIX}${id}`, JSON.stringify(asset))
  } else {
    memoryMedia.set(id, asset)
  }

  return {
    id,
    url: `/api/media/${id}`,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes
  }
}

export async function readAdminMedia(
  event: H3Event | undefined,
  id: string
): Promise<StoredMediaAsset | null> {
  if (!/^img_[a-z0-9_]+$/i.test(id)) return null
  const kv = getCloudflareKv(event)
  if (kv) {
    const raw = (await kv.get(`${MEDIA_PREFIX}${id}`, 'json')) as StoredMediaAsset | null
    return raw && raw.base64 ? raw : null
  }
  return memoryMedia.get(id) || null
}
