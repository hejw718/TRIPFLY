<script setup lang="ts">
import AppIcon from '~/components/ui/AppIcon.vue'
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

interface StorybookSet {
  layout: 'diary' | 'trail'
  hero: string
  footer?: string
  footerStickers?: string[]
  stampEn: string
  stampZh: string
  stampBg: string
  dayBarBg: string
  dayPillBg: string
  lineColor: string
  dotBorder: string
  plane: string
  food: string
  shop: string
  small: string
  spot: string
  cabin: string
}

const STORYBOOK_SETS: Record<string, StorybookSet> = {
  // 冬日雪景（winter + cozy）：直向淡冰藍雪線日記
  'winter-cozy': {
    layout: 'diary',
    hero: '/illustrations/season/winter-snow-hero.webp',
    footer: '/illustrations/season/winter-snow-footer.webp',
    stampEn: 'WINTER',
    stampZh: '雪國日記',
    stampBg: 'rgba(220, 231, 242, 0.8)',
    dayBarBg: 'rgba(220, 231, 242, 0.65)',
    dayPillBg: '#5E806C',
    lineColor: '#C6D8E8',
    dotBorder: '#5E806C',
    plane: '/illustrations/season/stickers/snow-plane.webp',
    food: '/illustrations/season/stickers/snow-ramen.webp',
    shop: '/illustrations/season/stickers/snow-bag.webp',
    small: '/illustrations/season/stickers/snow-onsen.webp',
    spot: '/illustrations/season/stickers/snow-snowman.webp',
    cabin: '/illustrations/season/stickers/snow-cabin.webp',
  },
  // 聖誕送禮（winter + sticker）：左右交錯 S 形紅綠送禮步道
  'winter-sticker': {
    layout: 'trail',
    hero: '/illustrations/season/winter-advent-hero.webp',
    footer: '/illustrations/season/winter-advent-footer.webp',
    stampEn: 'XMAS',
    stampZh: '聖誕送禮',
    stampBg: 'rgba(245, 230, 196, 0.8)',
    dayBarBg: 'rgba(245, 230, 196, 0.65)',
    dayPillBg: '#E26D5C',
    lineColor: '#E26D5C',
    dotBorder: '#E26D5C',
    plane: '/illustrations/season/stickers/xmas-plane.webp',
    food: '/illustrations/season/stickers/xmas-gingerbread.webp',
    shop: '/illustrations/season/stickers/xmas-gift.webp',
    small: '/illustrations/season/stickers/xmas-bell.webp',
    spot: '/illustrations/season/stickers/xmas-tree.webp',
    cabin: '/illustrations/season/stickers/xmas-cabin.webp',
  },
  // 櫻花野餐（spring + cozy）：直向淡櫻粉賞櫻日記
  'spring-cozy': {
    layout: 'diary',
    hero: '/illustrations/season/spring-sakura-hero.webp',
    footer: '/illustrations/season/spring-sakura-footer.webp',
    stampEn: 'SPRING',
    stampZh: '賞櫻日記',
    stampBg: 'rgba(252, 230, 236, 0.9)',
    dayBarBg: 'rgba(252, 230, 236, 0.72)',
    dayPillBg: '#A83E58',
    lineColor: '#F0B8C7',
    dotBorder: '#A83E58',
    plane: '/illustrations/season/stickers/sakura-plane.webp',
    food: '/illustrations/season/stickers/sakura-dango.webp',
    shop: '/illustrations/season/stickers/sakura-bag.webp',
    small: '/illustrations/season/stickers/sakura-torii.webp',
    spot: '/illustrations/season/stickers/sakura-tree.webp',
    cabin: '/illustrations/season/stickers/sakura-ryokan.webp',
  },
  // 春日郊遊（spring + sticker）：左右交錯 S 形花海踏青步道
  'spring-sticker': {
    layout: 'trail',
    hero: '/illustrations/season/spring-outing-hero.webp',
    footer: '/illustrations/season/spring-outing-footer.webp',
    stampEn: 'SPRING',
    stampZh: '春日郊遊',
    stampBg: 'rgba(220, 239, 224, 0.85)',
    dayBarBg: 'rgba(220, 239, 224, 0.7)',
    dayPillBg: '#5E806C',
    lineColor: '#5E806C',
    dotBorder: '#5E806C',
    plane: '/illustrations/season/stickers/outing-plane.webp',
    food: '/illustrations/season/stickers/outing-sando.webp',
    shop: '/illustrations/season/stickers/outing-basket.webp',
    small: '/illustrations/season/stickers/outing-camera.webp',
    spot: '/illustrations/season/stickers/outing-tulip.webp',
    cabin: '/illustrations/season/stickers/outing-cottage.webp',
  },
  // 夏日海邊（summer + cozy）：直向淡海藍日記
  'summer-cozy': {
    layout: 'diary',
    hero: '/illustrations/season/summer-beach-hero.webp',
    footerStickers: [
      '/illustrations/stickers/beach.webp',
      '/illustrations/stickers/ice-cream.webp',
      '/illustrations/stickers/aquarium.webp',
      '/illustrations/stickers/umbrella.webp',
    ],
    stampEn: 'SUMMER',
    stampZh: '夏日海邊',
    stampBg: 'rgba(218, 240, 247, 0.88)',
    dayBarBg: 'rgba(218, 240, 247, 0.72)',
    dayPillBg: '#126982',
    lineColor: '#9CD2E0',
    dotBorder: '#126982',
    plane: '/illustrations/stickers/airplane.webp',
    food: '/illustrations/stickers/ice-cream.webp',
    shop: '/illustrations/stickers/shopping.webp',
    small: '/illustrations/stickers/aquarium.webp',
    spot: '/illustrations/stickers/beach.webp',
    cabin: '/illustrations/stickers/hotel.webp',
  },
  // 夏日出遊（summer + sticker）：左右交錯 S 形步道
  'summer-sticker': {
    layout: 'trail',
    hero: '/illustrations/season/summer-outing-hero.webp',
    footerStickers: [
      '/illustrations/stickers/bubble-tea.webp',
      '/illustrations/stickers/camera.webp',
      '/illustrations/stickers/theme-park.webp',
      '/illustrations/stickers/market.webp',
    ],
    stampEn: 'SUMMER',
    stampZh: '夏日出遊',
    stampBg: 'rgba(245, 230, 196, 0.85)',
    dayBarBg: 'rgba(245, 230, 196, 0.7)',
    dayPillBg: '#E26D5C',
    lineColor: '#E26D5C',
    dotBorder: '#E26D5C',
    plane: '/illustrations/stickers/airplane.webp',
    food: '/illustrations/stickers/bubble-tea.webp',
    shop: '/illustrations/stickers/market.webp',
    small: '/illustrations/stickers/camera.webp',
    spot: '/illustrations/stickers/theme-park.webp',
    cabin: '/illustrations/stickers/hotel.webp',
  },
  // 秋日賞楓（autumn + cozy）：直向暖楓橘日記
  'autumn-cozy': {
    layout: 'diary',
    hero: '/illustrations/season/autumn-maple-hero.webp',
    footerStickers: [
      '/illustrations/stickers/torii.webp',
      '/illustrations/stickers/matcha.webp',
      '/illustrations/stickers/castle.webp',
      '/illustrations/stickers/gift-shop.webp',
    ],
    stampEn: 'AUTUMN',
    stampZh: '賞楓日記',
    stampBg: 'rgba(246, 226, 206, 0.88)',
    dayBarBg: 'rgba(246, 226, 206, 0.72)',
    dayPillBg: '#A8421E',
    lineColor: '#DFB38A',
    dotBorder: '#A8421E',
    plane: '/illustrations/stickers/airplane.webp',
    food: '/illustrations/stickers/matcha.webp',
    shop: '/illustrations/stickers/gift-shop.webp',
    small: '/illustrations/stickers/torii.webp',
    spot: '/illustrations/stickers/castle.webp',
    cabin: '/illustrations/stickers/hotel.webp',
  },
  // 秋日漫遊（autumn + sticker）：左右交錯 S 形步道
  'autumn-sticker': {
    layout: 'trail',
    hero: '/illustrations/season/autumn-stroll-hero.webp',
    footerStickers: [
      '/illustrations/stickers/cable-car.webp',
      '/illustrations/stickers/ramen.webp',
      '/illustrations/stickers/onsen.webp',
      '/illustrations/stickers/hotel.webp',
    ],
    stampEn: 'AUTUMN',
    stampZh: '秋日漫遊',
    stampBg: 'rgba(245, 230, 196, 0.85)',
    dayBarBg: 'rgba(245, 230, 196, 0.7)',
    dayPillBg: '#8E4E15',
    lineColor: '#8E4E15',
    dotBorder: '#8E4E15',
    plane: '/illustrations/stickers/airplane.webp',
    food: '/illustrations/stickers/ramen.webp',
    shop: '/illustrations/stickers/shopping.webp',
    small: '/illustrations/stickers/onsen.webp',
    spot: '/illustrations/stickers/cable-car.webp',
    cabin: '/illustrations/stickers/hotel.webp',
  },
}

