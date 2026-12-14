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
if (bad) process.exit(1)
console.log('元件 import 檢查通過')
