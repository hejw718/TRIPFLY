import { readMultipartFormData } from 'h3'
import { requireAdminAuth } from '~/server/utils/adminAuth'
import { saveAdminMedia } from '~/server/utils/adminMediaStore'

export default defineEventHandler(async (event) => {
  await requireAdminAuth(event)

  const parts = await readMultipartFormData(event)
  const filePart = parts?.find((p) => p.name === 'file' || Boolean(p.filename))
  if (!filePart || !filePart.data) {
    throw createError({
      statusCode: 400,
      statusMessage: '請選擇要上傳的圖片檔案。'
    })
  }

  const saved = await saveAdminMedia(event, {
    buffer: Buffer.from(filePart.data),
    mimeType: filePart.type || '',
    fileName: filePart.filename || ''
  })

  return {
    ok: true,
    ...saved
  }
})