const storybookSet = computed(() => STORYBOOK_SETS[`${props.season}-${props.variant}`] || null)

/** 依站點分類與名稱挑選對應的透明去背季節小貼紙 */
function pickStorybookSticker(stop: TripExportStop): string {
  const set = storybookSet.value
  if (!set) return ''
  const text = `${stop.badge || ''} ${stop.displayName || ''} ${stop.note || ''}`
  if (/機場|airport|航班|搭機|返台|抵達/i.test(text) || stop.place?.category === 'transport') {
    return set.plane
  }
  if (/早餐|午餐|晚餐|下午茶|餐廳|美食|咖啡|甜點|拉麵|燒肉|壽司|參雞湯|糰子|抹茶|egg drop|cafe|coffee/i.test(text) || stop.place?.category === 'food') {
    return set.food
  }
  if (/飯店|酒店|民宿|旅宿|青旅|旅館|hotel|hostel|inn|resort/i.test(text) || stop.place?.category === 'hotel') {
    return set.cabin
  }
  if (/免稅|超市|百貨|outlet|購物|商城|藥妝|商店街|市集|市場|唐吉訶德/i.test(text)) {
    return set.shop
  }
  if (/神社|神宮|寺|大社|鳥居|溫泉|湯屋|泡湯|汗蒸幕|換錢|藥局|便利|寄物|車站|地鐵|取車|還車/i.test(text)) {
    return set.small
  }
  return set.spot
}
</script>

