<script setup lang="ts">
// 常駐風格行程圖卡（匯出用，固定 390px 設計寬）；順路藍圖要畫每天路線，在 TripFullImageCard 裡。
//   bento   01 小物標本 Bento 冊：奶油點點底、炭黑細框＋硬陰影、2×2 小物格（依行程挑）、每天一塊 Bento
//   squishy 02 撞色軟糖貼紙：鵝黃斜紋底、粗黑框＋立體硬陰影＋內側高光、四角厚白邊貼紙彈跳
//   crayon  04 童趣蠟筆手帳：畫紙米色、歪歪手繪框、蠟筆色、太陽／小花／小車
// 純 CSS＋inline SVG，不用 backdrop-blur；外層 .is-exporting 時動畫凍結（main.css）。
import type { TripExportDay, TripExportStop } from '~/utils/tripExportModel'
import { TRINKET_STICKER, type Trinket } from '~/utils/tripTrinkets'
import ThemeSticker from '~/components/planner/ThemeSticker.vue'
import { stopStickerUrl } from '~/utils/stopSticker'

export type StyleCardTheme = 'bento' | 'squishy' | 'crayon' | 'sticker-journal' | 'washi' | 'korean-diary'

const props = defineProps<{
  theme: StyleCardTheme
  cityLabel: string
  title: string
  scopeLabel: string
  dateRangeLabel: string
  subLabel: string
  days: TripExportDay[]
  dense: number
  trinkets: Trinket[]
  flightHint: (day: TripExportDay) => string
  segmentText: (stop: TripExportStop) => string
}>()

const TRINKET_ICON = TRINKET_STICKER
// 蠟筆：每站框線輪流換顏色
const CRAYON_COLORS = ['#EF5350', '#FFC107', '#4CAF50', '#29B6F6']

// 05–07 新三款共用版式、只換配色與裝飾：貼紙手帳／日式和紙／韓系日記
const NEW_THEME = {
  'sticker-journal': { ink: '#5C4033', sub: '#97795F', pill: '#C96F4A', pillInk: '#FFFFFF', tag: '#F6E3C8', cardBorder: '#E4CDB2', hotel: '#FBF0DC', sticker: 'heartcam' },
  washi: { ink: '#3F4A3C', sub: '#7A8471', pill: '#8FA998', pillInk: '#FFFFFF', tag: '#E9E4D2', cardBorder: '#D8CFB8', hotel: '#EFF0E4', sticker: 'flower' },
  'korean-diary': { ink: '#5A4250', sub: '#A07E8F', pill: '#F4A7C3', pillInk: '#FFFFFF', tag: '#DFF5EA', cardBorder: '#F3D3E0', hotel: '#FFF0F5', sticker: 'cloud' }
} as const
const newTheme = computed(() =>
  props.theme === 'sticker-journal' || props.theme === 'washi' || props.theme === 'korean-diary'
    ? NEW_THEME[props.theme]
    : null
)

const nameSize = computed(() => (props.dense === 2 ? 'text-[13px]' : props.dense === 1 ? 'text-[14px]' : 'text-[15px]'))
const rowPad = computed(() => (props.dense === 2 ? 'py-1.5' : props.dense === 1 ? 'py-2' : 'py-2.5'))
</script>

