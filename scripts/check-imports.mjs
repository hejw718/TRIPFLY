// 防呆：components/ 下的元件用短名 <Xxx> 時必須明確 import。
// Nuxt 自動匯入只註冊資料夾前綴名（UiBottomSheet），漏 import 畫面會直接消失且 build 不報錯。
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const comps = new Map()
const walk = (dir, fn) => {
  for (const e of readdirSync(dir)) {
    if (['node_modules', '.nuxt', '.output', '.git'].includes(e)) continue
    const p = join(dir, e)
    if (statSync(p).isDirectory()) walk(p, fn)
    else fn(p)
  }
}
walk('components', (p) => {
  if (p.endsWith('.vue')) comps.set(p.split('/').pop().replace('.vue', ''), p)
})
let bad = 0
walk('.', (p) => {
  if (!p.endsWith('.vue')) return
  const s = readFileSync(p, 'utf8')
  for (const name of comps.keys()) {
    if (p === comps.get(name)) continue
    const imported = new RegExp(`import\\s+${name}\\b`).test(s)
      || new RegExp(`const\\s+${name}\\s*=\\s*defineAsyncComponent`).test(s)
    if (s.includes(`<${name}`) && !imported) {
      console.error(`漏 import: ${p} 使用 <${name}> 但未 import`)
      bad++
    }
  }
})
// 抽屜裡的可捲區忘了標 data-scroll-lock-allow，手機上那一區就捲不動
// （背景鎖定是全域 touchmove preventDefault，沒標的元素一律擋掉）。
// 反過來把放行標在 BottomSheet 面板上不是解法：那會讓整張抽屜放行，
// 內容不可捲的抽屜被拖曳時 iOS 背景又會跟著滑。所以用建置期檢查擋漏標。
const SHEET_HINT = /BottomSheet|lockBodyScroll/
const SCROLLABLE = /overflow-(y-)?auto/
walk('.', (p) => {
  if (!p.endsWith('.vue')) return
  const s = readFileSync(p, 'utf8')
  if (!SHEET_HINT.test(s) || !SCROLLABLE.test(s)) return
  if (s.includes('data-scroll-lock-allow')) return
  console.error(`漏放行: ${p} 是抽屜且有可捲區，但沒標 data-scroll-lock-allow（手機上會捲不動）`)
  bad++
})

if (bad) process.exit(1)
console.log('元件 import 與抽屜捲動檢查通過')