<template>
  <!-- ================= 季節繪本・直向旅遊日記版（冬日雪景 / 櫻花野餐） ================= -->
  <div
    v-if="storybookSet && storybookSet.layout === 'diary'"
    class="xmas-storybook relative overflow-hidden font-huninn bg-[#F9F6EF] text-[#3D2C24]"
    :data-season-card="`${season}-${variant}`"
    :style="paletteVars"
  >
    <!-- 頂部：粗圓 Q 版主視覺（無縫融進 #F9F6EF） -->
    <div class="relative w-full overflow-hidden bg-[#DCE7F2]">
      <img
        :src="storybookSet.hero"
        alt=""
        aria-hidden="true"
        class="block w-full h-auto"
      />
      <div class="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[#F9F6EF] to-transparent" />
    </div>

    <!-- 左對齊日系繪本頁眉＋季節小印章 -->
    <header class="px-5 pt-1.5 pb-3.5 flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="text-[11px] font-bold tracking-[0.12em] text-[#4A6B5D]">
          {{ cityLabel }}・{{ scopeLabel }}<template v-if="dateRangeLabel">・{{ dateRangeLabel }}</template>
        </p>
        <h2 class="mt-0.5 text-[20px] font-black leading-snug break-words text-[#3D2C24]">{{ title }}</h2>
        <p class="mt-0.5 text-[11px] text-[#736862]">{{ subLabel }}</p>
      </div>
      <div
        class="shrink-0 rounded-2xl px-2.5 py-1.5 text-center border border-[#3D2C24]/15"
        :style="{ backgroundColor: storybookSet.stampBg }"
      >
        <p class="font-mono-num text-[9px] font-black tracking-[0.14em]" :style="{ color: storybookSet.dotBorder }">{{ storybookSet.stampEn }}</p>
        <p class="text-[11px] font-bold text-[#3D2C24] mt-0.5">{{ storybookSet.stampZh }}</p>
      </div>
    </header>

    <!-- 每日直向細線日記 -->
    <div class="px-5 pb-3 space-y-4">
      <section v-for="day in days" :key="`ws-day-${day.dayNumber}`">
        <div
          class="flex items-center justify-between rounded-xl px-3 py-1.5"
          :style="{ backgroundColor: storybookSet.dayBarBg }"
        >
          <span class="font-mono-num text-[12px] font-black text-[#3D2C24]">
            DAY {{ day.dayNumber }}<template v-if="day.dateLabel"> · {{ day.dateLabel }}</template>
          </span>
          <span class="font-mono-num text-[10px] font-bold" :style="{ color: storybookSet.dotBorder }">{{ day.exportStops.length }} 站</span>
        </div>
        <p v-if="flightHint(day)" class="mt-1.5 pl-1 text-[11px] font-bold text-[#4A6B5D]"><AppIcon name="plane" :size="12" /> {{ flightHint(day) }}</p>
        <p v-if="day.exportStops.length === 0" class="py-4 text-center text-[12px] text-[#736862]">這天尚未安排站點</p>

        <ol
          v-else
          class="relative mt-2.5 pl-4 border-l-2 ml-1.5"
          :style="{ borderColor: storybookSet.lineColor }"
        >
          <li
            v-for="(stop, idx) in day.exportStops"
            :key="`ws-${day.dayNumber}-${idx}`"
            class="relative"
            :class="[
              dense === 2 ? 'py-2' : 'py-2.5',
              idx < day.exportStops.length - 1 ? 'border-b border-dashed border-[#3D2C24]/12' : ''
            ]"
          >
            <!-- 時間軸圓點節點 -->
            <span
              aria-hidden="true"
              class="absolute -left-[22px] top-4 h-2.5 w-2.5 rounded-full border-2 bg-[#FAF8F3]"
              :style="{ borderColor: storybookSet.dotBorder }"
            />

            <div class="flex items-start gap-2.5">
              <!-- 左：透明去背季節小貼紙 -->
              <img
                :src="pickStorybookSticker(stop)"
                alt=""
                aria-hidden="true"
                class="xs-sticker-img shrink-0 object-contain mt-0.5"
                :class="dense === 2 ? 'w-8 h-8' : 'w-10 h-10'"
              />

              <!-- 右：時間＋站名＋備註＋交通 -->
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-mono-num text-[11px] font-extrabold" :style="{ color: storybookSet.dotBorder }">
                    {{ stop.time.arrivalTime }}<template v-if="stop.time.departTime && stop.time.departTime !== stop.time.arrivalTime">–{{ stop.time.departTime }}</template>
                  </span>
                  <span
                    v-if="stop.badge"
                    class="rounded-full bg-[#ECE6DA] px-1.5 py-px text-[10px] font-bold text-[#3D2C24]"
                  >{{ stop.badge }}</span>
                </div>
                <p class="mt-0.5 font-black leading-snug break-words text-[#3D2C24]" :class="dense === 2 ? 'text-[13px]' : 'text-[14.5px]'">
                  {{ stop.displayName }}
                </p>
                <p v-if="stop.note" class="mt-0.5 text-[11px] leading-snug text-[#736862] break-words">{{ stop.note }}</p>
                <p v-if="stop.segmentToNext" class="mt-1 text-[10px] font-medium text-[#736862]">↓ {{ segmentText(stop) }}</p>
              </div>
            </div>
          </li>
        </ol>

        <!-- 今晚住這裡 -->
        <div v-if="day.nightHotel" class="mt-2.5 flex items-center gap-2 rounded-xl bg-[#F2ECE0] px-3 py-1.5 text-[12px] text-[#3D2C24]">
          <img :src="storybookSet.cabin" alt="" aria-hidden="true" class="xs-sticker-img w-6 h-6 object-contain shrink-0" />
          <p class="min-w-0 break-words"><span class="font-bold text-[#4A6B5D]">今晚住這裡：</span><span class="font-bold">{{ day.nightHotel.place.name }}</span></p>
        </div>
      </section>

      <footer class="pt-2 flex items-center justify-between text-[10px] font-medium text-[#736862]">
        <span class="font-bold text-[#3D2C24]">直直走 SmoothWay</span><span>時間為估算參考</span>
      </footer>
    </div>

    <!-- 底部插畫（無縫融底；無獨立底圖時改用 4 枚同畫風透明貼紙點綴） -->
    <div class="w-full overflow-hidden bg-[#F9F6EF]">
      <img
        v-if="storybookSet.footer"
        :src="storybookSet.footer"
        alt=""
        aria-hidden="true"
        class="block w-full h-auto"
      />
      <div
        v-else-if="storybookSet.footerStickers"
        class="flex items-end justify-around px-6 pt-1 pb-4"
        aria-hidden="true"
      >
        <img
          v-for="(src, i) in storybookSet.footerStickers"
          :key="`d-f-${i}`"
          :src="src"
          alt=""
          class="xs-sticker-img h-11 w-11 object-contain"
          :class="i % 2 === 0 ? '-rotate-3' : 'rotate-3'"
        />
      </div>
    </div>
  </div>

  <!-- ================= 季節繪本・左右交錯 S 形虛線步道版（聖誕送禮等） ================= -->
  <div
    v-else-if="storybookSet"
    class="xmas-storybook relative overflow-hidden font-huninn bg-[#F9F6EF] text-[#3D2C24]"
    :data-season-card="`${season}-${variant}`"
    :style="paletteVars"
  >
    <!-- 頂部：粗圓 Q 版主視覺（無縫融進 #F9F6EF） -->
    <div class="relative w-full overflow-hidden bg-[#DCE7F2]">
      <img
        :src="storybookSet.hero"
        alt=""
        aria-hidden="true"
        class="block w-full h-auto"
      />
      <div class="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[#F9F6EF] to-transparent" />
    </div>

    <!-- 繪本封面標題區 -->
    <header class="px-6 pt-1 pb-4 text-center">
      <p class="text-[11px] font-bold tracking-[0.14em] text-[#4A6B5D]">
        {{ cityLabel }}・{{ scopeLabel }}<template v-if="dateRangeLabel">・{{ dateRangeLabel }}</template>
      </p>
      <h2 class="mt-1 text-[21px] font-black leading-snug break-words text-[#3D2C24]">{{ title }}</h2>
      <p class="mt-1 text-[11px] text-[#736862]">{{ subLabel }}</p>
    </header>

    <!-- 每日路線：左右交錯透明去背貼紙＋有框數字角標＋S 形手繪虛線步道（全部無底） -->
    <div class="px-4 pb-3 space-y-4">
      <section v-for="day in days" :key="`xs-day-${day.dayNumber}`">
        <div class="pb-2 flex items-center justify-center gap-3">
          <span class="h-px flex-1 border-t border-dashed border-[#3D2C24]/20" />
          <span
            class="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-black text-[#FAF8F3]"
            :style="{ backgroundColor: storybookSet.dayPillBg }"
          >
            DAY {{ day.dayNumber }}<template v-if="day.dateLabel"> · {{ day.dateLabel }}</template>
          </span>
          <span class="h-px flex-1 border-t border-dashed border-[#3D2C24]/20" />
        </div>
        <p v-if="flightHint(day)" class="pb-2 text-center text-[11px] font-bold text-[#4A6B5D]"><AppIcon name="plane" :size="12" /> {{ flightHint(day) }}</p>
        <p v-if="day.exportStops.length === 0" class="py-4 text-center text-[12px] text-[#736862]">這天尚未安排站點</p>

        <ol v-else>
          <li v-for="(stop, idx) in day.exportStops" :key="`xs-${day.dayNumber}-${idx}`">
            <div
              class="flex items-center gap-3 px-2"
              :class="[dense === 2 ? 'py-1.5' : 'py-2', idx % 2 === 1 ? 'flex-row-reverse text-right' : 'text-left']"
            >
              <!-- 透明去背 Q 版貼紙＋有框圓數字角標 -->
              <div class="relative shrink-0 flex items-center justify-center" :class="dense === 2 ? 'w-11 h-11' : 'w-14 h-14'">
                <img
                  :src="pickStorybookSticker(stop)"
                  alt=""
                  aria-hidden="true"
                  class="xs-sticker-img object-contain"
                  :class="dense === 2 ? 'w-10 h-10' : 'w-[52px] h-[52px]'"
                />
                <span
                  class="absolute -bottom-0.5 font-mono-num text-[10px] font-black min-w-[20px] h-[20px] px-1 inline-flex items-center justify-center rounded-full bg-[#FAF8F3] border-[1.5px] border-[#3D2C24] text-[#3D2C24] shadow-[1px_1px_0_#3D2C24]"
                  :class="idx % 2 === 1 ? '-left-0.5' : '-right-0.5'"
                >{{ String(idx + 1).padStart(2, '0') }}</span>
              </div>

              <!-- 乾淨繪本排版文字（無方框） -->
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap" :class="idx % 2 === 1 ? 'justify-end' : 'justify-start'">
                  <span class="font-mono-num text-[11px] font-extrabold" :style="{ color: idx % 2 === 0 ? '#B84A27' : '#4A6B5D' }">
                    {{ stop.time.arrivalTime }}<template v-if="stop.time.departTime && stop.time.departTime !== stop.time.arrivalTime">–{{ stop.time.departTime }}</template>
                  </span>
                  <span
                    v-if="stop.badge"
                    class="rounded-full bg-[#ECE6DA] px-2 py-px text-[10px] font-bold text-[#4A6B5D]"
                  >{{ stop.badge }}</span>
                </div>
                <p class="mt-0.5 font-black leading-snug break-words text-[#3D2C24]" :class="dense === 2 ? 'text-[13px]' : 'text-[15px]'">
                  {{ stop.displayName }}
                </p>
                <p v-if="stop.note" class="mt-0.5 text-[11px] leading-snug text-[#736862] break-words">{{ stop.note }}</p>
              </div>
            </div>

            <!-- S 形手繪虛線連接弧＋交通段 -->
            <div v-if="idx < day.exportStops.length - 1" class="relative h-7 flex items-center justify-center my-0.5">
              <svg viewBox="0 0 260 28" class="w-[230px] h-7 overflow-visible" aria-hidden="true">
                <path
                  :d="idx % 2 === 1 ? 'M210 2 C190 22, 70 6, 50 26' : 'M50 2 C70 22, 190 6, 210 26'"
                  fill="none"
                  :stroke="idx % 2 === 0 ? '#E26D5C' : '#5E806C'"
                  stroke-width="2"
                  stroke-dasharray="4 5"
                  stroke-linecap="round"
                  opacity="0.55"
                />
                <circle :cx="idx % 2 === 1 ? 50 : 210" cy="26" r="2.5" :fill="idx % 2 === 0 ? '#E26D5C' : '#5E806C'" opacity="0.65" />
              </svg>
              <span v-if="stop.segmentToNext" class="absolute bg-[#F9F6EF]/95 px-2 py-0.5 rounded-full text-[10px] font-medium text-[#736862]">
                {{ segmentText(stop) }}
              </span>
            </div>
          </li>
        </ol>

        <!-- 今晚住這裡（小木屋貼紙） -->
        <div v-if="day.nightHotel" class="mt-2 flex items-center justify-center gap-2 px-3 py-1.5 text-[12px] text-[#3D2C24]">
          <img :src="storybookSet.cabin" alt="" aria-hidden="true" class="xs-sticker-img w-7 h-7 object-contain shrink-0" />
          <p class="min-w-0 break-words"><span class="font-bold text-[#4A6B5D]">今晚住這裡：</span><span class="font-bold">{{ day.nightHotel.place.name }}</span></p>
        </div>
      </section>

      <footer class="px-1 pt-2 flex items-center justify-between text-[10px] font-medium text-[#736862]">
        <span class="font-bold text-[#3D2C24]">直直走 SmoothWay</span><span>時間為估算參考</span>
      </footer>
    </div>

    <!-- 底部雪地插畫（無縫融底；無獨立底圖時改用 4 枚同畫風透明貼紙點綴） -->
    <div class="w-full overflow-hidden bg-[#F9F6EF]">
      <img
        v-if="storybookSet.footer"
        :src="storybookSet.footer"
        alt=""
        aria-hidden="true"
        class="block w-full h-auto"
      />
      <div
        v-else-if="storybookSet.footerStickers"
        class="flex items-end justify-around px-6 pt-1 pb-4"
        aria-hidden="true"
      >
        <img
          v-for="(src, i) in storybookSet.footerStickers"
          :key="`t-f-${i}`"
          :src="src"
          alt=""
          class="xs-sticker-img h-11 w-11 object-contain"
          :class="i % 2 === 0 ? '-rotate-3' : 'rotate-3'"
        />
      </div>
    </div>
  </div>

  <div
    v-else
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

/* ---------- 冬日限定・聖誕繪本送禮路線 ---------- */
.xmas-storybook {
  border: 2px solid #3D2C24;
  border-radius: 26px;
}
.xs-sticker-img {
  filter: drop-shadow(0 2px 3px rgba(61, 44, 36, 0.14));
}
</style>
