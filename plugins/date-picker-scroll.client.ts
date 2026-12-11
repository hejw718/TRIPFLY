// 日期選擇器點擊時先捲進畫面中央再開啟日曆，避免手機上日曆被切掉或要手動捲。
// 全站委派，涵蓋規劃器出發日期、首頁日期、複製行程日期與未來新增的 date input。
export default defineNuxtPlugin(() => {
  const HEADER_OFFSET = 128 // sticky header（64px）＋手機版導覽列的預留
  const CALENDAR_SPACE = 320 // 日曆展開約需的下方空間
  const opening = new WeakSet<HTMLInputElement>()

  const isDateInput = (el: EventTarget | null): el is HTMLInputElement =>
    el instanceof HTMLInputElement && el.type === 'date' && !el.disabled && !el.readOnly

  const inSafeZone = (el: HTMLInputElement) => {
    const rect = el.getBoundingClientRect()
    const vh = window.innerHeight
    // 已在 header 下方、且下方留得下日曆，就不捲，避免畫面亂跳
    return rect.top >= HEADER_OFFSET && rect.bottom <= vh - Math.min(CALENDAR_SPACE, vh * 0.45)
  }

  const scrollIntoView = (el: HTMLInputElement) => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' })
  }

  // 點擊：不在安全區時先捲動，捲完再開日曆（邊捲邊開會被瀏覽器關閉或錨錯位置）
  document.addEventListener(
    'click',
    (event) => {
      const el = event.target
      if (!isDateInput(el) || opening.has(el) || inSafeZone(el)) return
      event.preventDefault()
      el.focus({ preventScroll: true })
      scrollIntoView(el)
      opening.add(el)
      let opened = false
      const open = () => {
        if (opened) return
        opened = true
        opening.delete(el)
        try {
          el.showPicker()
        } catch {
          // 不支援 showPicker 的瀏覽器退回一般點擊開啟
          el.click()
        }
      }
      window.addEventListener('scrollend', open, { once: true })
      window.setTimeout(open, 700)
    },
    true,
  )

  // 鍵盤 Tab 聚焦時也捲進畫面（不主動開日曆）
  document.addEventListener('focusin', (event) => {
    const el = event.target
    if (isDateInput(el) && !inSafeZone(el)) scrollIntoView(el)
  })
})
