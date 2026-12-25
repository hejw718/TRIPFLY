<script setup lang="ts">
// 出門手冊標題區最上面的一條風格裝飾帶（排在版面流裡，不蓋到按鈕）；有季節裝飾時改由季節款接手。
//   bento     01 標籤＋這趟的四格小物
//   squishy   一排厚白邊軟糖貼紙彈跳
//   blueprint 流動虛線路線＋轉乘圓點＋刻度、螢光黃註記
//   crayon    小花、手繪小車、微笑太陽、蠟筆波浪線
import type { TripThemeId } from '~/utils/tripTheme'
import { TRINKET_STICKER, type Trinket } from '~/utils/tripTrinkets'
import ThemeSticker from '~/components/planner/ThemeSticker.vue'

defineProps<{
  theme: TripThemeId
  trinkets: Trinket[]
  /** 藍圖註記用，例如「3 天・12 站」 */
  summary: string
}>()

const TRINKET_ICON = TRINKET_STICKER
</script>

<template>
  <div class="theme-band pointer-events-none select-none print:hidden" aria-hidden="true" :data-theme-band="theme">
    <div v-if="theme === 'bento'">
      <span class="inline-block rounded-full border-[1.5px] border-[#23201C] bg-[#FF6B4A] px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold tracking-[0.12em] text-[#23201C]">01 / TRINKET BENTO</span>
      <div class="mt-2 grid grid-cols-4 gap-2">
        <div v-for="(t, i) in trinkets" :key="`tb-${i}`" class="band-bento flex flex-col items-center bg-white px-1 pt-1.5 pb-1">
          <ThemeSticker :name="TRINKET_ICON[t.kind]" :anim="i % 2 ? 'rock' : 'float'" :delay="i * 0.4" class="h-9 w-9" />
          <span class="mt-0.5 w-full truncate text-center text-[10px] font-bold text-[#23201C]">#0{{ i + 1 }} {{ t.label }}</span>
        </div>
      </div>
    </div>

    <div v-else-if="theme === 'squishy'" class="flex h-[60px] items-end justify-between px-1">
      <ThemeSticker name="star" anim="pop" class="h-[50px] w-[50px] -rotate-6" />
      <ThemeSticker name="heartcam" anim="pop" :delay="0.5" class="h-[46px] w-[46px] rotate-6" />
      <ThemeSticker name="cloud" anim="pop" :delay="0.9" class="h-[40px] w-[48px]" />
      <ThemeSticker name="stub" anim="pop" :delay="0.3" class="h-[48px] w-[48px] -rotate-12" />
    </div>

    <div v-else-if="theme === 'blueprint'" class="relative h-[58px]">
      <svg viewBox="0 0 360 58" preserveAspectRatio="none" class="absolute inset-0 h-full w-full">
        <path class="band-dash" d="M8 40 C70 8 120 52 180 26 S290 10 352 30" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-dasharray="6 5" stroke-linecap="round" />
        <g fill="#14437A" stroke="#FFFFFF" stroke-width="2">
          <circle cx="8" cy="40" r="5" /><circle cx="120" cy="38" r="4" /><circle cx="236" cy="18" r="4" /><circle cx="352" cy="30" r="5" />
        </g>
        <path d="M8 52 H352 M8 49 V55 M94 50 V54 M180 49 V55 M266 50 V54 M352 49 V55" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="1.2" fill="none" />
      </svg>
      <span class="band-note absolute right-1 top-0 rounded-[4px] bg-[#FBE14A] px-1.5 py-px font-mono-num text-[10px] font-extrabold text-[#14437A]">03 / BLUEPRINT・{{ summary }}</span>
    </div>

    <div v-else-if="theme === 'sticker-journal'" class="relative flex h-[60px] items-end justify-between px-1">
      <span class="band-tape left-2 top-1 -rotate-6 bg-[#F6D27A]/70" />
      <ThemeSticker name="heartcam" anim="pop" class="h-[48px] w-[48px] -rotate-6" />
      <ThemeSticker name="bowl" anim="float" :delay="0.4" class="h-[46px] w-[46px]" />
      <ThemeSticker name="star" anim="pop" :delay="0.8" class="h-[44px] w-[44px] rotate-6" />
      <span class="band-tape right-2 top-1 rotate-6 bg-[#F4A7C3]/60" />
    </div>

    <div v-else-if="theme === 'washi'" class="relative flex h-[60px] items-end justify-between px-1">
      <span class="band-tape left-0 top-2 -rotate-3 bg-[#8FA998]/50" />
      <ThemeSticker name="flower" anim="wiggle" class="h-[44px] w-[40px]" />
      <span class="mb-3 rounded-[4px_12px_4px_12px] bg-[#8FA998] px-2.5 py-0.5 text-[11px] font-bold text-white">{{ summary }}</span>
      <ThemeSticker name="flower" anim="wiggle" :delay="0.6" class="h-[36px] w-[33px]" />
      <span class="band-tape right-0 top-2 rotate-3 bg-[#C9A86A]/50" />
    </div>

    <div v-else-if="theme === 'korean-diary'" class="flex h-[60px] items-end justify-between px-1">
      <ThemeSticker name="cloud" anim="pop" class="h-[42px] w-[50px] -rotate-3" />
      <ThemeSticker name="heartcam" anim="pop" :delay="0.5" class="h-[46px] w-[46px] rotate-3" />
      <ThemeSticker name="star" anim="pop" :delay="0.9" class="h-[44px] w-[44px] -rotate-6" />
      <ThemeSticker name="cloud" anim="pop" :delay="0.3" class="h-[38px] w-[46px] rotate-3" />
    </div>

    <div v-else class="relative flex h-[60px] items-end justify-between">
      <div class="flex items-end gap-1">
        <ThemeSticker name="flower" anim="wiggle" class="h-[40px] w-[36px]" />
        <ThemeSticker name="flower" anim="wiggle" :delay="0.6" class="h-[28px] w-[26px]" />
      </div>
      <ThemeSticker name="kidcar" anim="wiggle" :delay="0.3" class="h-[46px] w-[54px]" />
      <ThemeSticker name="sun" class="h-[56px] w-[56px]" />
      <svg viewBox="0 0 360 8" preserveAspectRatio="none" class="absolute inset-x-0 -bottom-1 h-2 w-full">
        <path d="M0 5 Q12 0 24 5 T48 5 T72 5 T96 5 T120 5 T144 5 T168 5 T192 5 T216 5 T240 5 T264 5 T288 5 T312 5 T336 5 T360 5" fill="none" stroke="#EF5350" stroke-width="2.6" stroke-linecap="round" />
      </svg>
    </div>
  </div>
</template>

<style scoped>
.band-bento {
  border: 1.5px solid #23201c;
  box-shadow: 2px 2px 0 #23201c;
  border-radius: 12px;
}
.band-tape {
  position: absolute;
  width: 64px;
  height: 18px;
  pointer-events: none;
}
.band-dash { animation: bandDash 1.6s linear infinite; }
.band-note { animation: bandPulse 2.4s ease-in-out infinite; }
@keyframes bandDash { to { stroke-dashoffset: -22; } }
@keyframes bandPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.05); } }
@media (prefers-reduced-motion: reduce) {
  .theme-band * { animation: none !important; }
}
</style>
