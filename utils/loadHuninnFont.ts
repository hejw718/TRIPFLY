// Huninn 只在繪本風（手冊／全程圖）與旅手帳手冊用到，
// 不放全站 head 擋首屏；用到時才動態載入一次。
let loaded = false

export function loadHuninnFont() {
  if (!import.meta.client || loaded) return
  loaded = true
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = 'https://fonts.googleapis.com/css2?family=Huninn:wght@400&display=swap'
  document.head.appendChild(link)
}
