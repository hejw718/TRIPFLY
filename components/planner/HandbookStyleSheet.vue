<script setup lang="ts">
// 出門手冊「換樣子」面板：常駐風格＋季節裝飾收在同一個 Bottom Sheet，
// 不在標題區常駐兩排選單（手機上佔掉一成畫面，旅伴打開先看到一堆設定）。
import BottomSheet from '~/components/ui/BottomSheet.vue'
import ThemeSticker from '~/components/planner/ThemeSticker.vue'
import SeasonDecor from '~/components/planner/SeasonDecor.vue'
import { THEME_PAPER_BG, TRIP_THEME_OPTIONS, type TripThemeId } from '~/utils/tripTheme'
import { SEASON_LABEL, type BookSeason } from '~/utils/bookSeason'
import { SEASON_STYLE_OPTIONS, type SeasonCardStyle } from '~/utils/seasonStyle'
import { seasonPalette } from '~/utils/seasonPalette'

defineProps<{
  open: boolean
  theme: TripThemeId
  savingTheme: boolean
  /** 出發月份對應的季節；沒有季節裝飾時不顯示下半 */
  season: BookSeason | null
  seasonStyle: SeasonCardStyle | null
}>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'select-theme', theme: TripThemeId): void
  (e: 'select-season-style', style: SeasonCardStyle | null): void
}>()

const THEME_THUMB_STICKER = {
  bento: 'bowl', squishy: 'star', crayon: 'sun',
  'sticker-journal': 'heartcam', washi: 'flower', 'korean-diary': 'cloud'
} as const
</script>

<template>
  <BottomSheet :open="open" label="換樣子" panel-class="sm:max-w-md" @close="emit('close')">
    <div class="px-5 pt-1" data-testid="handbook-style-sheet">
      <div class="flex items-center justify-between gap-3">
        <h2 class="text-card font-bold text-[#1E3240]">換樣子</h2>
        <button type="button" aria-label="關閉" class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#D7E1E8] bg-white text-[#3C5464]" @click="emit('close')">×</button>
      </div>

      <p class="mt-3 text-label font-semibold text-[#3C5464]">手冊風格</p>
      <div class="mt-2 grid grid-cols-4 gap-2" role="radiogroup" aria-label="手冊風格">
        <button
          v-for="opt in TRIP_THEME_OPTIONS"
          :key="opt.id"
          type="button"
          role="radio"
          :aria-checked="theme === opt.id"
          :disabled="savingTheme"
          class="flex flex-col items-center gap-1 disabled:opacity-60"
          @click="emit('select-theme', opt.id)"
        >
          <span
            class="flex h-14 w-full items-center justify-center rounded-xl border-2 transition-colors"
            :class="theme === opt.id ? 'border-[#1E3240]' : 'border-[#D7E1E8]'"
            :style="{ backgroundColor: THEME_PAPER_BG[opt.id] }"
          >
            <svg v-if="opt.id === 'blueprint'" viewBox="0 0 48 24" class="h-7 w-12" aria-hidden="true">
              <path d="M4 18 C14 18 14 6 24 6 S34 18 44 18" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-dasharray="4 3" />
              <circle cx="4" cy="18" r="3" fill="#FFE14D" />
              <circle cx="24" cy="6" r="3" fill="#FFFFFF" />
              <circle cx="44" cy="18" r="3" fill="#FFE14D" />
            </svg>
            <ThemeSticker v-else :name="THEME_THUMB_STICKER[opt.id]" class="h-9 w-9" />
          </span>
          <span class="text-desc" :class="theme === opt.id ? 'font-bold text-[#1E3240]' : 'text-[#566C7C]'">{{ opt.label }}</span>
        </button>
      </div>

      <template v-if="season">
        <p class="mt-4 text-label font-semibold text-[#B5432E]">{{ SEASON_LABEL[season] }}裝飾</p>
        <div class="mt-2 grid grid-cols-3 gap-2" role="radiogroup" :aria-label="`${SEASON_LABEL[season]}裝飾`" data-testid="season-style-picker">
          <button
            v-for="opt in SEASON_STYLE_OPTIONS"
            :key="opt.label"
            type="button"
            role="radio"
            :aria-checked="seasonStyle === opt.id"
            class="flex flex-col items-center gap-1"
            @click="emit('select-season-style', opt.id)"
          >
            <span
              class="relative block h-14 w-full overflow-hidden rounded-xl border-2 transition-colors"
              :class="seasonStyle === opt.id ? 'border-[#B5432E]' : 'border-[#D7E1E8]'"
              :style="{ backgroundColor: opt.id ? seasonPalette(season, opt.id).bg1 : '#F4F7F9' }"
            >
              <!-- 縮圖直接縮小頁尾插畫（390 寬）放進格子，不另外畫一套 -->
              <span v-if="opt.id" class="absolute bottom-0 left-1/2 block w-[390px] origin-bottom -translate-x-1/2 scale-[0.3]">
                <SeasonDecor :season="season" :variant="opt.id" part="bottom" />
              </span>
              <span v-else class="flex h-full items-center justify-center text-desc text-[#566C7C]">無裝飾</span>
            </span>
            <span class="text-desc" :class="seasonStyle === opt.id ? 'font-bold text-[#B5432E]' : 'text-[#566C7C]'">{{ opt.label }}</span>
          </button>
        </div>
        <p class="mt-1.5 text-mini text-[#566C7C]">只改這台手機的手冊；傳給旅伴的圖片在「傳給旅伴」另外選</p>
      </template>
    </div>
  </BottomSheet>
</template>