<template>
  <!-- ================= 01 小物標本 Bento 冊 ================= -->
  <div v-if="theme === 'bento'" class="style-card st-bento relative p-5 text-[#23201C]" data-style-card="bento">
    <header>
      <span class="inline-block rounded-full border-[1.5px] border-[#23201C] bg-[#FF6B4A] px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold tracking-[0.12em] text-[#23201C]">01 / TRINKET BENTO</span>
      <p class="mt-2 text-[12px] font-bold text-[#0F7A57]">
        {{ cityLabel }}・{{ scopeLabel }}<template v-if="dateRangeLabel">・{{ dateRangeLabel }}</template>
      </p>
      <h2 class="mt-0.5 text-[24px] font-extrabold leading-tight break-words">{{ title }}</h2>
      <p class="mt-0.5 text-[11px] text-[#6B645C]">{{ subLabel }}</p>
    </header>

    <!-- 2×2 小物標本 -->
    <div class="mt-4 grid grid-cols-2 gap-2.5" data-testid="trinket-grid">
      <div v-for="(t, i) in trinkets" :key="`tk-${i}`" class="bento-box flex items-center gap-2 bg-white px-2.5 py-2">
        <ThemeSticker :name="TRINKET_ICON[t.kind]" :anim="i % 2 ? 'rock' : 'float'" :delay="i * 0.4" class="h-11 w-11 shrink-0" />
        <div class="min-w-0">
          <p class="font-mono-num text-[10px] font-extrabold" :class="i % 2 ? 'text-[#0F7A57]' : 'text-[#C2410C]'">#0{{ i + 1 }}</p>
          <p class="text-[12px] font-bold leading-snug break-words">{{ t.label }}</p>
        </div>
      </div>
    </div>

    <section v-for="day in days" :key="`bt-day-${day.dayNumber}`" class="bento-box mt-3.5 bg-white p-3.5">
      <h3 class="flex items-center gap-2">
        <span class="rounded-full bg-[#23201C] px-2.5 py-0.5 text-[13px] font-extrabold text-white">第 {{ day.dayNumber }} 天</span>
        <span v-if="day.dateLabel" class="text-[11px] font-bold text-[#6B645C]">{{ day.dateLabel }}</span>
        <span class="ml-auto font-mono-num text-[10px] font-bold text-[#6B645C]">{{ day.exportStops.length }} 站</span>
      </h3>
      <p v-if="flightHint(day)" class="mt-2 rounded-lg bg-[#D1FAE5] px-2.5 py-1.5 text-[11px] font-bold text-[#065F46]">{{ flightHint(day) }}</p>
      <p v-if="day.exportStops.length === 0" class="py-4 text-center text-[12px] text-[#6B645C]">這天尚未安排站點</p>
      <ol v-else class="mt-1">
        <li v-for="(stop, idx) in day.exportStops" :key="`bt-${day.dayNumber}-${idx}`" class="border-b border-dashed border-[#D9D1C3] last:border-b-0">
          <div class="grid grid-cols-[78px_1fr] gap-2" :class="rowPad">
            <p class="font-mono-num text-[11px] font-bold">
              <span class="mr-1 inline-block h-2 w-2 rounded-full bg-[#FF6B4A] align-middle" />{{ stop.time.arrivalTime }}
            </p>
            <div class="min-w-0">
              <p class="font-bold leading-snug break-words" :class="nameSize">
                {{ stop.displayName }}
                <span v-if="stop.badge" class="ml-1 inline-block whitespace-nowrap align-middle rounded-full bg-[#D1FAE5] px-1.5 py-0.5 text-[10px] font-bold text-[#065F46]">{{ stop.badge }}</span>
              </p>
              <p v-if="stop.note" class="mt-0.5 text-[11px] leading-snug text-[#6B645C] break-words">{{ stop.note }}</p>
              <p v-if="stop.segmentToNext" class="mt-1 text-[10px] text-[#6B645C]">↓ {{ segmentText(stop) }}</p>
            </div>
          </div>
        </li>
      </ol>
      <p v-if="day.nightHotel" class="mt-2 rounded-lg bg-[#FAF6EE] px-3 py-2 text-[12px] break-words">
        <span class="font-bold">今晚住這裡：</span>{{ day.nightHotel.place.name }}
      </p>
    </section>

    <footer class="mt-4 flex items-center justify-between text-[10px] text-[#6B645C]">
      <span class="font-bold">直直走 SmoothWay</span><span>時間為估算參考</span>
    </footer>
  </div>

  <!-- ================= 02 撞色軟糖貼紙 ================= -->
  <div v-else-if="theme === 'squishy'" class="style-card st-squishy relative overflow-hidden px-5 pt-[78px] pb-[92px] text-[#1E1B18]" data-style-card="squishy">
    <!-- 四角厚白邊貼紙（上下留白帶，不壓文字） -->
    <ThemeSticker name="star" anim="pop" class="absolute left-4 top-3 h-[58px] w-[58px] -rotate-6" />
    <ThemeSticker name="heartcam" anim="pop" :delay="0.5" class="absolute right-5 top-4 h-[56px] w-[56px] rotate-6" />
    <ThemeSticker name="cloud" anim="pop" :delay="0.9" class="absolute left-[38%] top-2 h-[44px] w-[52px]" />
    <ThemeSticker name="stub" anim="pop" :delay="0.3" class="absolute bottom-4 left-5 h-[60px] w-[60px] -rotate-12" />
    <ThemeSticker name="cloud" anim="pop" :delay="1.2" class="absolute bottom-6 right-6 h-[46px] w-[56px]" />

    <header class="text-center">
      <span class="squishy-pill inline-block bg-[#FF85A1] px-3 py-1 text-[12px] font-extrabold">
        {{ cityLabel }}・{{ scopeLabel }}
      </span>
      <h2 class="mt-2.5 text-[23px] font-black leading-tight break-words">{{ title }}</h2>
      <p class="mt-1 text-[11px] font-semibold text-[#5A4F45]">
        <template v-if="dateRangeLabel">{{ dateRangeLabel }}・</template>{{ subLabel }}
      </p>
    </header>

    <section v-for="day in days" :key="`sq-day-${day.dayNumber}`" class="mt-5">
      <h3 class="flex items-center gap-2">
        <span class="squishy-pill bg-[#7CE2C3] px-3 py-1 text-[14px] font-black">第 {{ day.dayNumber }} 天</span>
        <span v-if="day.dateLabel" class="text-[12px] font-bold">{{ day.dateLabel }}</span>
      </h3>
      <p v-if="flightHint(day)" class="mt-2 text-[11px] font-bold text-[#5A4F45]">✈ {{ flightHint(day) }}</p>
      <p v-if="day.exportStops.length === 0" class="py-4 text-center text-[12px]">這天尚未安排站點</p>
      <ol v-else class="mt-2.5 space-y-1">
        <li v-for="(stop, idx) in day.exportStops" :key="`sq-${day.dayNumber}-${idx}`">
          <div class="squishy-card bg-white px-3.5" :class="rowPad">
            <div class="flex items-center gap-1.5">
              <span class="rounded-full border-2 border-[#1E1B18] bg-[#FFD6E0] px-2 py-px font-mono-num text-[11px] font-extrabold">{{ stop.time.arrivalTime }}–{{ stop.time.departTime }}</span>
              <span v-if="stop.badge" class="rounded-full border-2 border-[#1E1B18] bg-[#C9F5E6] px-2 py-px text-[10px] font-extrabold">{{ stop.badge }}</span>
            </div>
            <p class="mt-1 font-extrabold leading-snug break-words" :class="nameSize">{{ stop.displayName }}</p>
            <p v-if="stop.note" class="mt-0.5 text-[11px] leading-snug text-[#5A4F45] break-words">{{ stop.note }}</p>
          </div>
          <p v-if="stop.segmentToNext" class="py-1 pl-4 text-[10px] font-semibold text-[#5A4F45]">↓ {{ segmentText(stop) }}</p>
        </li>
      </ol>
      <p v-if="day.nightHotel" class="squishy-card mt-2 bg-[#FFF9E8] px-3 py-2 text-[12px] break-words">
        <span class="font-extrabold">今晚住這裡：</span>{{ day.nightHotel.place.name }}
      </p>
    </section>

    <footer class="mt-5 flex items-center justify-between text-[10px] font-semibold text-[#5A4F45]">
      <span class="font-extrabold">直直走 SmoothWay</span><span>時間為估算參考</span>
    </footer>
  </div>

  <!-- ================= 05–07 貼紙手帳／日式和紙／韓系日記 ================= -->
  <div
    v-else-if="newTheme"
    class="style-card relative overflow-hidden px-5 pt-6 pb-6"
    :class="`st-${theme}`"
    :style="{ color: newTheme.ink }"
    :data-style-card="theme"
  >
    <span class="nt-tape nt-tape-l" aria-hidden="true" />
    <span class="nt-tape nt-tape-r" aria-hidden="true" />
    <ThemeSticker :name="newTheme.sticker" anim="pop" class="absolute right-4 top-4 h-[46px] w-[46px] rotate-6" />
    <header>
      <span class="nt-pill inline-block px-3 py-1 text-[12px] font-extrabold" :style="{ backgroundColor: newTheme.pill, color: newTheme.pillInk }">
        {{ cityLabel }}・{{ scopeLabel }}
      </span>
      <h2 class="mt-2.5 pr-12 text-[23px] font-black leading-tight break-words">{{ title }}</h2>
      <p class="mt-1 text-[11px] font-semibold" :style="{ color: newTheme.sub }">
        <template v-if="dateRangeLabel">{{ dateRangeLabel }}・</template>{{ subLabel }}
      </p>
    </header>

    <section v-for="day in days" :key="`nt-day-${day.dayNumber}`" class="mt-5">
      <h3 class="flex items-center gap-2">
        <span class="nt-pill px-3 py-1 text-[14px] font-black" :style="{ backgroundColor: newTheme.pill, color: newTheme.pillInk }">第 {{ day.dayNumber }} 天</span>
        <span v-if="day.dateLabel" class="text-[12px] font-bold" :style="{ color: newTheme.sub }">{{ day.dateLabel }}</span>
      </h3>
      <p v-if="flightHint(day)" class="mt-2 text-[11px] font-bold" :style="{ color: newTheme.sub }">✈ {{ flightHint(day) }}</p>
      <p v-if="day.exportStops.length === 0" class="py-4 text-center text-[12px]">這天尚未安排站點</p>
      <ol v-else class="mt-2.5 space-y-1">
        <li v-for="(stop, idx) in day.exportStops" :key="`nt-${day.dayNumber}-${idx}`">
          <div class="nt-card relative bg-white px-3.5" :class="rowPad" :style="{ borderColor: newTheme.cardBorder }">
            <span v-if="theme === 'sticker-journal'" class="nt-card-tape" aria-hidden="true" />
            <div class="flex items-center gap-1.5">
              <span class="rounded-full px-2 py-px font-mono-num text-[11px] font-extrabold" :style="{ backgroundColor: newTheme.tag }">{{ stop.time.arrivalTime }}–{{ stop.time.departTime }}</span>
              <span v-if="stop.badge" class="rounded-full px-2 py-px text-[10px] font-extrabold" :style="{ backgroundColor: newTheme.tag }">{{ stop.badge }}</span>
            </div>
            <div class="flex items-start gap-2">
              <div class="min-w-0 flex-1">
                <p class="mt-1 font-extrabold leading-snug break-words" :class="nameSize">{{ stop.displayName }}</p>
                <p v-if="stop.note" class="mt-0.5 text-[11px] leading-snug break-words" :style="{ color: newTheme.sub }">{{ stop.note }}</p>
              </div>
              <img
                v-if="theme === 'sticker-journal' && stopStickerUrl(stop)"
                :src="stopStickerUrl(stop)!"
                alt=""
                aria-hidden="true"
                class="nt-stop-sticker"
                loading="lazy"
                @error="($event.target as HTMLImageElement).style.display = 'none'"
              />
            </div>
          </div>
          <p v-if="stop.segmentToNext" class="py-1 pl-4 text-[10px] font-semibold" :style="{ color: newTheme.sub }">↓ {{ segmentText(stop) }}</p>
        </li>
      </ol>
      <p v-if="day.nightHotel" class="nt-card mt-2 px-3 py-2 text-[12px] break-words" :style="{ backgroundColor: newTheme.hotel, borderColor: newTheme.cardBorder }">
        <span class="font-extrabold">今晚住這裡：</span>{{ day.nightHotel.place.name }}
      </p>
    </section>

    <footer class="mt-5 flex items-center justify-between text-[10px] font-semibold" :style="{ color: newTheme.sub }">
      <span class="font-extrabold">直直走 SmoothWay</span><span>時間為估算參考</span>
    </footer>
  </div>

  <!-- ================= 04 童趣蠟筆手帳 ================= -->
  <div v-else class="style-card st-crayon relative overflow-hidden p-4 text-[#3A3226] font-huninn" data-style-card="crayon">
    <div class="crayon-frame relative px-4 pt-[64px] pb-[76px]">
      <ThemeSticker name="flower" anim="wiggle" class="absolute left-3 top-3 h-[44px] w-[40px]" />
      <ThemeSticker name="flower" anim="wiggle" :delay="0.6" class="absolute left-[52px] top-6 h-[30px] w-[28px]" />
      <ThemeSticker name="sun" class="absolute right-3 top-2 h-[58px] w-[58px]" />
      <ThemeSticker name="kidcar" anim="wiggle" :delay="0.3" class="absolute bottom-3 left-[38%] h-[56px] w-[64px]" />
      <ThemeSticker name="flower" anim="wiggle" :delay="1" class="absolute bottom-4 right-5 h-[40px] w-[36px]" />

      <header class="text-center">
        <p class="text-[12px] font-bold text-[#2E7D32]">
          {{ cityLabel }}・{{ scopeLabel }}<template v-if="dateRangeLabel">・{{ dateRangeLabel }}</template>
        </p>
        <h2 class="mt-0.5 text-[22px] font-extrabold leading-snug break-words">{{ title }}</h2>
        <!-- 蠟筆塗鴉波浪底線 -->
        <svg viewBox="0 0 200 12" class="mx-auto mt-0.5 h-3 w-[180px]" aria-hidden="true">
          <path d="M2 7 Q15 1 28 7 T54 7 T80 7 T106 7 T132 7 T158 7 T184 7 T198 6" fill="none" stroke="#EF5350" stroke-width="3.2" stroke-linecap="round" />
          <path d="M3 9 Q16 4 29 9 T55 9 T81 9 T107 9 T133 9 T159 9 T185 9" fill="none" stroke="#EF5350" stroke-width="1.4" stroke-linecap="round" opacity="0.45" />
        </svg>
        <p class="mt-1 text-[11px] text-[#6B5E4E]">{{ subLabel }}</p>
      </header>

      <section v-for="day in days" :key="`cr-day-${day.dayNumber}`" class="mt-5">
        <h3 class="flex items-center gap-2">
          <span class="crayon-pill bg-[#FFC107] px-3 py-0.5 text-[14px] font-extrabold">第 {{ day.dayNumber }} 天</span>
          <span v-if="day.dateLabel" class="text-[12px] font-bold text-[#6B5E4E]">{{ day.dateLabel }}</span>
        </h3>
        <p v-if="flightHint(day)" class="mt-2 text-[11px] font-bold text-[#1E6FA0]">✈ {{ flightHint(day) }}</p>
        <p v-if="day.exportStops.length === 0" class="py-4 text-center text-[12px]">這天尚未安排站點</p>
        <ol v-else class="mt-2 space-y-1">
          <li v-for="(stop, idx) in day.exportStops" :key="`cr-${day.dayNumber}-${idx}`">
            <div class="crayon-card bg-white px-3.5" :class="rowPad" :style="{ borderColor: CRAYON_COLORS[idx % CRAYON_COLORS.length] }">
              <p class="font-mono-num text-[11px] font-bold">
                {{ stop.time.arrivalTime }}–{{ stop.time.departTime }}
                <span v-if="stop.badge" class="ml-1 inline-block whitespace-nowrap rounded-full bg-[#FFF3C4] px-1.5 py-0.5 text-[10px] font-bold">{{ stop.badge }}</span>
              </p>
              <p class="mt-0.5 font-bold leading-snug break-words" :class="nameSize">{{ stop.displayName }}</p>
              <p v-if="stop.note" class="mt-0.5 text-[11px] leading-snug text-[#6B5E4E] break-words">{{ stop.note }}</p>
            </div>
            <p v-if="stop.segmentToNext" class="py-1 pl-4 text-[10px] text-[#6B5E4E]">↓ {{ segmentText(stop) }}</p>
          </li>
        </ol>
        <p v-if="day.nightHotel" class="crayon-card mt-2 bg-[#F1F8E9] px-3 py-2 text-[12px] break-words" style="border-color: #4caf50">
          <span class="font-bold">今晚住這裡：</span>{{ day.nightHotel.place.name }}
        </p>
      </section>

      <footer class="mt-5 flex items-center justify-between text-[10px] text-[#6B5E4E]">
        <span class="font-bold">直直走 SmoothWay</span><span>時間為估算參考</span>
      </footer>
    </div>
  </div>
