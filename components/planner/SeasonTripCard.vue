<script setup lang="ts">
// 季節行程圖卡兩款（匯出圖卡用，固定 390px 設計寬）；目前畫好冬季：
//   cozy    暖呼呼繪本風：奶油米白、紅綠縫線框、聖誕老公公＋紅鼻子麋鹿＋雪人
//   sticker 雪國貼紙手帳風：晴空藍方格、紙膠帶白貼紙卡、麋鹿拉雪橇
// 純 CSS＋inline SVG；不用 backdrop-blur，內層卡片實色白底（匯出不破圖）。
// 外層加 .is-exporting 時所有動畫停在靜止姿勢＝匯出構圖（雪橇居中偏右）。
// 頂部／底部插畫在 SeasonDecor（手冊也共用）。
import type { TripExportDay, TripExportStop } from '~/utils/tripExportModel'
import type { BookSeason } from '~/utils/bookSeason'
import type { SeasonCardStyle } from '~/utils/seasonStyle'
import SeasonDecor from '~/components/planner/SeasonDecor.vue'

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
</script>

<template>
  <div
    class="xmas-card relative overflow-hidden font-huninn"
    :class="isCozy ? 'xmas-cozy' : 'xmas-sticker'"
    :data-season-card="`${season}-${variant}`"
  >
    <!-- ================= 頂部裝飾 ================= -->
    <SeasonDecor :season="season" :variant="variant" part="top" />

    <!-- ================= 行程內容 ================= -->
    <div class="relative" :class="isCozy ? 'px-5 pt-[84px] pb-[150px]' : 'px-5 pt-[104px] pb-[150px]'">
      <header class="text-center">
        <p class="text-[12px] font-bold" :class="isCozy ? 'text-[#2E6F4E]' : 'text-[#4A90C2]'">
          {{ cityLabel }}・{{ scopeLabel }}<template v-if="dateRangeLabel">・{{ dateRangeLabel }}</template>
        </p>
        <h2 class="mt-1 text-[21px] font-extrabold leading-snug break-words">{{ title }}</h2>
        <p class="mt-0.5 text-[11px]" :class="isCozy ? 'text-[#7A6A5E]' : 'text-[#5B7189]'">{{ subLabel }}</p>
      </header>

      <section v-for="day in days" :key="`x-day-${day.dayNumber}`" class="mt-5">
        <h3 class="flex items-center justify-center gap-2">
          <span
            class="rounded-full px-3 py-1 text-[14px] font-extrabold text-white"
            :class="isCozy ? 'bg-[#D94E41]' : 'bg-[#4A90C2]'"
          >第 {{ day.dayNumber }} 天</span>
          <span v-if="day.dateLabel" class="text-[11px] font-bold" :class="isCozy ? 'text-[#2E6F4E]' : 'text-[#3B8C6E]'">{{ day.dateLabel }}</span>
        </h3>
        <p v-if="flightHint(day)" class="mt-1.5 text-center text-[11px] font-bold" :class="isCozy ? 'text-[#2E6F4E]' : 'text-[#3B8C6E]'">{{ flightHint(day) }}</p>
        <p v-if="day.exportStops.length === 0" class="py-4 text-center text-[12px]">這天尚未安排站點</p>
        <ol v-else class="relative mt-2" :class="isCozy ? 'xc-timeline pl-4' : ''">
          <li v-for="(stop, idx) in day.exportStops" :key="`x-${day.dayNumber}-${idx}`" class="relative">
            <span v-if="isCozy" class="absolute -left-[13px] top-4 h-2.5 w-2.5 rounded-full border-2 border-[#3B2F2F]" :class="idx % 2 ? 'bg-[#2E6F4E]' : 'bg-[#D94E41]'" />
            <div class="xmas-stop relative" :class="[isCozy ? 'xc-stop' : 'xs-stop', dense === 2 ? 'px-3 py-2' : 'px-3.5 py-2.5']">
              <span v-if="!isCozy && idx === 0" class="xs-tape" aria-hidden="true" />
              <p class="font-mono-num text-[11px] font-bold" :class="isCozy ? 'text-[#D94E41]' : 'text-[#4A90C2]'">
                {{ stop.time.arrivalTime }}–{{ stop.time.departTime }}
                <span
                  v-if="stop.badge"
                  class="ml-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                  :class="isCozy ? 'bg-[#FFF1DC] text-[#2E6F4E]' : 'bg-[#EBF6FF] text-[#3B8C6E]'"
                >{{ stop.badge }}</span>
              </p>
              <p class="mt-0.5 font-bold leading-snug break-words" :class="dense === 2 ? 'text-[13px]' : 'text-[15px]'">{{ stop.displayName }}</p>
              <p v-if="stop.note" class="mt-0.5 text-[11px] leading-snug break-words" :class="isCozy ? 'text-[#7A6A5E]' : 'text-[#5B7189]'">{{ stop.note }}</p>
            </div>
            <p v-if="stop.segmentToNext" class="py-1 pl-3 text-[10px]" :class="isCozy ? 'text-[#A08B76]' : 'text-[#7C93A8]'">↓ {{ segmentText(stop) }}</p>
          </li>
        </ol>
        <p
          v-if="day.nightHotel"
          class="mt-2 rounded-[14px] px-3 py-2 text-[12px] break-words"
          :class="isCozy ? 'bg-[#FFF1DC] text-[#3B2F2F]' : 'bg-[#EBF6FF] text-[#243B53]'"
        >
          <span class="font-bold">今晚住這裡：</span>{{ day.nightHotel.place.name }}
        </p>
      </section>

      <footer class="mt-5 flex items-center justify-between text-[10px]" :class="isCozy ? 'text-[#A08B76]' : 'text-[#7C93A8]'">
        <span class="font-bold">直直走 SmoothWay</span><span>時間為估算參考</span>
      </footer>
    </div>

    <SeasonDecor :season="season" :variant="variant" part="bottom" class="!absolute inset-x-0 bottom-0" />
  </div>
