<script setup lang="ts">
// 季節行程圖卡兩款（匯出圖卡用，固定 390px 設計寬），配色看季節（utils/seasonPalette）：
//   cozy    繪本風：紙張漸層＋點點、雙層縫線框、白卡＋硬陰影、虛線時間軸
//   sticker 貼紙手帳風：方格底、虛線白貼紙卡、每天第一站貼紙膠帶
// 純 CSS＋inline SVG；不用 backdrop-blur，內層卡片實色白底（匯出不破圖）。
// 外層加 .is-exporting 時所有動畫停在靜止姿勢＝匯出構圖（雪橇居中偏右）。
// 頂部／底部插畫在 SeasonDecor（手冊也共用）。
import type { TripExportDay, TripExportStop } from '~/utils/tripExportModel'
import type { BookSeason } from '~/utils/bookSeason'
import type { SeasonCardStyle } from '~/utils/seasonStyle'
import SeasonDecor from '~/components/planner/SeasonDecor.vue'
import { seasonCssVars } from '~/utils/seasonPalette'

const props = defineProps<{
  season: BookSeason
  variant: SeasonCardStyle
  cityLabel: string
  title: string
  scopeLabel: string
  dateRangeLabel: string
  subLabel: string
  days: TripExportDay[]
  dense: number
  flightHint: (day: TripExportDay) => string
  segmentText: (stop: TripExportStop) => string
}>()

const isCozy = computed(() => props.variant === 'cozy')
const paletteVars = computed(() => seasonCssVars(props.season, props.variant))
</script>

<template>
  <div
    class="xmas-card relative overflow-hidden font-huninn"
    :class="isCozy ? 'xmas-cozy' : 'xmas-sticker'"
    :data-season-card="`${season}-${variant}`"
    :style="paletteVars"
  >
    <!-- ================= 頂部裝飾 ================= -->
    <SeasonDecor :season="season" :variant="variant" part="top" />

    <!-- ================= 行程內容 ================= -->
    <div class="relative" :class="isCozy ? 'px-5 pt-[84px] pb-[150px]' : 'px-5 pt-[104px] pb-[150px]'">
      <header class="text-center">
        <p class="sc-c-accent2 text-[12px] font-bold">
          {{ cityLabel }}・{{ scopeLabel }}<template v-if="dateRangeLabel">・{{ dateRangeLabel }}</template>
        </p>
        <h2 class="mt-1 text-[21px] font-extrabold leading-snug break-words">{{ title }}</h2>
        <p class="sc-c-muted mt-0.5 text-[11px]">{{ subLabel }}</p>
      </header>

      <section v-for="day in days" :key="`x-day-${day.dayNumber}`" class="mt-5">
        <h3 class="flex items-center justify-center gap-2">
          <span
            class="sc-bg-accent rounded-full px-3 py-1 text-[14px] font-extrabold text-white"
          >第 {{ day.dayNumber }} 天</span>
          <span v-if="day.dateLabel" class="sc-c-accent2 text-[11px] font-bold">{{ day.dateLabel }}</span>
        </h3>
        <p v-if="flightHint(day)" class="sc-c-accent2 mt-1.5 text-center text-[11px] font-bold">{{ flightHint(day) }}</p>
        <p v-if="day.exportStops.length === 0" class="py-4 text-center text-[12px]">這天尚未安排站點</p>
        <ol v-else class="relative mt-2" :class="isCozy ? 'xc-timeline pl-4' : ''">
          <li v-for="(stop, idx) in day.exportStops" :key="`x-${day.dayNumber}-${idx}`" class="relative">
            <span v-if="isCozy" class="xc-dot absolute -left-[13px] top-4 h-2.5 w-2.5 rounded-full border-2" :class="idx % 2 ? 'xc-dot-b' : 'xc-dot-a'" />
            <div class="xmas-stop relative" :class="[isCozy ? 'xc-stop' : 'xs-stop', dense === 2 ? 'px-3 py-2' : 'px-3.5 py-2.5']">
              <span v-if="!isCozy && idx === 0" class="xs-tape" aria-hidden="true" />
              <p class="sc-c-accent font-mono-num text-[11px] font-bold">
                {{ stop.time.arrivalTime }}–{{ stop.time.departTime }}
                <span
                  v-if="stop.badge"
                  class="sc-badge ml-1 inline-block whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                >{{ stop.badge }}</span>
              </p>
              <p class="mt-0.5 font-bold leading-snug break-words" :class="dense === 2 ? 'text-[13px]' : 'text-[15px]'">{{ stop.displayName }}</p>
              <p v-if="stop.note" class="sc-c-muted mt-0.5 text-[11px] leading-snug break-words">{{ stop.note }}</p>
            </div>
            <p v-if="stop.segmentToNext" class="sc-c-seg py-1 pl-3 text-[10px]">↓ {{ segmentText(stop) }}</p>
          </li>
        </ol>
        <p
          v-if="day.nightHotel"
          class="sc-hotel mt-2 rounded-[14px] px-3 py-2 text-[12px] break-words"
        >
          <span class="font-bold">今晚住這裡：</span>{{ day.nightHotel.place.name }}
        </p>
      </section>

      <footer class="sc-c-seg mt-5 flex items-center justify-between text-[10px]">
        <span class="font-bold">直直走 SmoothWay</span><span>時間為估算參考</span>
      </footer>
    </div>

    <SeasonDecor :season="season" :variant="variant" part="bottom" class="!absolute inset-x-0 bottom-0" />
  </div>