</template>

<style scoped>
/* 01 小物標本 */
.st-bento {
  background:
    radial-gradient(circle, rgba(35, 32, 28, 0.09) 1.1px, transparent 1.5px) 0 0 / 18px 18px,
    #faf6ee;
}
.bento-box {
  border: 1.5px solid #23201c;
  box-shadow: 3px 3px 0 #23201c;
  border-radius: 16px;
}

/* 02 撞色軟糖 */
.st-squishy {
  background:
    repeating-linear-gradient(135deg, rgba(255, 133, 161, 0.13) 0 12px, transparent 12px 24px, rgba(124, 226, 195, 0.13) 24px 36px, transparent 36px 48px),
    #fff4d6;
}
.squishy-pill {
  border: 2.5px solid #1e1b18;
  border-radius: 999px;
  box-shadow: 0 3px 0 #1e1b18, inset 0 2px 0 rgba(255, 255, 255, 0.65);
}
.squishy-card {
  border: 2.5px solid #1e1b18;
  border-radius: 20px;
  box-shadow: 3px 4px 0 #1e1b18, inset 0 3px 0 rgba(255, 255, 255, 0.9), inset 0 -3px 0 rgba(30, 27, 24, 0.06);
}

/* 04 童趣蠟筆 */
.st-crayon {
  background: #fffdf7;
}
.crayon-frame {
  border: 3px solid #3a3226;
  border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px;
}
.crayon-pill {
  border: 2.5px solid #3a3226;
  border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px;
}
.crayon-card {
  border-width: 2.5px;
  border-style: solid;
  border-radius: 15px 225px 15px 255px / 255px 15px 225px 15px;
}

