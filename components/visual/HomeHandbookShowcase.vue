<script setup lang="ts">
// 首頁第一屏主視覺：深墨青文創展示檯（構圖 A）
// 橫排展示 5 款原汁原味的出門手冊成品圖（立體手工剪紙、航空明信片、日系電影劇照、雙段登機證、極簡細線折頁），
// 點任一張透過 BottomSheet 放大檢視原尺寸成品，並可直接帶入建立行程。
import { onBeforeUnmount, onMounted, ref } from 'vue'
import BottomSheet from '~/components/ui/BottomSheet.vue'
import ArrowRightIcon from '~/components/ui/ArrowRightIcon.vue'
import type { TripThemeId } from '~/utils/tripTheme'

const emit = defineEmits<{
  (e: 'create'): void
}>()

interface ShowcasePoster {
  id: TripThemeId
  name: string
  city: string
}

const POSTERS: ShowcasePoster[] = [
  { id: 'papercut', name: '立體手工剪紙', city: '北海道小樽 6 日' },
  { id: 'kawaii-craft', name: 'Q 版航空明信片', city: '沖繩自駕 4 日' },
  { id: 'cinema', name: '日系電影劇照', city: '京都秋日暮色' },
  { id: 'boarding-pass', name: '雙段式登機證', city: '京阪神 5 日' },
  { id: 'editorial-line', name: '極簡細線折頁', city: '京都春櫻紀行' }
]

// 登機證底部條碼線條寬度序列（純裝飾，固定可預期）
const BARCODE_BARS = [2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1, 1, 2, 2, 1, 3, 1, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2]
const barcodeRects = (() => {
  let x = 0
  const list: Array<{ x: number; w: number }> = []
  BARCODE_BARS.forEach((w, i) => {
    if (i % 2 === 0) list.push({ x, w: w * 2 })
    x += w * 2.4
  })
  return { list, totalW: x }
})()

const trackRef = ref<HTMLElement | null>(null)
const activePoster = ref(0)
function onTrackScroll() {
  const el = trackRef.value
  if (!el) return
  const card = el.querySelector<HTMLElement>('.showcase-poster')
  const step = card ? card.offsetWidth + 16 : 268
  activePoster.value = Math.min(POSTERS.length - 1, Math.max(0, Math.round(el.scrollLeft / step)))
}
function goPoster(i: number, user = false) {
  if (user) pauseAutoplay()
  const el = trackRef.value
  if (!el) return
  const card = el.querySelector<HTMLElement>('.showcase-poster')
  const step = card ? card.offsetWidth + 16 : 268
  el.scrollTo({ left: i * step, behavior: 'smooth' })
}
const previewPoster = ref<ShowcasePoster | null>(null)

// 自動輪播：僅手機窄螢幕每 3 秒換一款（桌機一次已露出多張，自動捲動容易把最左張切半，改由左右箭頭切換）；
// 使用者滑動/點點/開預覽時暫停 8 秒；reduced-motion 與頁面不在前景不播
let autoTimer: ReturnType<typeof setInterval> | null = null
let pauseUntil = 0
function pauseAutoplay() { pauseUntil = Date.now() + 8000 }
function startAutoplay() {
  if (typeof window === 'undefined') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  autoTimer = setInterval(() => {
    if (window.innerWidth >= 640) return
    if (document.hidden || previewPoster.value || Date.now() < pauseUntil) return
    goPoster((activePoster.value + 1) % POSTERS.length)
  }, 3000)
}
onMounted(startAutoplay)
onBeforeUnmount(() => { if (autoTimer) clearInterval(autoTimer) })

function scrollTrack(dir: -1 | 1) {
  pauseAutoplay()
  trackRef.value?.scrollBy({ left: dir * 290, behavior: 'smooth' })
}

function openPreview(p: ShowcasePoster) {
  previewPoster.value = p
}

function startWithPoster() {
  previewPoster.value = null
  emit('create')
}
</script>

