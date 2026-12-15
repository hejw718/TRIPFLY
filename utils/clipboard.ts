/**
 * 複製文字到剪貼簿，回傳成不成功。
 * 先用 Clipboard API；被擋（LINE／FB 內建瀏覽器、沒權限、非 https）再退回選取隱藏 textarea + execCommand('copy')。
 * 兩種都失敗回 false，呼叫端要給使用者手動複製的方法，不能默默沒反應。
 */
export async function copyText(
  text: string,
  deps: { clipboard?: Pick<Clipboard, 'writeText'> | null; doc?: Document | null } = {},
): Promise<boolean> {
  if (!text) return false
  const clipboard = 'clipboard' in deps ? deps.clipboard : typeof navigator !== 'undefined' ? navigator.clipboard : null
  const doc = 'doc' in deps ? deps.doc : typeof document !== 'undefined' ? document : null
  if (clipboard?.writeText) {
    try {
      await clipboard.writeText(text)
      return true
    } catch {
      // 往下用舊方法
    }
  }
  if (!doc?.body) return false
  const area = doc.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.top = '0'
  area.style.left = '0'
  area.style.opacity = '0'
  doc.body.appendChild(area)
  const active = doc.activeElement as HTMLElement | null
  try {
    area.select()
    area.setSelectionRange(0, text.length)
    return doc.execCommand('copy')
  } catch {
    return false
  } finally {
    doc.body.removeChild(area)
    active?.focus?.({ preventScroll: true })
  }
}