/* 05 貼紙手帳：奶油點點紙、白邊貼紙感卡片、紙膠帶 */
.st-sticker-journal {
  background:
    radial-gradient(circle, rgba(138, 90, 59, 0.14) 1.2px, transparent 1.7px) 0 0 / 18px 18px,
    #fbf3e4;
}
/* 06 日式和紙：米色纖維感、鼠尾草綠＋淡金 */
.st-washi {
  background:
    repeating-linear-gradient(0deg, rgba(143, 169, 152, 0.07) 0 2px, transparent 2px 7px),
    repeating-linear-gradient(90deg, rgba(201, 168, 106, 0.06) 0 2px, transparent 2px 9px),
    #f5efe3;
}
/* 07 韓系日記：粉彩點點格紙 */
.st-korean-diary {
  background:
    radial-gradient(circle, rgba(244, 167, 195, 0.35) 1.3px, transparent 1.8px) 0 0 / 16px 16px,
    linear-gradient(rgba(168, 230, 207, 0.18) 1px, transparent 1px) 0 0 / 32px 32px,
    #fff5f8;
}
.nt-pill {
  border-radius: 999px;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.12);
}
.st-washi .nt-pill { border-radius: 4px 14px 4px 14px; }
.nt-card {
  border-width: 2px;
  border-style: solid;
  border-radius: 18px;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.06);
}
.st-sticker-journal .nt-card {
  border-width: 3px;
  border-color: #ffffff !important;
  box-shadow: 0 3px 8px rgba(138, 90, 59, 0.18);
}
.st-washi .nt-card { border-radius: 6px 20px 6px 20px; }
.st-korean-diary .nt-card { border-radius: 24px; }
.nt-tape {
  position: absolute;
  top: 10px;
  width: 72px;
  height: 20px;
  opacity: 0.75;
  pointer-events: none;
}
.nt-tape-l { left: -14px; transform: rotate(-32deg); background: repeating-linear-gradient(45deg, rgba(244, 167, 195, 0.55) 0 8px, rgba(255, 255, 255, 0.55) 8px 16px); }
.nt-tape-r { right: -14px; transform: rotate(32deg); background: repeating-linear-gradient(45deg, rgba(168, 230, 207, 0.55) 0 8px, rgba(255, 255, 255, 0.55) 8px 16px); }
.st-washi .nt-tape-l { background: rgba(143, 169, 152, 0.5); }
.st-washi .nt-tape-r { background: rgba(201, 168, 106, 0.5); }
.nt-stop-sticker {
  width: 64px;
  height: 56px;
  object-fit: contain;
  flex-shrink: 0;
  transform: rotate(3deg);
  filter: drop-shadow(0 2px 3px rgba(138, 90, 59, 0.25));
}
.nt-card-tape {
  position: absolute;
  top: -8px;
  right: 14px;
  width: 44px;
  height: 14px;
  transform: rotate(4deg);
  background: rgba(246, 210, 122, 0.65);
  pointer-events: none;
}
</style>