<template>
  <div class="relative rounded-[28px] border-[1.5px] border-[#3D2C24] bg-[#1E4238] px-4 pb-5 pt-4 shadow-[0_4px_0_#3D2C24] sm:px-6 sm:pb-7">
    <!-- 展示檯頂部輕量標題列與桌機左右滑動鍵 -->
    <div class="flex items-center justify-between gap-3 pb-3.5 text-mini font-semibold text-[#FAF8F3]/70">
      <span class="text-label font-bold text-[#FAF7F0]">手冊做完長這樣</span>
      <span class="ml-auto text-mini font-semibold text-[#FAF7F0]/70">5 款風格・點任一張放大</span>
      <div class="hidden items-center gap-1.5 sm:flex">
        <button
          type="button"
          aria-label="往左看手冊"
          class="flex h-8 w-8 items-center justify-center rounded-full border border-[#FAF8F3]/25 bg-[#FAF8F3]/10 text-[#FAF8F3] transition hover:bg-[#FAF8F3]/20"
          @click="scrollTrack(-1)"
        >
          ←
        </button>
        <button
          type="button"
          aria-label="往右看手冊"
          class="flex h-8 w-8 items-center justify-center rounded-full border border-[#FAF8F3]/25 bg-[#FAF8F3]/10 text-[#FAF8F3] transition hover:bg-[#FAF8F3]/20"
          @click="scrollTrack(1)"
        >
          →
        </button>
      </div>
    </div>

    <!-- 5 張等比例原汁原味華麗手冊橫排展示（等高端正、無膠囊、不扇形） -->
    <div
      ref="trackRef"
      class="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 pt-1 no-scrollbar sm:gap-5"
      @scroll.passive="onTrackScroll" @pointerdown="pauseAutoplay" @touchstart.passive="pauseAutoplay"
    >
      <button
        v-for="p in POSTERS"
        :key="p.id"
        type="button"
        class="showcase-poster group relative shrink-0 snap-start overflow-hidden rounded-[22px] border-[2.5px] border-[#3D2C24] bg-[#FAF8F3] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5E6C4]"
        :aria-label="`放大預覽：${p.name}（${p.city}）`"
        @click="openPreview(p)"
      >
        <div class="poster-scale-box pointer-events-none">
          <!-- 1. 立體手工剪紙（活頁孔洞＋紙膠帶斜貼＋疊壓色紙＋微斜便條） -->
          <div v-if="p.id === 'papercut'" class="flex h-full flex-col bg-[#F3EFE6] text-[#2F3530]">
            <div class="binder-holes">
              <span v-for="n in 8" :key="n" class="binder-hole" />
            </div>
            <div class="flex flex-1 flex-col space-y-3 p-4 pb-5 pt-1.5">
              <div class="relative pb-9">
                <span class="absolute -top-1 left-12 z-20 h-4 w-16 -rotate-6 bg-[#E6C88B]/85 shadow-sm" aria-hidden="true" />
                <div class="-rotate-[0.8deg] rounded-xl bg-white p-1.5 shadow-md">
                  <img src="/illustrations/themes/papercut.jpg" alt="" class="block h-44 w-full rounded-lg object-cover" loading="eager" decoding="async" />
                </div>
                <div class="absolute bottom-0 right-1 z-20 flex w-[84%] rotate-[0.8deg] items-center justify-between gap-2 rounded-xl bg-[#2E5244] px-3.5 py-2.5 text-[#FAF8F3] shadow-lg">
                  <div class="min-w-0">
                    <p class="font-mono text-[10px] text-[#E6C88B]">HOKKAIDO・01/15 – 01/20</p>
                    <p class="truncate text-sm font-extrabold">小樽雪夜運河與湯咖哩</p>
                  </div>
                  <span class="shrink-0 font-mono text-xs font-bold text-[#E6C88B]">6D5N</span>
                </div>
              </div>
              <div class="flex-1 space-y-2 pt-0.5">
                <div class="flex items-center justify-between text-xs font-bold">
                  <span class="text-[#2E5244]">第 2 天剪貼筆記</span>
                  <span class="text-[#737A74]">JR 電車</span>
                </div>
                <div class="space-y-2">
                  <div class="-rotate-[0.6deg] rounded-xl bg-white px-3.5 py-2.5 shadow-sm">
                    <p class="font-mono text-xs font-bold text-[#2E5244]">13:00 – 16:30</p>
                    <p class="mt-0.5 text-sm font-extrabold">小樽運河・紅磚倉庫點燈</p>
                    <p class="text-xs text-[#737A74]">煤氣燈 16:00 點亮・JR 快速 35 分</p>
                  </div>
                  <div class="rotate-[0.6deg] rounded-xl bg-[#FBF4E4] px-3.5 py-2.5 shadow-sm">
                    <p class="font-mono text-xs font-bold text-[#B8503C]">17:30・晚餐</p>
                    <p class="mt-0.5 text-sm font-extrabold">札幌 Garaku 湯咖哩</p>
                    <p class="text-xs text-[#737A74]">今晚住大通公園飯店</p>
                  </div>
                </div>
              </div>
              <div class="flex justify-between pt-1 text-[11px] text-[#737A74]">
                <span class="font-bold text-[#2F3530]">直直走 SmoothWay</span>
                <span>時間為估算參考</span>
              </div>
            </div>
          </div>

          <!-- 2. Q 版航空明信片（航空斜紋＋Q 版大插畫＋明信片左右雙欄＋鋸齒郵票） -->
          <div v-else-if="p.id === 'kawaii-craft'" class="flex h-full flex-col justify-between bg-[#FFFDF7] text-[#3D2C24]">
            <div>
              <div class="airmail-stripe" />
              <div class="px-4 pt-3.5">
                <div class="overflow-hidden rounded-2xl border-2 border-[#3D2C24] bg-[#FFFDF7] shadow-[3px_3px_0_#3D2C24]">
                  <img src="/illustrations/themes/kawaii-craft.jpg" alt="" class="block h-44 w-full object-cover" loading="eager" decoding="async" />
                </div>
              </div>
              <div class="space-y-3 p-4">
                <div class="grid grid-cols-12 gap-3 pt-1">
                  <div class="col-span-7 space-y-2.5 border-r border-dashed border-[#3D2C24]/25 pr-3">
                    <div>
                      <p class="font-mono text-[10px] font-extrabold text-[#0E8FA8]">POSTCARD・D2</p>
                      <p class="mt-0.5 text-sm font-black leading-snug">古宇利大橋＆美國村</p>
                    </div>
                    <div class="divide-y divide-[#3D2C24]/20 border-y border-[#3D2C24]/20 text-xs">
                      <div class="space-y-0.5 py-2">
                        <p class="font-black text-[#0E8FA8]">10:30 古宇利蝦蝦飯</p>
                        <p class="text-[11px] text-[#736862]">過橋海景餐車</p>
                      </div>
                      <div class="space-y-0.5 py-2">
                        <p class="font-black text-[#F27457]">16:30 美國村夕陽</p>
                        <p class="text-[11px] text-[#736862]">今晚住恩納村海濱飯店</p>
                      </div>
                    </div>
                  </div>
                  <div class="col-span-5 flex flex-col justify-between space-y-3">
                    <div class="postage-stamp w-20 rotate-2 self-end px-2 py-2 text-center">
                      <p class="font-mono text-[9px] font-black leading-none">OKINAWA</p>
                      <p class="mt-1 font-mono text-xs font-black text-[#F27457]">06/12</p>
                      <p class="mt-0.5 font-mono text-[9px] text-[#736862]">4D3N</p>
                    </div>
                    <div class="space-y-1.5 pt-2 font-mono text-[10px] text-[#736862]">
                      <p class="border-b border-[#3D2C24]/25 pb-0.5">TO: 旅伴們</p>
                      <p class="border-b border-[#3D2C24]/25 pb-0.5">沖繩自駕團</p>
                      <p class="border-b border-[#3D2C24]/25 pb-0.5">直直走 SmoothWay</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="airmail-stripe" />
          </div>

          <!-- 3. 日系電影劇照（滿版貼頂暮色大圖＋暗部字幕＋深色場記表） -->
          <div v-else-if="p.id === 'cinema'" class="flex h-full flex-col bg-[#111113] text-[#F5F2EB]">
            <div class="relative">
              <img src="/illustrations/themes/cinema.jpg" alt="" class="block h-64 w-full object-cover" loading="eager" decoding="async" />
              <div class="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/65 to-transparent" />
              <div class="absolute inset-x-0 bottom-0 space-y-1 bg-gradient-to-t from-[#111113] via-black/60 to-transparent px-4 pb-4 pt-16">
                <p class="font-mono text-[11px] tracking-[0.2em] text-[#E59A4B]">KYOTO AUTUMN・11/20 – 11/24</p>
                <p class="font-editorial text-xl font-bold leading-snug text-white">京都暮色：楓紅與白川燈火</p>
                <p class="font-editorial pt-0.5 text-xs text-white/85">「黃昏點燈時，沿著水岸慢慢走。」</p>
              </div>
            </div>
            <div class="flex flex-1 flex-col justify-between space-y-4 px-4 pb-5 pt-2">
              <div class="space-y-2">
                <div class="flex items-center justify-between text-xs">
                  <span class="font-mono font-bold text-[#E59A4B]">SCENE 02</span>
                  <span class="font-mono text-[#8A847C]">2 SCENES</span>
                </div>
                <div class="divide-y divide-white/10 border-y border-white/15">
                  <div class="flex gap-3 py-3">
                    <span class="shrink-0 font-mono text-xs text-[#E59A4B]">15:30</span>
                    <div>
                      <p class="font-editorial text-sm font-bold">祇園白川・楓紅町家散步</p>
                      <p class="mt-0.5 text-xs text-[#A19B92]">等 16:40 夕陽與燈籠亮起・步行 10 分</p>
                    </div>
                  </div>
                  <div class="flex gap-3 py-3">
                    <span class="shrink-0 font-mono text-xs text-[#E59A4B]">18:00</span>
                    <div>
                      <p class="font-editorial text-sm font-bold">先斗町 鴨川京料理晚餐</p>
                      <p class="mt-0.5 text-xs text-[#A19B92]">今晚住京都三條町家旅宿</p>
                    </div>
                  </div>
                </div>
              </div>
              <div class="flex justify-between font-mono text-[10px] text-[#8A847C]">
                <span>A SMOOTHWAY TRAVEL FILM</span>
                <span>EST. TIME</span>
              </div>
            </div>
          </div>

          <!-- 4. 雙段式登機證（TPE ✈ KIX＋半圓撕票虛線＋底部條碼） -->
          <div v-else-if="p.id === 'boarding-pass'" class="flex h-full flex-col justify-center bg-[#DDE4EC] p-4 text-[#142E4C]">
            <div class="overflow-hidden rounded-2xl border border-[#142E4C]/15 bg-white shadow-md">
              <div class="flex items-center justify-between bg-[#142E4C] px-4 py-3 text-white">
                <span class="font-mono text-xs font-bold tracking-widest">SMOOTHWAY AIR</span>
                <span class="font-mono text-xs font-bold text-[#F59E0B]">DAY 3 / 5</span>
              </div>
              <div class="space-y-3 px-4 py-3.5">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <p class="font-mono text-[10px] text-[#64748B]">FROM</p>
                    <p class="font-mono text-2xl font-black leading-none">TPE</p>
                    <p class="mt-0.5 text-[11px] text-[#64748B]">台北桃園</p>
                  </div>
                  <div class="flex flex-1 flex-col items-center px-2">
                    <span class="text-sm text-[#E85D2A]">✈</span>
                    <div class="my-1 w-full border-t border-dashed border-[#94A3B8]" />
                    <span class="font-mono text-[10px] text-[#64748B]">5 天 4 夜</span>
                  </div>
                  <div class="text-right">
                    <p class="font-mono text-[10px] text-[#64748B]">TO</p>
                    <p class="font-mono text-2xl font-black leading-none">KIX</p>
                    <p class="mt-0.5 text-[11px] text-[#64748B]">大阪・京都</p>
                  </div>
                </div>
                <div class="grid grid-cols-3 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2 text-center">
                  <div>
                    <p class="font-mono text-[10px] text-[#64748B]">日期</p>
                    <p class="font-mono text-xs font-extrabold">12/30</p>
                  </div>
                  <div class="border-x border-[#E2E8F0]">
                    <p class="font-mono text-[10px] text-[#64748B]">最晚出發</p>
                    <p class="font-mono text-xs font-extrabold text-[#E85D2A]">19:20</p>
                  </div>
                  <div>
                    <p class="font-mono text-[10px] text-[#64748B]">總站數</p>
                    <p class="font-mono text-xs font-extrabold">2 站</p>
                  </div>
                </div>
              </div>
              <div class="bp-tear space-y-3 px-4 py-3.5">
                <div class="divide-y divide-dashed divide-[#CBD5E1]">
                  <div class="flex gap-2.5 py-2">
                    <span class="pt-0.5 font-mono text-xs font-black">09:00</span>
                    <div>
                      <p class="text-sm font-extrabold">日本環球影城 (USJ)</p>
                      <p class="text-xs text-[#64748B]">停留至 19:30・電車 25 分</p>
                    </div>
                  </div>
                  <div class="flex gap-2.5 py-2">
                    <span class="pt-0.5 font-mono text-xs font-black text-[#E85D2A]">19:45</span>
                    <div>
                      <p class="text-sm font-extrabold">九州らーめん亀王 道頓堀店</p>
                      <p class="text-xs text-[#64748B]">今晚住難波道頓堀飯店</p>
                    </div>
                  </div>
                </div>
                <div class="space-y-1 pt-2">
                  <svg :viewBox="`0 0 ${barcodeRects.totalW} 28`" class="h-7 w-full" preserveAspectRatio="none" aria-hidden="true">
                    <rect v-for="(r, idx) in barcodeRects.list" :key="idx" :x="r.x" y="0" :width="r.w" height="28" fill="#142E4C" />
                  </svg>
                  <div class="flex justify-between font-mono text-[10px] text-[#64748B]">
                    <span>SMOOTHWAY-KIX-D03</span>
                    <span>ESTIMATED TIME</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 5. 極簡細線折頁（直排「春櫻紀行」＋圖文左右穿插留白） -->
          <div v-else class="flex h-full flex-col justify-between bg-[#FAF8F3] p-6 text-[#3D2C24]">
            <div class="space-y-5">
              <div class="flex items-start justify-between gap-3 border-b border-[#3D2C24]/20 pb-4 pt-1">
                <div class="space-y-1.5">
                  <p class="text-[11px] font-medium tracking-[0.2em] text-[#4A6B5D]">KYOTO SPRING・04/02 – 04/06</p>
                  <p class="font-editorial text-[24px] font-bold leading-[1.25]">哲學之道與鴨川，<br>春櫻慢慢走。</p>
                </div>
                <p class="vertical-text font-editorial shrink-0 border-l border-[#3D2C24]/20 py-0.5 pl-2 text-xs text-[#736862]">春櫻紀行</p>
              </div>
              <div class="grid grid-cols-12 items-center gap-3">
                <div class="col-span-6 space-y-1">
                  <p class="font-editorial text-xl font-bold leading-none">09:00</p>
                  <p class="pt-0.5 text-sm font-bold">哲學之道・銀閣寺</p>
                  <p class="text-xs leading-relaxed text-[#736862]">早晨人少，沿櫻花水渠散步 15 分往南禪寺。</p>
                </div>
                <div class="col-span-6">
                  <img src="/illustrations/themes/editorial-line.jpg" alt="" class="h-36 w-full select-none object-contain mix-blend-multiply" loading="lazy" decoding="async" />
                </div>
              </div>
              <hr class="border-[#3D2C24]/15">
              <div class="grid grid-cols-[68px_1fr] items-start gap-3">
                <div>
                  <p class="font-editorial text-xl font-bold leading-none text-[#4A6B5D]">12:00</p>
                  <p class="mt-1 text-[11px] text-[#4A6B5D]">午餐預約</p>
                </div>
                <div class="space-y-0.5">
                  <p class="text-sm font-bold">南禪寺 順正湯豆腐</p>
                  <p class="text-xs text-[#736862]">窗邊庭園賞櫻・今晚住京都河原町四條飯店。</p>
                </div>
              </div>
            </div>
            <div class="flex justify-between border-t border-[#3D2C24]/15 pt-3 text-[11px] text-[#736862]">
              <span class="font-editorial font-bold text-[#3D2C24]">直直走 SmoothWay</span>
              <span>時間為估算參考</span>
            </div>
          </div>
        </div>
      </button>
    </div>

    <!-- 進度指示：現在看到第幾款，點了可跳過去 -->
    <div class="flex items-center justify-center gap-1.5 pt-2" role="tablist" aria-label="手冊風格進度">
      <button
        v-for="(p, i) in POSTERS"
        :key="`dot-${p.id}`"
        type="button"
        role="tab"
        :aria-selected="activePoster === i"
        :aria-label="`看第 ${i + 1} 款：${p.name}`"
        class="h-2 rounded-full transition-all"
        :class="activePoster === i ? 'w-6 bg-[#F5E6C4]' : 'w-2 bg-[#FAF8F3]/35 hover:bg-[#FAF8F3]/60'"
        @click="goPoster(i, true)"
      />
    </div>

    <!-- 點任一張成品圖放大預覽（使用共用的 BottomSheet，禁止手刻 fixed） -->
    <BottomSheet
      :open="Boolean(previewPoster)"
      :label="previewPoster ? `${previewPoster.name}・${previewPoster.city}` : '出門手冊風格預覽'"
      panel-class="sm:max-w-[440px]"
      @close="previewPoster = null"
    >
      <div v-if="previewPoster" class="flex min-h-0 flex-1 flex-col px-4">
        <div class="mb-2.5 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <h3 class="truncate text-card font-bold text-[#3D2C24]">{{ previewPoster.name }}</h3>
            <p class="text-mini text-[#736862]">{{ previewPoster.city }} 範例・排完行程一鍵切換</p>
          </div>
          <button
            type="button"
            aria-label="關閉預覽"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#3D2C24]/25 bg-white text-body text-[#3D2C24] hover:bg-[#F2EFE9]"
            @click="previewPoster = null"
          >
            ×
          </button>
        </div>
        <div data-scroll-lock-allow class="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2">
        <div class="mx-auto w-full max-w-[370px] overflow-hidden rounded-[22px] border-2 border-[#3D2C24] shadow-[0_4px_0_#3D2C24]">
          <!-- 重用同款 100% 原尺寸預覽 -->
          <div v-if="previewPoster.id === 'papercut'" class="flex flex-col bg-[#F3EFE6] text-[#2F3530]">
            <div class="binder-holes"><span v-for="n in 8" :key="n" class="binder-hole" /></div>
            <div class="space-y-3 p-4 pb-5 pt-1.5">
              <div class="relative pb-9">
                <span class="absolute -top-1 left-12 z-20 h-4 w-16 -rotate-6 bg-[#E6C88B]/85 shadow-sm" aria-hidden="true" />
                <div class="-rotate-[0.8deg] rounded-xl bg-white p-1.5 shadow-md">
                  <img src="/illustrations/themes/papercut.jpg" alt="北海道小樽雪景立體剪紙" class="block h-44 w-full rounded-lg object-cover" />
                </div>
                <div class="absolute bottom-0 right-1 z-20 flex w-[84%] rotate-[0.8deg] items-center justify-between gap-2 rounded-xl bg-[#2E5244] px-3.5 py-2.5 text-[#FAF8F3] shadow-lg">
                  <div class="min-w-0">
                    <p class="font-mono text-[10px] text-[#E6C88B]">HOKKAIDO・01/15 – 01/20</p>
                    <p class="truncate text-sm font-extrabold">小樽雪夜運河與湯咖哩</p>
                  </div>
                  <span class="shrink-0 font-mono text-xs font-bold text-[#E6C88B]">6D5N</span>
                </div>
              </div>
              <div class="space-y-2">
                <div class="-rotate-[0.6deg] rounded-xl bg-white px-3.5 py-2.5 shadow-sm">
                  <p class="font-mono text-xs font-bold text-[#2E5244]">13:00 – 16:30</p>
                  <p class="mt-0.5 text-sm font-extrabold">小樽運河・紅磚倉庫點燈</p>
                  <p class="text-xs text-[#737A74]">煤氣燈 16:00 點亮・JR 快速 35 分</p>
                </div>
                <div class="rotate-[0.6deg] rounded-xl bg-[#FBF4E4] px-3.5 py-2.5 shadow-sm">
                  <p class="font-mono text-xs font-bold text-[#B8503C]">17:30・晚餐</p>
                  <p class="mt-0.5 text-sm font-extrabold">札幌 Garaku 湯咖哩</p>
                  <p class="text-xs text-[#737A74]">今晚住大通公園飯店</p>
                </div>
              </div>
            </div>
          </div>

          <div v-else-if="previewPoster.id === 'kawaii-craft'" class="bg-[#FFFDF7] text-[#3D2C24]">
            <div class="airmail-stripe" />
            <div class="px-4 pt-3.5">
              <div class="overflow-hidden rounded-2xl border-2 border-[#3D2C24] shadow-[3px_3px_0_#3D2C24]">
                <img src="/illustrations/themes/kawaii-craft.jpg" alt="沖繩海島 Q 版文創插畫" class="block h-44 w-full object-cover" />
              </div>
            </div>
            <div class="grid grid-cols-12 gap-3 p-4">
              <div class="col-span-7 space-y-2 border-r border-dashed border-[#3D2C24]/25 pr-3">
                <p class="font-mono text-[10px] font-extrabold text-[#0E8FA8]">POSTCARD・D2</p>
                <p class="text-sm font-black">古宇利大橋＆美國村</p>
                <div class="divide-y divide-[#3D2C24]/20 border-y border-[#3D2C24]/20 text-xs">
                  <div class="py-2"><p class="font-black text-[#0E8FA8]">10:30 古宇利蝦蝦飯</p><p class="text-[11px] text-[#736862]">過橋海景餐車</p></div>
                  <div class="py-2"><p class="font-black text-[#F27457]">16:30 美國村夕陽</p><p class="text-[11px] text-[#736862]">今晚住恩納村海濱飯店</p></div>
                </div>
              </div>
              <div class="col-span-5 flex flex-col justify-between">
                <div class="postage-stamp w-20 rotate-2 self-end px-2 py-2 text-center">
                  <p class="font-mono text-[9px] font-black leading-none">OKINAWA</p>
                  <p class="mt-1 font-mono text-xs font-black text-[#F27457]">06/12</p>
                  <p class="mt-0.5 font-mono text-[9px] text-[#736862]">4D3N</p>
                </div>
                <div class="space-y-1.5 pt-2 font-mono text-[10px] text-[#736862]">
                  <p class="border-b border-[#3D2C24]/25 pb-0.5">TO: 旅伴們</p>
                  <p class="border-b border-[#3D2C24]/25 pb-0.5">沖繩自駕團</p>
                </div>
              </div>
            </div>
            <div class="airmail-stripe" />
          </div>

          <div v-else-if="previewPoster.id === 'cinema'" class="bg-[#111113] text-[#F5F2EB]">
            <div class="relative">
              <img src="/illustrations/themes/cinema.jpg" alt="京都秋日暮色動畫電影劇照" class="block h-60 w-full object-cover" />
              <div class="absolute inset-x-0 bottom-0 space-y-1 bg-gradient-to-t from-[#111113] via-black/60 to-transparent px-4 pb-4 pt-14">
                <p class="font-mono text-[11px] tracking-[0.2em] text-[#E59A4B]">KYOTO AUTUMN・11/20 – 11/24</p>
                <p class="font-editorial text-xl font-bold text-white">京都暮色：楓紅與白川燈火</p>
                <p class="font-editorial text-xs text-white/85">「黃昏點燈時，沿著水岸慢慢走。」</p>
              </div>
            </div>
            <div class="divide-y divide-white/10 px-4 pb-4 pt-1">
              <div class="flex gap-3 py-2.5"><span class="font-mono text-xs text-[#E59A4B]">15:30</span><div><p class="font-editorial text-sm font-bold">祇園白川・楓紅町家散步</p><p class="text-xs text-[#A19B92]">等 16:40 夕陽與燈籠亮起</p></div></div>
              <div class="flex gap-3 py-2.5"><span class="font-mono text-xs text-[#E59A4B]">18:00</span><div><p class="font-editorial text-sm font-bold">先斗町 鴨川京料理晚餐</p><p class="text-xs text-[#A19B92]">今晚住京都三條町家旅宿</p></div></div>
            </div>
          </div>

          <div v-else-if="previewPoster.id === 'boarding-pass'" class="bg-[#DDE4EC] p-4 text-[#142E4C]">
            <div class="overflow-hidden rounded-2xl border border-[#142E4C]/15 bg-white shadow-md">
              <div class="flex items-center justify-between bg-[#142E4C] px-4 py-3 text-white">
                <span class="font-mono text-xs font-bold tracking-widest">SMOOTHWAY AIR</span>
                <span class="font-mono text-xs font-bold text-[#F59E0B]">DAY 3 / 5</span>
              </div>
              <div class="space-y-3 px-4 py-3.5">
                <div class="flex items-center justify-between gap-2">
                  <div><p class="font-mono text-[10px] text-[#64748B]">FROM</p><p class="font-mono text-2xl font-black leading-none">TPE</p></div>
                  <div class="flex flex-1 flex-col items-center px-2"><span class="text-sm text-[#E85D2A]">✈</span><div class="my-1 w-full border-t border-dashed border-[#94A3B8]" /></div>
                  <div class="text-right"><p class="font-mono text-[10px] text-[#64748B]">TO</p><p class="font-mono text-2xl font-black leading-none">KIX</p></div>
                </div>
              </div>
              <div class="bp-tear space-y-2.5 px-4 py-3.5">
                <div class="divide-y divide-dashed divide-[#CBD5E1]">
                  <div class="flex gap-2.5 py-2"><span class="font-mono text-xs font-black">09:00</span><div><p class="text-sm font-extrabold">日本環球影城 (USJ)</p><p class="text-xs text-[#64748B]">停留至 19:30・電車 25 分</p></div></div>
                  <div class="flex gap-2.5 py-2"><span class="font-mono text-xs font-black text-[#E85D2A]">19:45</span><div><p class="text-sm font-extrabold">九州らーめん亀王 道頓堀店</p><p class="text-xs text-[#64748B]">今晚住難波道頓堀飯店</p></div></div>
                </div>
                <svg :viewBox="`0 0 ${barcodeRects.totalW} 28`" class="h-7 w-full pt-1" preserveAspectRatio="none" aria-hidden="true">
                  <rect v-for="(r, idx) in barcodeRects.list" :key="idx" :x="r.x" y="0" :width="r.w" height="28" fill="#142E4C" />
                </svg>
              </div>
            </div>
          </div>

          <div v-else class="space-y-4 bg-[#FAF8F3] p-5 text-[#3D2C24]">
            <div class="flex items-start justify-between gap-3 border-b border-[#3D2C24]/20 pb-3">
              <div>
                <p class="text-[11px] font-medium tracking-[0.2em] text-[#4A6B5D]">KYOTO SPRING・04/02 – 04/06</p>
                <p class="font-editorial mt-1 text-[22px] font-bold leading-snug">哲學之道與鴨川，<br>春櫻慢慢走。</p>
              </div>
              <p class="vertical-text font-editorial shrink-0 border-l border-[#3D2C24]/20 pl-2 text-xs text-[#736862]">春櫻紀行</p>
            </div>
            <div class="grid grid-cols-12 items-center gap-3">
              <div class="col-span-6 space-y-1">
                <p class="font-editorial text-xl font-bold">09:00</p>
                <p class="text-sm font-bold">哲學之道・銀閣寺</p>
                <p class="text-xs text-[#736862]">早晨人少，沿櫻花水渠散步。</p>
              </div>
              <div class="col-span-6">
                <img src="/illustrations/themes/editorial-line.jpg" alt="京都春櫻手繪插畫" class="h-32 w-full object-contain mix-blend-multiply" />
              </div>
            </div>
          </div>
        </div>

        </div>
        <button
          type="button"
          class="btn-ink doodle-press mx-auto mt-3 h-11 w-full max-w-[370px] shrink-0 text-body font-bold"
          @click="startWithPoster"
        >
          免費做我的出門手冊
          <ArrowRightIcon class="!h-3.5 !w-3.5 !opacity-100" />
        </button>
      </div>
    </BottomSheet>
  </div>
</template>

<style scoped>
/* 固定等比例縮放：原版 370×540 縮放到 252×368（手機）／ 266×388（桌機），確保 5 款細節 100% 不跑版、絕不忽高忽低 */
.showcase-poster {
  width: 252px;
  height: 368px;
  box-shadow: 0 14px 28px rgba(0, 0, 0, 0.3), 0 5px 0 rgba(18, 24, 26, 0.92);
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}
.showcase-poster:hover {
  transform: translateY(-6px);
}
.poster-scale-box {
  width: 370px;
  height: 540px;
  transform: scale(0.681);
  transform-origin: top left;
}
@media (min-width: 640px) {
  .showcase-poster {
    width: 266px;
    height: 388px;
  }
  .poster-scale-box {
    transform: scale(0.719);
  }
}

.font-editorial {
  font-family: 'Noto Serif TC', 'Songti TC', 'PMingLiU', Georgia, serif;
}
.vertical-text {
  writing-mode: vertical-rl;
  text-orientation: upright;
  letter-spacing: 0.2em;
}
.airmail-stripe {
  height: 7px;
  background: repeating-linear-gradient(
    -45deg,
    #0e8fa8 0 12px,
    #fffdf7 12px 20px,
    #f27457 20px 32px,
    #fffdf7 32px 40px
  );
}
.postage-stamp {
  border: 2px dashed #3d2c24;
  background: #f5e6c4;
  box-shadow: 2px 2px 0 #3d2c24;
}
.binder-holes {
  display: flex;
  justify-content: space-between;
  padding: 10px 18px 4px;
}
.binder-hole {
  width: 11px;
  height: 11px;
  border-radius: 999px;
  background: #d8d1c4;
  box-shadow: inset 0 2px 3px rgba(0, 0, 0, 0.22);
}
.bp-tear {
  position: relative;
  border-top: 2px dashed #cbd5e1;
}
.bp-tear::before,
.bp-tear::after {
  content: '';
  position: absolute;
  top: -11px;
  width: 20px;
  height: 20px;
  border-radius: 999px;
  background: #dde4ec;
}
.bp-tear::before {
  left: -26px;
}
.bp-tear::after {
  right: -26px;
}

@media (prefers-reduced-motion: reduce) {
  .showcase-poster {
    transition: none;
  }
  .showcase-poster:hover {
    transform: none;
  }
}
</style>
