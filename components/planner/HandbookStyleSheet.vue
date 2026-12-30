<script setup lang="ts">
// 出門手冊「換樣子」面板：5 款主打風格＋季節裝飾收在同一個 Bottom Sheet
import BottomSheet from '~/components/ui/BottomSheet.vue'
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

const THEME_THUMB_IMAGE: Partial<Record<TripThemeId, string>> = {
  'editorial-line': '/illustrations/themes/editorial-line.jpg',
  'kawaii-craft': '/illustrations/themes/kawaii-craft.jpg',
  papercut: '/illustrations/themes/papercut.jpg',
  cinema: '/illustrations/themes/cinema.jpg'
}
</script>

<template>
  <BottomSheet :open="open" label="換樣子" panel-class="sm:max-w-md" @close="emit('close')">
    <div class="px-5 pt-1" data-testid="handbook-style-sheet">
      <div class="flex items-center justify-between gap-3">
        <h2 class="text-card font-bold text-[#3D2C24]">換樣子</h2>
        <button type="button" aria-label="關閉" class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DDD3C4] bg-white text-[#54473F]" @click="emit('close')">×</button>
      </div>

      <p class="mt-3 text-label font-semibold text-[#54473F]">手冊風格</p>
      <div class="mt-2 grid grid-cols-3 sm:grid-cols-5 gap-2" role="radiogroup" aria-label="手冊風格">
        <button
          v-for="opt in TRIP_THEME_OPTIONS"
          :key="opt.id"
          type="button"
          role="radio"
          :aria-checked="!seasonStyle && theme === opt.id"
          :disabled="savingTheme"
          class="flex flex-col items-center gap-1 disabled:opacity-60"
          @click="emit('select-theme', opt.id)"
        >
          <span
            class="flex h-14 w-full items-center justify-center overflow-hidden rounded-xl border-2 transition-colors"
            :class="!seasonStyle && theme === opt.id ? 'border-[#3D2C24]' : 'border-[#DDD3C4]'"
            :style="{ backgroundColor: THEME_PAPER_BG[opt.id] }"
          >
            <img
              v-if="THEME_THUMB_IMAGE[opt.id]"
              :src="THEME_THUMB_IMAGE[opt.id]"
              alt=""
              aria-hidden="true"
              class="h-full w-full"
              :class="opt.id === 'editorial-line' ? 'object-contain mix-blend-multiply p-1' : 'object-cover'"
            />
            <span
              v-else
              class="flex flex-col items-center justify-center font-mono-num text-[10px] font-black text-[#142E4C]"
              aria-hidden="true"
            >
              <span class="text-[#E85D2A]">✈</span>
              <span>TPE·KIX</span>
            </span>
          </span>
          <span class="text-desc" :class="!seasonStyle && theme === opt.id ? 'font-bold text-[#3D2C24]' : 'text-[#736862]'">{{ opt.label }}</span>
        </button>
      </div>

      <template v-if="season">
        <p class="mt-4 text-label font-semibold text-[#B5432E]">{{ SEASON_LABEL[season] }}限定</p>
        <div class="mt-2 grid grid-cols-2 gap-2" role="radiogroup" :aria-label="`${SEASON_LABEL[season]}限定`" data-testid="season-style-picker">
          <button
            v-for="opt in SEASON_STYLE_OPTIONS.filter((o) => o.id !== null)"
            :key="opt.label"
            type="button"
            role="radio"
            :aria-checked="seasonStyle === opt.id"
            class="flex flex-col items-center gap-1"
            @click="emit('select-season-style', opt.id)"
          >
            <span
              class="relative block h-14 w-full overflow-hidden rounded-xl border-2 transition-colors"
              :class="seasonStyle === opt.id ? 'border-[#B5432E]' : 'border-[#DDD3C4]'"
              :style="{ backgroundColor: opt.id ? seasonPalette(season, opt.id).bg1 : '#FAF8F3' }"
            >
              <!-- 縮圖直接縮小頁尾插畫（390 寬）放進格子，冬日與春日櫻花改用 Q 版主視覺縮圖 -->
              <img
                v-if="season === 'winter' && opt.id === 'cozy'"
                src="/illustrations/season/winter-snow-hero.webp"
                alt=""
                aria-hidden="true"
                class="h-full w-full object-cover"
              />
              <img
                v-else-if="season === 'winter' && opt.id === 'sticker'"
                src="/illustrations/season/winter-advent-hero.webp"
                alt=""
                aria-hidden="true"
                class="h-full w-full object-cover"
              />
              <img
                v-else-if="season === 'spring' && opt.id === 'cozy'"
                src="/illustrations/season/spring-sakura-hero.webp"
                alt=""
                aria-hidden="true"
                class="h-full w-full object-cover"
              />
              <img
                v-else-if="season === 'spring' && opt.id === 'sticker'"
                src="/illustrations/season/spring-outing-hero.webp"
                alt=""
                aria-hidden="true"
                class="h-full w-full object-cover"
              />
              <span v-else-if="opt.id" class="absolute bottom-0 left-1/2 block w-[390px] origin-bottom -translate-x-1/2 scale-[0.3]">
                <SeasonDecor :season="season" :variant="opt.id" part="bottom" />
              </span>
              <span v-else class="flex h-full items-center justify-center text-desc text-[#736862]">無裝飾</span>
            </span>
            <span class="text-desc" :class="seasonStyle === opt.id ? 'font-bold text-[#B5432E]' : 'text-[#736862]'">
              {{ season === 'winter' ? (opt.id === 'cozy' ? '冬日雪景' : '聖誕送禮') : season === 'spring' ? (opt.id === 'cozy' ? '櫻花野餐' : '春日郊遊') : opt.label }}
            </span>
          </button>
        </div>
      </template>
    </div>
  </BottomSheet>
</template>