</template>

<style scoped>
/* ---------- 款式 A：暖呼呼繪本風 ---------- */
.xmas-cozy {
  color: #3B2F2F;
  background:
    radial-gradient(circle, rgba(232, 168, 56, 0.12) 1.2px, transparent 1.6px) 0 0 / 18px 18px,
    linear-gradient(180deg, #FFF9EE, #FFF1DC);
  border: 3px dashed #D94E41;
  outline: 3px dashed #2E6F4E;
  outline-offset: -9px;
  border-radius: 26px;
}
.xc-timeline::before {
  content: '';
  position: absolute;
  left: 3px;
  top: 8px;
  bottom: 8px;
  border-left: 2px dotted #E3C297;
}
.xc-stop {
  background: #FFFFFF;
  border: 1.5px solid #F0DFC8;
  box-shadow: 4px 4px 0 #EED7B8;
  border-radius: 18px;
}

/* ---------- 款式 B：雪國貼紙手帳風 ---------- */
.xmas-sticker {
  color: #243B53;
  background:
    linear-gradient(rgba(255, 255, 255, 0.75) 1px, transparent 1px) 0 0 / 22px 22px,
    linear-gradient(90deg, rgba(255, 255, 255, 0.75) 1px, transparent 1px) 0 0 / 22px 22px,
    linear-gradient(180deg, #EBF6FF, #F5FAFF);
  border: 2px solid #C6E0F4;
  border-radius: 26px;
}
.xs-stop {
  background: #FFFFFF;
  outline: 1.5px dashed #A8CDE8;
  outline-offset: -6px;
  border-radius: 14px;
  box-shadow: 0 2px 0 #D8ECFA;
}
.xs-tape {
  position: absolute;
  left: 50%;
  top: -9px;
  width: 78px;
  height: 18px;
  margin-left: -39px;
  transform: rotate(-2.5deg);
  background: repeating-linear-gradient(135deg, #E05A5A 0 7px, #FFFFFF 7px 12px, #3B8C6E 12px 19px, #FFFFFF 19px 24px);
  opacity: 0.85;
  border-radius: 2px;
}
</style>

<style>
/* 匯出靜態圖：所有動畫凍結在靜止姿勢（雪橇居中偏右、雪花在畫面內） */
.is-exporting *,
.is-exporting *::before,
.is-exporting *::after {
  animation: none !important;
  transition: none !important;
}
</style>
