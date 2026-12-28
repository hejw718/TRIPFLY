<script setup lang="ts">
// 首頁主視覺：一本迷你出門手冊，主打「順路」——
//   上：迷你路線圖，灰色虛線是「亂排會來回跑」，實線是直直走（西→東一路往前）
//   下：排好的時間卡；外框預設套當季裝飾，想看其他風格自己點（不自動輪播，不跟主按鈕搶注意力）
// 站點取自 data/places（座標照實投影），時間為示意；裝飾用手冊頁同一套元件，不另外畫。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import ThemeBand from '~/components/planner/ThemeBand.vue'
import SeasonDecor from '~/components/planner/SeasonDecor.vue'
import { THEME_PAPER_BG, TRIP_THEME_OPTIONS, type TripThemeId } from '~/utils/tripTheme'
import { SEASON_LABEL, decorSeasonFor, type BookSeason } from '~/utils/bookSeason'
import { seasonCssVars } from '~/utils/seasonPalette'
import { loadHuninnFont } from '~/utils/loadHuninnFont'
import type { Trinket } from '~/utils/tripTrinkets'
import { getPlaceById } from '~/data/places'
import { estimateTravelMinutes } from '~/utils/routeMath'

type LookId = 'season' | TripThemeId

// 釜山一天：金海機場 → 西面 → 廣安里 → 海雲台（經度由西往東，實際就是順路）
// 店名與座標直接取 data/places，不另抄一份；時間為示意
const STOP_META = [
  { id: 'busan-gimhae-airport', short: '金海機場', time: '14:00', tag: '機場' },
  { id: 'busan-seomyeon', short: '西面', time: '15:30', tag: '' },
  { id: 'busan-gwangalli', short: '廣安里', time: '17:30', tag: '夜景' },
  { id: 'busan-matchandeul', short: '海雲台', time: '19:00', tag: '晚餐' }
]
const PLACES = STOP_META.map((m) => getPlaceById(m.id)!)
const STOPS = STOP_META.map((m, i) => ({ ...m, name: PLACES[i].name, lat: PLACES[i].lat, lng: PLACES[i].lng }))
const MESSY_ORDER = [0, 2, 1, 3] // 亂排：先衝廣安里再折回西面，再去海雲台
// 亂排多花的車程：用規劃器同一套移動時間估算（estimateTravelMinutes）算兩種順序的總和，不寫死
const totalTravelMinutes = (order: number[]) =>
  order.slice(1).reduce((sum, to, k) => sum + estimateTravelMinutes(PLACES[order[k]], PLACES[to]).minutes, 0)
