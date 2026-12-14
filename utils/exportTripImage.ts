export interface RenderPngOptions {
  /** 固定設計寬度（預設 390px） */
  width?: number
  /** 輸出倍率（預設 2x，即 780px 寬） */
  scale?: number
  /** 背景填色，避免透明底在某些相簿變黑 */
  backgroundColor?: string
}

export interface RenderedPngResult {
  blob: Blob
  dataUrl: string
  fileName: string
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('無法讀取圖片資料'))
    reader.readAsDataURL(blob)
  })
}

/**
 * 將指定 DOM 元素轉為固定 390px @2x 的高解析 PNG。
 * 等待字型載入完成，並針對 iOS Safari 首次渲染加上重試保護。
 */
export async function renderElementToPng(
  element: HTMLElement,
  fileName: string,
  options: RenderPngOptions = {}
): Promise<RenderedPngResult> {
  if (!import.meta.client) {
    throw new Error('僅支援在瀏覽器端產生圖片')
  }

  const { width = 390, scale = 2, backgroundColor = '#FCF8F0' } = options

  if (document.fonts?.ready) {
    try {
      await document.fonts.ready
    } catch {
      // 忽略字型載入狀態檢查失敗
    }
  }

  const { domToBlob } = await import('modern-screenshot')
  const captureOptions = {
    scale,
    width,
    backgroundColor,
    fetch: {
      requestInit: { mode: 'cors' as const },
      bypassingCache: false
    }
  }

  let blob = await domToBlob(element, captureOptions)
  // iOS Safari 首次 SVG/字型渲染偶爾會產出過小的空白圖，補轉一次確保畫面完整
  if (!blob || blob.size < 4096) {
    await new Promise((r) => setTimeout(r, 120))
    blob = await domToBlob(element, captureOptions)
  }

  if (!blob) {
    throw new Error('產生行程圖片失敗，請再試一次')
  }

  const dataUrl = await blobToDataUrl(blob)
  return { blob, dataUrl, fileName }
}

/**
 * 偵測目前瀏覽器是否為行動裝置（或 LINE 內建瀏覽器）。
 */
export function isMobileOrInAppBrowser(): boolean {
  if (!import.meta.client) return false
  const ua = navigator.userAgent || ''
  return /iPhone|iPad|iPod|Android|Line\//i.test(ua)
}

/**
 * 嘗試呼叫系統原生分享（navigator.share 帶 PNG 檔案）。
 * 回傳 'shared' 代表已喚起分享、'cancelled' 代表使用者主動取消、'unsupported' 代表需改走下載或長按預覽。
 */
export async function tryNativeSharePng(
  blob: Blob,
  fileName: string,
  title: string
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!import.meta.client || typeof navigator === 'undefined') return 'unsupported'
  if (typeof navigator.share !== 'function' || typeof File === 'undefined') return 'unsupported'

  try {
    const file = new File([blob], fileName, { type: 'image/png' })
    if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
      return 'unsupported'
    }
    await navigator.share({
      files: [file],
      title
    })
    return 'shared'
  } catch (err: unknown) {
    const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: string }).name) : ''
    if (name === 'AbortError') return 'cancelled'
    return 'unsupported'
  }
}

/**
 * 桌機端直接觸發 PNG 下載。
 */
export function triggerPngDownload(dataUrl: string, fileName: string): void {
  if (!import.meta.client) return
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}
