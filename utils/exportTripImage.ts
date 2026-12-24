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

  // iOS canvas 面積上限約 16.7M px：長圖先算好倍率，避免超限產出空白圖
  const cssHeight = Math.max(element.scrollHeight, element.offsetHeight, 1)
  let effectiveScale = scale
  const maxCanvasPixels = 15_000_000
  while (effectiveScale > 1 && width * effectiveScale * cssHeight * effectiveScale > maxCanvasPixels) {
    effectiveScale -= 0.25
  }

  const baseOptions = {
    scale: effectiveScale,
    width,
    height: cssHeight,
    backgroundColor,
    // 離屏容器偏移不要帶進複製節點，內容才不會落在畫布外變空白
    style: {
      position: 'static',
      left: 'auto',
      top: 'auto',
      transform: 'none',
      margin: '0'
    } as Partial<CSSStyleDeclaration>,
    fetch: {
      requestInit: { mode: 'cors' as const },
      bypassingCache: false
    }
  }

  // 空白偵測：縮小取樣像素，幾乎全是背景色就判定空白（繪本風 Huninn
  // 字體嵌入在手機上曾產出整張空白，blob 大小看不出來）
  async function isBlankPng(blob: Blob | null): Promise<boolean> {
    if (!blob || blob.size < 4096) return true
    try {
      const bitmap = await createImageBitmap(blob)
      const w = 60
      const h = Math.max(1, Math.round((bitmap.height / bitmap.width) * w))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = Math.min(h, 400)
      const ctx = canvas.getContext('2d')
      if (!ctx) return false
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      let nonBg = 0
      for (let i = 0; i < data.length; i += 16) {
        const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3]
        if (a > 10 && (r < 235 || g < 230 || b < 220)) nonBg++
      }
      bitmap.close?.()
      return nonBg < 8
    } catch {
      return false
    }
  }

  let blob = await domToBlob(element, baseOptions)
  if (await isBlankPng(blob)) {
    // 第一退路：不嵌入網路字體（Huninn 子集字體嵌入是手機空白主因），
    // 用系統字體重產，內容優先於字體
    await new Promise((r) => setTimeout(r, 120))
    blob = await domToBlob(element, { ...baseOptions, font: false })
  }
  if (await isBlankPng(blob)) {
    // 第二退路：降倍率再試（長圖 canvas 上限）
    blob = await domToBlob(element, { ...baseOptions, font: false, scale: 1 })
  }
  if (!blob || (await isBlankPng(blob))) {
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

/**
 * 產好的 PNG 交給使用者：手機先開原生分享（可直接傳 LINE／存相簿），不支援就留預覽讓他長按；桌機直接下載。
 * 回傳 shared＝已開分享、cancelled＝使用者取消、preview＝請長按預覽圖、downloaded＝已下載。
 */
export async function deliverPng(
  blob: Blob,
  dataUrl: string,
  fileName: string,
  shareTitle: string
): Promise<'shared' | 'cancelled' | 'preview' | 'downloaded'> {
  if (isMobileOrInAppBrowser()) {
    const result = await tryNativeSharePng(blob, fileName, shareTitle)
    return result === 'unsupported' ? 'preview' : result
  }
  triggerPngDownload(dataUrl, fileName)
  return 'downloaded'
}