const SAVED_MINUTES = totalTravelMinutes(MESSY_ORDER) - totalTravelMinutes([0, 1, 2, 3])
// 資料變動算出來 ≤ 0 就不顯示分鐘數，只講順不順
const savedText = SAVED_MINUTES > 0 ? `約 ${SAVED_MINUTES} 分鐘` : ''
const W = 320
const H = 128
const lngs = STOPS.map((s) => s.lng)
const lats = STOPS.map((s) => s.lat)
const [minLng, maxLng, minLat, maxLat] = [Math.min(...lngs), Math.max(...lngs), Math.min(...lats), Math.max(...lats)]
const pts = STOPS.map((s) => ({
  x: 28 + ((s.lng - minLng) / (maxLng - minLng)) * (W - 56),
  y: 40 + ((maxLat - s.lat) / (maxLat - minLat)) * (H - 66)
}))
const smoothPath = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
// 亂排：機場 → 先衝廣安里 → 折回西面 → 再往東去海雲台；用往上拱的弧線畫，看得出來回跑
const messyPath = MESSY_ORDER.slice(1).reduce((d, to, k) => {
  const a = pts[MESSY_ORDER[k]]
  const b = pts[to]
  const lift = k === 1 ? 30 : -26 // 折返那段往下繞，其他往上拱
  return `${d} Q${((a.x + b.x) / 2).toFixed(1)} ${(Math.min(a.y, b.y) - lift).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
}, `M${pts[MESSY_ORDER[0]].x.toFixed(1)} ${pts[MESSY_ORDER[0]].y.toFixed(1)}`)

const TRINKETS: Trinket[] = [
  { kind: 'food', label: '鹽烤肉' },
  { kind: 'ticket', label: '交通卡' },
  { kind: 'sight', label: '西面商圈' },
  { kind: 'camera', label: '廣安大橋' }
]

// 一鍵順路示範：進站先停留亂排約 0.9 秒，再自動切順路（只自動播一次）；
// 之後使用者可手動來回切換，每次重播描繪與卡片重排。reduced-motion 直接呈現順路最終狀態。
const smooth = ref(false)
const reducedMotion = ref(false)
let autoTimer: ReturnType<typeof setTimeout> | null = null
function toggleSmooth() { smooth.value = !smooth.value }
const displayStops = computed(() => (smooth.value ? STOPS : MESSY_ORDER.map((i) => STOPS[i])).slice(0, 2))
const season = ref<BookSeason | null>(null)
const look = ref<LookId>('bento')
const looks = computed(() => [
  ...(season.value ? [{ id: 'season' as LookId, label: `${SEASON_LABEL[season.value]}版`, dot: '#B5432E' }] : []),
  ...TRIP_THEME_OPTIONS.map((o) => ({ id: o.id as LookId, label: o.label, dot: o.dotColor }))
])
const theme = computed<TripThemeId>(() => (look.value === 'season' ? 'bento' : look.value))
function pick(id: LookId) {
  look.value = id
  if (id === 'crayon') loadHuninnFont()
}
// 進入視口才播進場動畫（路線描繪、站點錯開滑入）；不支援 IO 就直接顯示
const root = ref<HTMLElement | null>(null)
const entered = ref(false)
let io: IntersectionObserver | null = null
onBeforeUnmount(() => { io?.disconnect(); if (autoTimer) clearTimeout(autoTimer) })
onMounted(() => {
  if (typeof IntersectionObserver === 'undefined' || !root.value) entered.value = true
  else {
    io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) {
        entered.value = true
        io?.disconnect()
      }
    }, { threshold: 0.3 })
    io.observe(root.value)
  }
  reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reducedMotion.value) smooth.value = true
  else autoTimer = setTimeout(() => { smooth.value = true }, 900)
  const d = new Date()
  season.value = decorSeasonFor(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`)
  if (season.value) look.value = 'season'
})
</script>

