// iOS Safari 鍵盤彈出時 svh/dvh 不一定縮，visualViewport 才跟著縮。
// 只在鍵盤真的打開時（高度 < innerHeight * 0.78）才讓 BottomSheet 跟著調整高度，
// 網址列收合或輕微捲動不觸發容器 resize／位移，避免 iOS WebKit 疊影。
import { onBeforeUnmount, onMounted, ref } from 'vue'

/** 鍵盤約佔 25% 以上；網址列收合只差一點，不誤判 */
export function isKeyboardViewport(vvHeight: number, innerHeight: number): boolean {
  return vvHeight > 0 && innerHeight > 0 && vvHeight < innerHeight * 0.78
}

export function useVisualViewport() {
  const height = ref(0)
  const offsetTop = ref(0)
  const keyboardOpen = ref(false)
  let rafId = 0

  function sync() {
    rafId = 0
    const vv = window.visualViewport
    if (!vv) return
    const kb = isKeyboardViewport(vv.height, window.innerHeight)
    keyboardOpen.value = kb
    if (kb) {
      height.value = Math.round(vv.height)
      offsetTop.value = Math.max(0, Math.round(vv.offsetTop))
    } else {
      height.value = 0
      offsetTop.value = 0
    }
  }

  function scheduleUpdate() {
    if (rafId) return
    rafId = window.requestAnimationFrame(sync)
  }

  onMounted(() => {
    if (!import.meta.client || !window.visualViewport) return
    sync()
    window.visualViewport.addEventListener('resize', scheduleUpdate)
    window.visualViewport.addEventListener('scroll', scheduleUpdate)
  })
  onBeforeUnmount(() => {
    if (!import.meta.client || !window.visualViewport) return
    if (rafId) window.cancelAnimationFrame(rafId)
    window.visualViewport.removeEventListener('resize', scheduleUpdate)
    window.visualViewport.removeEventListener('scroll', scheduleUpdate)
  })

  return { height, offsetTop, keyboardOpen }
}
