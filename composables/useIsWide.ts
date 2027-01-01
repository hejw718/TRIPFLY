import { onMounted, onUnmounted, ref } from 'vue'

/**
 * 視窗是否達到 Tailwind 的 sm（640px）以上。
 * 用在「這個操作只給桌機」的判斷上，跟版面用的 `sm:` 斷點同一個數字。
 * 所有呼叫端共用一個 matchMedia 監聽。SSR 時回 false，hydrate 後修正。
 */
const isWide = ref(false)
let mql: MediaQueryList | null = null
let count = 0

function sync(e: MediaQueryList | MediaQueryListEvent) {
  isWide.value = e.matches
}

export function useIsWide() {
  onMounted(() => {
    count += 1
    if (!mql) {
      mql = window.matchMedia('(min-width: 640px)')
      mql.addEventListener('change', sync)
    }
    sync(mql)
  })
  onUnmounted(() => {
    count -= 1
    if (count <= 0 && mql) {
      mql.removeEventListener('change', sync)
      mql = null
      count = 0
    }
  })
  return isWide
}