<template>
  <div ref="root" class="mx-auto w-full max-w-[360px] text-left">
    <div
      class="hs-book relative overflow-hidden rounded-[24px] border-2 border-[#3D2C24] shadow-[0_4px_0_#3D2C24]"
      :class="[`hs-${look}`, { 'hs-in': entered }]"
      :style="look === 'season' && season ? seasonCssVars(season, 'cozy') : { backgroundColor: THEME_PAPER_BG[theme] }"
      aria-hidden="true"
    >
      <!-- 切換風格：整本內頁交叉淡入＋微幅位移（key 換掉就重播路線描繪） -->
      <Transition name="hs-swap" mode="out-in">
        <div :key="look">
          <!-- 頂部裝飾（縮小放進 64px 高的帶子裡，五款同高，下面不跳） -->
          <div class="relative h-16 overflow-hidden">
            <div class="absolute left-0 top-0 w-[139%] origin-top-left scale-[0.72]">
              <div v-if="look === 'season' && season" class="relative h-[90px]">
                <SeasonDecor :season="season" variant="cozy" part="top" />
              </div>
              <div v-else class="px-4 pt-3"><ThemeBand :theme="theme" :trinkets="TRINKETS" summary="1 天・4 站" /></div>
            </div>
          </div>

          <div class="px-4">
            <p class="hs-crumb text-mini font-mono-num text-[#4A6B5D]">釜山 · 第 1 天</p>
            <p class="hs-title text-card font-bold text-[#1E3240]">落地就出發，一路往東玩</p>
          </div>

          <!-- 迷你路線圖：亂排（灰虛線，輕脈動）vs 直直走（實線，進場描繪） -->
          <div class="hs-map relative mx-4 mt-2 rounded-xl border border-[#D7E1E8] bg-white">
            <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3 pt-2">
              <span class="hs-status inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-mini font-semibold transition-colors duration-300" :class="smooth ? 'bg-[#E3ECE6] text-[#2F6B4F]' : 'bg-[#FDF0E4] text-[#9A5B1E]'">{{ smooth ? (savedText ? `✓ 省下${savedText}` : '✓ 已順路') : (savedText ? `⚠ 多繞${savedText}` : '⚠ 亂排會來回跑') }}</span>
              <button type="button" role="switch" :aria-checked="smooth" aria-label="一鍵順路" class="hs-toggle inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-mini font-semibold transition-colors duration-200" :class="smooth ? 'border-[#1E3240] bg-[#1E3240] text-white' : 'border-[#D7E1E8] bg-white text-[#1E3240]'" @click="toggleSmooth">
                一鍵順路
                <span class="relative inline-block h-4 w-7 rounded-full transition-colors duration-200" :class="smooth ? 'bg-[#7FB69E]' : 'bg-[#D7E1E8]'"><span class="hs-knob absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all duration-200" :class="smooth ? 'left-[14px]' : 'left-0.5'" /></span>
              </button>
            </div>
            <svg :viewBox="`0 0 ${W} ${H}`" class="block w-full">
              <path :d="`M0 ${H - 18} C 90 ${H - 30}, 200 ${H - 6}, ${W} ${H - 26} L ${W} ${H} L 0 ${H} Z`" fill="#DCEBF5" />
              <path :d="messyPath" class="hs-messy" fill="none" :stroke="smooth ? '#D3DCE3' : '#C47B3A'" stroke-width="2" stroke-dasharray="5 5" />
              <path v-if="smooth" :key="`smooth-${smooth}`" :d="smoothPath" class="hs-line" fill="none" stroke="#1E3240" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" pathLength="1" />
              <g v-for="(p, i) in pts" :key="i" class="hs-pin" :style="{ '--d': `${400 + i * 260}ms` }">
                <circle :cx="p.x" :cy="p.y" r="9" fill="#1E3240" />
                <text :x="p.x" :y="p.y + 3.5" text-anchor="middle" font-size="10" font-weight="700" fill="#FFFFFF">{{ smooth ? i + 1 : MESSY_ORDER.indexOf(i) + 1 }}</text>
                <text :x="p.x" :y="p.y - 13" text-anchor="middle" font-size="11" font-weight="700" fill="#1E3240">{{ STOPS[i].short }}</text>
              </g>
            </svg>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-t border-[#E6EEF3] px-3 py-1.5 text-mini">
              <span class="inline-flex items-center gap-1 whitespace-nowrap font-bold text-[#1E3240]"><span class="inline-block h-[3px] w-4 rounded bg-[#1E3240]" />直直走・不走回頭路</span>
              <span class="inline-flex items-center gap-1 whitespace-nowrap text-[#566C7C]"><span class="inline-block w-4 border-t-2 border-dashed" :class="smooth ? 'border-[#D3DCE3]' : 'border-[#C47B3A]'" />亂排會來回跑</span>
            </div>
          </div>

          <!-- 排好的時間卡（前兩站）：依序錯開滑入 -->
          <div class="space-y-2 px-4 pt-2.5 pb-4">
            <div
              v-for="(s, i) in displayStops"
              class="hs-card hs-stagger flex items-center gap-2.5 rounded-xl border border-[#D7E1E8] bg-white px-3 py-2"
              :style="{ '--d': `${i * 45}ms` }" :key="`${smooth}-${s.name}`"
            >
              <span class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1E3240] text-mini font-bold text-white">{{ i + 1 }}</span>
              <div class="min-w-0">
                <p class="font-mono-num text-mini font-semibold text-[#566C7C]">{{ s.time }}<template v-if="s.tag"> · {{ s.tag }}</template></p>
                <p class="truncate text-desc font-bold text-[#1E3240]">{{ s.name }}</p>
              </div>
            </div>
            <p class="hs-more hs-stagger text-center text-mini text-[#566C7C]" style="--d: 1060ms">…再 2 站，時間和交通都幫你算好</p>
          </div>
        </div>
      </Transition>
    </div>

    <!-- 風格標籤：手機單排可橫滑、桌機換行置中（不超出右欄）；選中＝深森林炭底白字＋色點（跟主按鈕同調），未選＝炭褐線框膠囊 -->
    <div class="-mx-5 mt-3 overflow-x-auto px-5 pb-1 no-scrollbar md:mx-0 md:overflow-visible md:px-0">
      <div class="mx-auto flex w-max flex-nowrap items-center gap-1.5 md:w-auto md:flex-wrap md:justify-center" role="radiogroup" aria-label="手冊風格預覽">
        <button
          v-for="l in looks"
          :key="l.id"
          type="button"
          role="radio"
          :aria-checked="look === l.id"
          class="hs-chip inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-[#3D2C24] px-3 text-mini"
          :class="look === l.id ? 'bg-[#233034] font-bold text-white' : 'bg-white text-[#3D2C24] hover:bg-[#FAF8F3]'"
          @click="pick(l.id)"
        >
          <span class="inline-block h-2 w-2 rounded-full" :style="{ backgroundColor: l.dot }" />{{ l.label }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ── 動態參數（時間／曲線／延遲都在這裡調） ──
 * 進場：直直走實線 1.1s 描繪（延遲 300ms）→ 站點圓點依序冒出（--d：400ms 起每站 +260ms）
 *       → 下方時間卡錯開滑入（--d：900ms 起每張 +80ms），亂排虛線 2.4s 輕脈動
 * 換風格：內頁 out 100ms、in 260ms 交叉淡入＋上移 6px；卡片背景色 260ms 漸變
 * 只有 transform／opacity／stroke-dashoffset 在動，不觸發版面重排 */
.hs-book { transition: background-color 220ms ease-out, border-color 220ms ease-out, box-shadow 220ms ease-out; }
.hs-line { stroke-dasharray: 1; stroke-dashoffset: 1; }
.hs-line { animation: hs-draw 0.9s cubic-bezier(0.33, 1, 0.68, 1) forwards; }
.hs-pin, .hs-stagger { opacity: 0; }
.hs-pin { transform-box: fill-box; transform-origin: center; }
.hs-in .hs-pin { animation: hs-pop 320ms var(--d) cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }
.hs-card { animation: hs-rise 320ms var(--d) ease-out both; }
.hs-in .hs-stagger { animation: hs-rise 320ms var(--d) ease-out forwards; }
.hs-in .hs-messy { animation: hs-pulse 2.4s 1.4s ease-in-out infinite; }
@keyframes hs-draw { to { stroke-dashoffset: 0; } }
@keyframes hs-pop { from { opacity: 0; transform: scale(0.4); } to { opacity: 1; transform: scale(1); } }
@keyframes hs-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
@keyframes hs-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
.hs-swap-enter-active { transition: opacity 260ms ease-out, transform 260ms ease-out; }
.hs-swap-leave-active { transition: opacity 100ms ease-in; }
.hs-swap-enter-from { opacity: 0; transform: translateY(6px); }
.hs-swap-leave-to { opacity: 0; }
/* 風格標籤：hover 微幅上浮、按下回彈 */
.hs-chip { transition: background-color 160ms ease-out, border-color 160ms ease-out, transform 160ms ease-out; }
.hs-chip:hover { transform: translateY(-1px); }
.hs-chip:active { transform: scale(0.96); }
@media (prefers-reduced-motion: reduce) {
  .hs-book, .hs-chip, .hs-swap-enter-active, .hs-swap-leave-active { transition: none; }
  .hs-line { stroke-dashoffset: 0; }
  .hs-pin, .hs-stagger { opacity: 1; }
  .hs-line, .hs-card, .hs-in .hs-pin, .hs-in .hs-stagger, .hs-in .hs-messy { animation: none; }
  .hs-status, .hs-toggle, .hs-knob { transition: none; }
  .hs-chip:hover, .hs-chip:active { transform: none; }
}
/* 季節：紙張底色與字色來自 --sc-*（跟手冊同一套） */
.hs-season { background: linear-gradient(180deg, var(--sc-bg1), var(--sc-bg2)); }
.hs-season .hs-title { color: var(--sc-ink); }
.hs-season .hs-crumb { color: var(--sc-accent); }
.hs-season .hs-card, .hs-season .hs-map { border-color: var(--sc-card-line); box-shadow: 0 2px 0 var(--sc-card-shadow); }
/* 01 小物標本：黑框＋錯位陰影 */
.hs-bento .hs-card, .hs-bento .hs-map { border: 2px solid #23201c; box-shadow: 3px 3px 0 #23201c; }
/* 02 軟糖貼紙：厚白邊＋粉色軟陰影 */
.hs-squishy .hs-card, .hs-squishy .hs-map { border: 3px solid #ffffff; border-radius: 18px; box-shadow: 0 4px 0 #ffb3c6; }
/* 03 順路藍圖：深藍格線底、白卡藍框 */
.hs-blueprint {
  background:
    linear-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1px) 0 0 / 24px 24px,
    linear-gradient(90deg, rgba(255, 255, 255, 0.12) 1px, transparent 1px) 0 0 / 24px 24px,
    #14437a !important;
}
.hs-blueprint .hs-title, .hs-blueprint .hs-more { color: #ffffff; }
.hs-blueprint .hs-crumb { color: #fbe14a; }
.hs-blueprint .hs-card, .hs-blueprint .hs-map { border: 1.5px solid #9cc3ff; }
/* 04 蠟筆手帳：圓體、歪歪的彩色框 */
.hs-crayon { font-family: 'Huninn', 'Noto Sans TC', sans-serif; }
.hs-crayon .hs-card, .hs-crayon .hs-map { border: 2.5px solid #29b6f6; border-radius: 18px 8px 20px 10px / 10px 18px 8px 18px; }
.hs-crayon .hs-card:nth-child(2) { border-color: #ef5350; }

/* 05 貼紙手帳：奶油點點、白邊貼紙卡 */
.hs-sticker-journal { background: radial-gradient(circle, rgba(138,90,59,0.14) 1.2px, transparent 1.7px) 0 0 / 16px 16px, #fbf3e4 !important; }
.hs-sticker-journal .hs-card, .hs-sticker-journal .hs-map { border: 3px solid #ffffff; border-radius: 18px; box-shadow: 0 3px 8px rgba(138,90,59,0.2); }
/* 06 日式和紙：米色、鼠尾草綠撕紙感框 */
.hs-washi { background: #f5efe3 !important; }
.hs-washi .hs-card, .hs-washi .hs-map { border: 2px solid #b9c4b2; border-radius: 8px 22px 8px 22px; box-shadow: 0 2px 0 rgba(201,168,106,0.4); }
/* 07 韓系日記：粉彩點點、圓潤粉框 */
.hs-korean-diary { background: radial-gradient(circle, rgba(244,167,195,0.35) 1.3px, transparent 1.8px) 0 0 / 15px 15px, #fff5f8 !important; }
.hs-korean-diary .hs-card, .hs-korean-diary .hs-map { border: 2.5px solid #f3d3e0; border-radius: 24px; box-shadow: 0 3px 0 rgba(244,167,195,0.45); }
</style>
