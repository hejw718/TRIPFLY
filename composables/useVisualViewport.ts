// iOS Safari 鍵盤彈出時 svh/dvh 不一定縮，visualViewport 才跟著縮。
// sheet 高度跟 visualViewport 走，底部固定列才不會被鍵盤壓住、背景不會透出來。
import { onBeforeUnmount, onMounted, ref } from 'vue'

export function useVisualViewport() {
  const height = ref(0)
  const offsetTop = ref(0)
  const keyboardOpen = ref(false)

  function update() {
    const vv = window.visualViewport
    if (!vv) return
    height.value = vv.height
    offsetTop.value = vv.offsetTop
    // 鍵盤約佔 25% 以上；網址列收合只差一點，不誤判
    keyboardOpen.value = vv.height < window.innerHeight * 0.78
  }

  onMounted(() => {
    if (!import.meta.client || !window.visualViewport) return
    update()
    window.visualViewport.addEventListener('resize', update)
    window.visualViewport.addEventListener('scroll', update)
  })
  onBeforeUnmount(() => {
    if (!import.meta.client || !window.visualViewport) return
    window.visualViewport.removeEventListener('resize', update)
    window.visualViewport.removeEventListener('scroll', update)
  })

  return { height, offsetTop, keyboardOpen }
}