</template>

<style scoped>
/* 顏色都來自外層的 --sc-* 變數（utils/seasonPalette） */
.sc-c-accent { color: var(--sc-accent); }
.sc-c-accent2 { color: var(--sc-accent2); }
.sc-c-muted { color: var(--sc-muted); }
.sc-c-seg { color: var(--sc-seg); }
.sc-bg-accent { background: var(--sc-accent); }
.sc-badge { background: var(--sc-soft); color: var(--sc-accent2); }
.sc-hotel { background: var(--sc-soft); color: var(--sc-ink); }

/* ---------- 款式 A：繪本風 ---------- */
.xmas-cozy {
  color: var(--sc-ink);
  background:
    radial-gradient(circle, var(--sc-dot) 1.2px, transparent 1.6px) 0 0 / 18px 18px,
    linear-gradient(180deg, var(--sc-bg1), var(--sc-bg2));
  border: 3px dashed var(--sc-frame1);
  outline: 3px dashed var(--sc-frame2);
  outline-offset: -9px;
  border-radius: 26px;
}
.xc-timeline::before {
  content: '';
  position: absolute;
  left: 3px;
  top: 8px;
  bottom: 8px;
  border-left: 2px dotted var(--sc-timeline);
}
.xc-dot { border-color: var(--sc-ink); }
.xc-dot-a { background: var(--sc-frame1); }
.xc-dot-b { background: var(--sc-frame2); }
.xc-stop {
  background: #FFFFFF;
  border: 1.5px solid var(--sc-card-line);
  box-shadow: 4px 4px 0 var(--sc-card-shadow);
  border-radius: 18px;
}

/* ---------- 款式 B：貼紙手帳風 ---------- */
.xmas-sticker {
  color: var(--sc-ink);
  background:
    linear-gradient(var(--sc-dot) 1px, transparent 1px) 0 0 / 22px 22px,
    linear-gradient(90deg, var(--sc-dot) 1px, transparent 1px) 0 0 / 22px 22px,
    linear-gradient(180deg, var(--sc-bg1), var(--sc-bg2));
  border: 2px solid var(--sc-frame1);
  border-radius: 26px;
}
.xs-stop {
  background: #FFFFFF;
  outline: 1.5px dashed var(--sc-card-line);
  outline-offset: -6px;
  border-radius: 14px;
  box-shadow: 0 2px 0 var(--sc-card-shadow);
}
.xs-tape {
  position: absolute;
  left: 50%;
  top: -9px;
  width: 78px;
  height: 18px;
  margin-left: -39px;
  transform: rotate(-2.5deg);
  background: repeating-linear-gradient(135deg, var(--sc-frame2) 0 7px, #FFFFFF 7px 12px, var(--sc-timeline) 12px 19px, #FFFFFF 19px 24px);
  opacity: 0.85;
  border-radius: 2px;
}
</style>
