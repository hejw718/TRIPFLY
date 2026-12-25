// 防呆：同一件事不要在兩個地方各算一次。
//
// 這條規則是從票券與車資系統審出來的——同一種錯在那個子系統裡出現七次，
// 全都是「同一件事算兩次，兩邊算法不同」：粗估車資 vs 官方票價表、
// rail 判斷寫在兩個檔、儲值卡定義有三份、公開頁自己算一套回本。
// 每一個都是事後才發現，所以改成建置期擋下來。
//
// 兩種情況：
//   重複  同名、內容也幾乎一樣  → 抽成一份，其餘 import
//   分歧  同名、內容不一樣      → 兩邊行為會不一致，先確認是不是同一件事
//
// 確定可以共存的，寫進 ALLOW 並附理由。
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

// 名稱 → 為什麼可以有多份
const ALLOW = {
  // 同名但做的是完全不同的事，不是重複
  buildDayStops: '時間軸鏈（dayStops）與匯出列（tripExportModel），同名不同事',
  normalize: '各自領域的正規化，處理對象不同',
  clean: '各自領域的字串清理，規則不同',
  cleanText: '各自模組的輸入清理，長度與允許字元不同',
  storageKey: '各自模組的 localStorage 命名，前綴不同',
  readCacheItem: '兩支 server API 各自的 KV 快取讀取，型別不同',
  saveCache: '兩支 server API 各自的 KV 快取寫入，型別不同',
  normalizeKey: '各自領域的 key 正規化',
  sanitizeFlight: '匯入與發佈兩條路徑的班機整理，欄位不同',
}

const SRC_DIRS = ['utils', 'composables', 'server', 'data', 'config']
const walk = (dir, fn) => {
  for (const entry of readdirSync(dir)) {
    if (['node_modules', '.nuxt', '.output', '.git', 'tests'].includes(entry)) continue
    const p = join(dir, entry)
    statSync(p).isDirectory() ? walk(p, fn) : fn(p)
  }
}

const files = []
for (const dir of SRC_DIRS) {
  try { walk(dir, (p) => { if (/\.(ts|mjs)$/.test(p)) files.push(p) }) } catch {}
}

/** 從 { 開始抓到配對的 }，字串與註解裡的括號不算 */
function blockAt(src, openIndex) {
  let depth = 0
  for (let i = openIndex; i < src.length; i++) {
    const c = src[i]
    if (c === '"' || c === "'" || c === '`') {
      const quote = c
      i++
      while (i < src.length && src[i] !== quote) i += src[i] === '\\' ? 2 : 1
      continue
    }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i); if (i < 0) return null; i++; continue }
    if (c === '{') depth++
    else if (c === '}' && --depth === 0) return src.slice(openIndex, i + 1)
  }
  return null
}

/**
 * 把註解、字串與樣板字面值換成空白，長度不變。
 * 不先清掉的話，網址裡的 https://host/path 會被當成正規式字面值。
 */
function blankLiterals(src) {
  const out = src.split('')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') out[i++] = ' '; continue }
    if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2)
      const stop = end < 0 ? src.length : end + 2
      while (i < stop) { if (src[i] !== '\n') out[i] = ' '; i++ }
      i--
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      const quote = c
      out[i] = ' '
      i++
      while (i < src.length && src[i] !== quote) {
        if (src[i] === '\\') { out[i] = ' '; i++ }
        if (i < src.length && src[i] !== '\n') out[i] = ' '
        i++
      }
      if (i < src.length) out[i] = ' '
      continue
    }
  }
  return out.join('')
}

/** / 前面是這些就是正規式的開頭，不是除號 */
const REGEX_START = /[(,=:[!&|?{};+\-*%~^]|\breturn\b|\btypeof\b|\bcase\b$/

/** 比對用：去掉註解與所有空白 */
const shape = (body) =>
  body.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/\s+/g, '')

const defs = new Map()
const regexes = new Map()
const push = (map, key, value) => map.set(key, [...(map.get(key) || []), value])

for (const file of files) {
  const src = readFileSync(file, 'utf8')
  for (const m of src.matchAll(/^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm)) {
    const open = src.indexOf('{', m.index + m[0].length)
    const body = open < 0 ? null : blockAt(src, open)
    if (body) push(defs, m[1], { file, shape: shape(body) })
  }
  for (const m of src.matchAll(/^(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(\([^)]*\)|[A-Za-z_$][\w$]*)\s*(?::[^=]+)?=>/gm)) {
    const after = m.index + m[0].length
    const open = src.indexOf('{', after)
    const semi = src.indexOf('\n', after)
    const body = open >= 0 && open < semi ? blockAt(src, open) : src.slice(after, semi < 0 ? undefined : semi)
    if (body && shape(body).length > 12) push(defs, m[1], { file, shape: shape(body) })
  }
  // 整段一樣的正規式：同一條規則被抄過去，改了一邊另一邊不會跟著動
  const bare = blankLiterals(src)
  for (const m of bare.matchAll(/\/((?:[^/\\\n[]|\\.|\[(?:[^\]\\]|\\.)*\]){24,})\/[gimsuy]*/g)) {
    const before = bare.slice(0, m.index).replace(/\s+$/, '')
    if (!REGEX_START.test(before)) continue
    push(regexes, src.slice(m.index + 1, m.index + 1 + m[1].length), file)
  }
}

let errors = 0
let warnings = 0

for (const [name, list] of defs) {
  const byFile = [...new Map(list.map((d) => [d.file, d])).values()]
  if (byFile.length < 2) continue
  if (ALLOW[name]) continue
  const shapes = new Set(byFile.map((d) => d.shape))
  const where = byFile.map((d) => d.file).join('、')
  if (shapes.size === 1) {
    console.error(`重複：${name}() 在 ${byFile.length} 個檔案裡內容完全一樣 —— ${where}`)
    console.error(`      抽成一份，其餘 import；真要各留一份就加進 scripts/check-duplicates.mjs 的 ALLOW 並寫理由。`)
    errors++
  } else {
    console.warn(`分歧：${name}() 在 ${byFile.length} 個檔案裡同名但內容不同 —— ${where}`)
    console.warn(`      確認是不是同一件事；是的話兩邊行為會不一致，不是的話加進 ALLOW。`)
    warnings++
  }
}

for (const [source, list] of regexes) {
  const where = [...new Set(list)]
  if (where.length < 2) continue
  // 資料檔之間共用的聯盟行銷網址片段不算規則重複
  if (where.every((f) => f.startsWith('data/') || f.startsWith('config/'))) continue
  console.error(`重複：同一條正規式出現在 ${where.length} 個檔案 —— ${where.join('、')}`)
  console.error(`      /${source.slice(0, 60)}${source.length > 60 ? '…' : ''}/`)
  console.error(`      抽成共用的判斷式，不然改了一邊另一邊不會跟著動。`)
  errors++
}

if (errors) {
  console.error(`\n重複 ${errors} 處、分歧 ${warnings} 處。`)
  process.exit(1)
}
console.log(`重複定義檢查通過${warnings ? `（分歧 ${warnings} 處待確認）` : ''}`)
