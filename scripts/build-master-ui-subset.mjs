// 從 @master/ui standalone.css（預編譯全量 655KB）抽出全站實際用到的
// components 子集到 assets/css/master-ui-subset.css。
// 元件源碼含 Master CSS @apply，無法用 Tailwind 的 PostCSS 直接編譯，
// 所以從預編譯檔以 rule 為單位過濾：selector 的 class root 在白名單內
// （或 :root/:host theme 變數）才保留，巢狀 & 規則跟著父規則走。
// 升級 @master/ui 或新增用到元件時：改白名單後重跑 `node scripts/build-master-ui-subset.mjs`
import { readFileSync, writeFileSync } from 'node:fs'
import postcss from 'postcss'

const USED_ROOTS = new Set([
  'btn', 'input', 'select', 'badge', 'chip', 'card', 'segmented', 'alert', 'icon', 'field'
])

const src = readFileSync('node_modules/@master/ui/dist/standalone.css', 'utf8')
const root = postcss.parse(src)

function keepSelector(selector) {
  if (selector.includes(':root') || selector.includes(':host')) return true
  const classes = [...selector.matchAll(/\.([A-Za-z][A-Za-z0-9_-]*)/g)].map((m) => m[1])
  return classes.some((c) => USED_ROOTS.has(c.split('-')[0]))
}

// 先收集保留規則引用的 keyframes 名稱
const keptDeclValues = []
root.walkRules((rule) => {
  // 只看最外層 rule（父層是 @layer 或 root），巢狀 & 跟父規則
  const parent = rule.parent
  const isTop = parent.type === 'root' || (parent.type === 'atrule' && parent.name === 'layer')
  if (!isTop) return
  if (keepSelector(rule.selector)) {
    rule.walkDecls((d) => keptDeclValues.push(d.value))
  }
})
const usedKeyframes = new Set()
for (const v of keptDeclValues) {
  for (const m of v.matchAll(/[A-Za-z][A-Za-z0-9_-]*/g)) usedKeyframes.add(m[0])
}

root.walkRules((rule) => {
  const parent = rule.parent
  const isTop = parent.type === 'root' || (parent.type === 'atrule' && parent.name === 'layer')
  if (isTop && !keepSelector(rule.selector)) rule.remove()
})
root.walkAtRules('keyframes', (at) => {
  if (!usedKeyframes.has(at.params.trim())) at.remove()
})
// 清掉變空的 @layer / @media / @supports 容器（由內而外重複到穩定）
let changed = true
while (changed) {
  changed = false
  root.walkAtRules((at) => {
    if (at.nodes && at.nodes.length === 0 && at.name !== 'layer') {
      at.remove()
      changed = true
    }
  })
  root.walkAtRules('layer', (at) => {
    if (at.nodes && at.nodes.length === 0) {
      at.remove()
      changed = true
    }
  })
}

const header =
  '/*! @master/ui 2.3.3 子集（btn/input/select/badge/chip/card/segmented/alert/icon/field）\n' +
  ' * 由 scripts/build-master-ui-subset.mjs 從 standalone.css 抽出，勿手改。MIT License | https://ui.master.co */\n'
const out = header + root.toString()
writeFileSync('assets/css/master-ui-subset.css', out)
console.log(`standalone ${src.length} -> subset ${out.length} bytes`)
