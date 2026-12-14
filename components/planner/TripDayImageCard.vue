<script setup lang="ts">
import { formatDurationShortZh } from '~/utils/routeMath'
import type { TripExportDay, TripExportModel } from '~/utils/tripExportModel'

export type ImageCardTheme = 'timetable' | 'maproute' | 'picturebook' | 'journal'

const props = withDefaults(
  defineProps<{
    model: TripExportModel
    day: TripExportDay
    theme?: ImageCardTheme
  }>(),
  {
    theme: 'timetable'
  }
)

const isPicturebook = computed(() => props.theme === 'picturebook')
const isTimetable = computed(() => props.theme === 'timetable')
const isMapRoute = computed(() => props.theme === 'maproute')

// 站多時自動縮字距與列高，資訊密度高但不溢出卡片
const denseLevel = computed(() => {
  const n = props.day.exportStops.length
  return n > 10 ? 2 : n > 7 ? 1 : 0
})

// 地圖路線：用站點座標投影繪簡化路線（不抓外部圖磚）；缺座標的站跳過標點、清單保留
const mapPoints = computed(() => {
  const valid = props.day.exportStops
    .map((stop, idx) => ({ idx, lat: stop.place.lat, lng: stop.place.lng }))
    .filter((p) => p.lat && p.lng && Math.abs(p.lat) > 0.01 && Math.abs(p.lng) > 0.01)
  if (!valid.length) return []
  const W = 350
  const H = 210
  const PAD = 26
  const meanLat = valid.reduce((s, p) => s + p.lat, 0) / valid.length
  const kx = Math.cos((meanLat * Math.PI) / 180)
  const xs = valid.map((p) => p.lng * kx)
  const ys = valid.map((p) => p.lat)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const spanX = Math.max(maxX - minX, 0.002)
  const spanY = Math.max(maxY - minY, 0.002)
  const scale = Math.min((W - PAD * 2) / spanX, (H - PAD * 2) / spanY)
  const offX = (W - spanX * scale) / 2
  const offY = (H - spanY * scale) / 2
  return valid.map((p, i) => ({
    idx: p.idx,
    x: offX + (xs[i] - minX) * scale,
    y: H - (offY + (ys[i] - minY) * scale)
  }))
})
const mapPolyline = computed(() => mapPoints.value.map((p) => `${p.x},${p.y}`).join(' '))
const isFirstDay = computed(() => props.day.dayNumber === 1)
const isLastDay = computed(() => props.day.dayNumber === props.model.daysCount)

const flightHint = computed(() => {
  const f = props.model.flight
  if (!f) return ''
  if (isFirstDay.value && isLastDay.value && f.arrivalTime && f.departureTime) {
    return `當日往返・${f.arrivalTime} 落地 ／ ${f.departureTime} 起飛`
  }
  if (isFirstDay.value && f.arrivalTime) {
    const route = f.outboundDepartTime
      ? `${f.outboundDepartTime} 出發 → ${f.arrivalTime} 落地（當地時間）`
      : `${f.arrivalTime} 落地`
    return `去程班機 ${[f.outboundFlightNo, route].filter(Boolean).join('・')}`
  }
  if (isLastDay.value && f.departureTime) {
    const route = f.returnArrivalTime
      ? `${f.departureTime} 起飛 → ${f.returnArrivalTime} 抵達（當地時間）`
      : `${f.departureTime} 起飛`
    return `回程班機 ${[f.returnFlightNo, route].filter(Boolean).join('・')}`
  }
  return ''
})
</script>

<template>
  <!-- 固定 390px 設計寬度（2x 轉 PNG = 780px 清晰度），純 CSS + inline SVG 避免外部圖片跨域問題 -->
  <div
    class="w-[390px] box-border select-none"
    :class="
      isTimetable || isMapRoute
        ? 'bg-white text-[#1E3240] p-5'
        : isPicturebook
          ? 'bg-[#FCF8F0] text-[#3A2E25] p-5'
          : 'bg-[#FAF5EB] text-[#3F3126] p-5'
    "
  >
    <!-- 清爽時間表風：白底大字，傳 LINE 給旅伴看 -->
    <div v-if="isTimetable">
      <header class="pb-3 mb-1 border-b-2 border-[#1E3240]">
        <p class="text-[12px] font-bold text-[#4A6B5D]">
          第 {{ day.dayNumber }} 天 / 共 {{ model.daysCount }} 天<template v-if="day.dateLabel">・{{ day.dateLabel }}</template>
        </p>
        <h2 class="mt-0.5 text-[19px] font-extrabold leading-snug break-words">{{ model.title }}</h2>
        <p class="text-[11px] text-[#5D7485]">{{ model.cityLabel }}・{{ model.transportModeLabel }}為主・共 {{ day.exportStops.length }} 站</p>
        <p v-if="flightHint" class="mt-2 rounded-md bg-[#EDF5F0] px-2.5 py-1.5 text-[11px] font-semibold text-[#2F5241]">{{ flightHint }}</p>
      </header>
      <div v-if="day.exportStops.length === 0" class="py-8 text-center text-xs text-[#5D7485]">這天尚未安排站點</div>
      <ol v-else>
        <li v-for="(stop, idx) in day.exportStops" :key="`tt-${day.dayNumber}-${idx}`">
          <div
            class="grid grid-cols-[88px_1fr] gap-2 border-b border-[#E5ECEF]"
            :class="denseLevel === 2 ? 'py-1.5' : denseLevel === 1 ? 'py-2' : 'py-2.5'"
          >
            <div class="font-mono-num font-bold text-[#2F5241]" :class="denseLevel === 2 ? 'text-[11px]' : 'text-[12px]'">
              {{ stop.time.arrivalTime }}<span class="text-[#94A8B6] font-medium">–{{ stop.time.departTime }}</span>
            </div>
            <div class="min-w-0">
              <p class="font-bold leading-snug break-words" :class="denseLevel === 2 ? 'text-[13px]' : 'text-[15px]'">
                {{ stop.displayName }}
                <span v-if="stop.badge" class="ml-1 align-middle rounded-full bg-[#E3ECE6] px-1.5 py-0.5 text-[10px] font-bold text-[#2F4B3F]">{{ stop.badge }}</span>
              </p>
              <p v-if="stop.note" class="mt-0.5 text-[11px] leading-snug text-[#5D7485] break-words">{{ stop.note }}</p>
            </div>
          </div>
          <p v-if="stop.segmentToNext" class="grid grid-cols-[88px_1fr] gap-2 py-1 text-[10px] text-[#7A8B99]">
            <span />
            <span>↓ {{ stop.segmentToNext.modeShort }} {{ stop.segmentToNext.isVerified ? '' : '約 ' }}{{ formatDurationShortZh(stop.segmentToNext.minutes) }}<template v-if="stop.segmentToNext.fareText">・{{ stop.segmentToNext.fareText }}</template></span>
          </p>
        </li>
      </ol>
      <p v-if="day.nightHotel" class="mt-3 rounded-lg bg-[#EDF5F0] px-3 py-2 text-[12px] text-[#2F5241] break-words">
        <span class="font-bold">今晚住這裡：</span>{{ day.nightHotel.place.name }}
      </p>
      <footer class="mt-4 pt-2.5 flex items-center justify-between border-t border-[#E5ECEF] text-[10px] text-[#94A8B6]">
        <span class="font-semibold">直直走 SmoothWay</span><span>時間為估算參考</span>
      </footer>
    </div>

    <!-- 地圖路線風：編號標點＋連線看順路，下半清單對應 -->
    <div v-else-if="isMapRoute">
      <header class="pb-2.5">
        <p class="text-[12px] font-bold text-[#4A6B5D]">
          第 {{ day.dayNumber }} 天 / 共 {{ model.daysCount }} 天<template v-if="day.dateLabel">・{{ day.dateLabel }}</template>
        </p>
        <h2 class="mt-0.5 text-[18px] font-extrabold leading-snug break-words">{{ model.title }}</h2>
        <p v-if="flightHint" class="mt-2 rounded-md bg-[#EDF5F0] px-2.5 py-1.5 text-[11px] font-semibold text-[#2F5241]">{{ flightHint }}</p>
      </header>
      <div class="rounded-2xl border border-[#D7E1E8] bg-[#F2F7F4] overflow-hidden">
        <svg v-if="mapPoints.length" viewBox="0 0 350 210" class="block w-full" role="img" aria-label="當天路線示意圖">
          <polyline v-if="mapPoints.length > 1" :points="mapPolyline" fill="none" stroke="#4A6B5D" stroke-width="2.5" stroke-dasharray="6 5" stroke-linecap="round" stroke-linejoin="round" />
          <g v-for="p in mapPoints" :key="`pin-${p.idx}`">
            <circle :cx="p.x" :cy="p.y" r="11" fill="#4A6B5D" stroke="#fff" stroke-width="2.5" />
            <text :x="p.x" :y="p.y + 4" text-anchor="middle" font-size="11" font-weight="bold" fill="#fff">{{ p.idx + 1 }}</text>
          </g>
        </svg>
        <p v-else class="py-10 text-center text-xs text-[#5D7485]">這天的站點沒有座標，先看下方清單</p>
      </div>
      <p class="mt-1.5 text-[10px] text-[#94A8B6]">路線為示意，依站點位置連線</p>
      <div v-if="day.exportStops.length === 0" class="py-8 text-center text-xs text-[#5D7485]">這天尚未安排站點</div>
      <ol v-else class="mt-2">
        <li v-for="(stop, idx) in day.exportStops" :key="`mr-${day.dayNumber}-${idx}`">
          <div class="flex items-baseline gap-2 border-b border-[#E5ECEF]" :class="denseLevel === 2 ? 'py-1.5' : 'py-2'">
            <span class="inline-flex h-[20px] w-[20px] shrink-0 translate-y-[3px] items-center justify-center rounded-full bg-[#4A6B5D] text-[11px] font-bold text-white">{{ idx + 1 }}</span>
            <span class="font-mono-num shrink-0 text-[11px] font-bold text-[#2F5241]">{{ stop.time.arrivalTime }}</span>
            <span class="min-w-0 font-bold leading-snug break-words" :class="denseLevel === 2 ? 'text-[13px]' : 'text-[14px]'">
              {{ stop.displayName }}
              <span v-if="stop.badge" class="ml-1 align-middle rounded-full bg-[#E3ECE6] px-1.5 py-0.5 text-[10px] font-bold text-[#2F4B3F]">{{ stop.badge }}</span>
            </span>
          </div>
          <p v-if="stop.segmentToNext" class="pl-[28px] py-1 text-[10px] text-[#7A8B99]">
            ↓ {{ stop.segmentToNext.modeShort }} {{ stop.segmentToNext.isVerified ? '' : '約 ' }}{{ formatDurationShortZh(stop.segmentToNext.minutes) }}<template v-if="stop.segmentToNext.fareText">・{{ stop.segmentToNext.fareText }}</template>
          </p>
        </li>
      </ol>
      <p v-if="day.nightHotel" class="mt-3 rounded-lg bg-[#EDF5F0] px-3 py-2 text-[12px] text-[#2F5241] break-words">
        <span class="font-bold">今晚住這裡：</span>{{ day.nightHotel.place.name }}
      </p>
      <footer class="mt-4 pt-2.5 flex items-center justify-between border-t border-[#E5ECEF] text-[10px] text-[#94A8B6]">
        <span class="font-semibold">直直走 SmoothWay</span><span>時間為估算參考</span>
      </footer>
    </div>

    <!-- 日系繪本風：手繪粗線框卡片 -->
    <div
      v-else
      class="relative overflow-hidden"
      :class="
        isPicturebook
          ? 'rounded-[22px] border-[2.5px] border-[#3A2E25] bg-[#FFFDF8] p-4 shadow-[4px_4px_0_#3A2E25]'
          : 'rounded-xl border border-[#D8CBB5] bg-[#FFFDF9] p-4'
      "
    >
      <!-- 頂部插畫與日期標頭 -->
      <header
        class="pb-3.5 mb-3.5"
        :class="
          isPicturebook
            ? 'border-b-2 border-dashed border-[#E3D5C3]'
            : 'border-b border-dashed border-[#B8A58B]'
        "
      >
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0 space-y-1">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span
                class="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                :class="
                  isPicturebook
                    ? 'bg-[#F2A497] text-[#3A2E25] border border-[#3A2E25]'
                    : 'bg-[#5C4636] text-[#FAF5EB]'
                "
              >
                第 {{ day.dayNumber }} 天 / 共 {{ model.daysCount }} 天
              </span>
              <span
                v-if="day.dateLabel"
                class="text-[11px] font-semibold"
                :class="isPicturebook ? 'text-[#7A6352]' : 'text-[#8B6B4E]'"
              >
                {{ day.dateLabel }}
              </span>
            </div>

            <h2 class="text-[17px] font-extrabold leading-snug break-words">
              {{ model.title }}
            </h2>

            <p
              class="text-[11px] flex items-center gap-1.5 flex-wrap"
              :class="isPicturebook ? 'text-[#7A6352]' : 'text-[#7A6552]'"
            >
              <span>{{ model.cityLabel }}</span>
              <span>・</span>
              <span>{{ model.transportModeLabel }}為主</span>
              <span>・</span>
              <span>共 {{ day.exportStops.length }} 站</span>
            </p>
          </div>

          <!-- 日系繪本風 inline SVG 小插圖（太陽＋雲朵） -->
          <svg
            v-if="isPicturebook"
            class="w-11 h-11 shrink-0"
            viewBox="0 0 48 48"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="31" cy="15" r="7" fill="#F9D57E" stroke="#3A2E25" stroke-width="2" />
            <path d="M31 4V6.5M31 23.5V26M42 15H39.5M22.5 15H20M38.8 7.2L37 9M25 21L23.2 22.8M38.8 22.8L37 21" stroke="#3A2E25" stroke-width="1.8" stroke-linecap="round" />
            <path
              d="M12 34H31C34.3 34 37 31.3 37 28C37 25 34.8 22.6 31.9 22.1C30.8 18.6 27.5 16 23.6 16C18.9 16 15.1 19.7 15 24.4C11.7 24.9 9 27.7 9 31C9 32.7 10.3 34 12 34Z"
              fill="#FFFDF8"
              stroke="#3A2E25"
              stroke-width="2"
              stroke-linejoin="round"
            />
          </svg>

          <!-- 日系旅手帳 inline SVG 郵戳印章 -->
          <div
            v-else
            class="w-11 h-11 shrink-0 rounded-full border border-dashed border-[#8B6B4E] flex flex-col items-center justify-center text-[#8B6B4E] leading-none"
          >
            <span class="text-[9px] font-semibold">DAY</span>
            <span class="text-sm font-bold font-mono-num">{{ String(day.dayNumber).padStart(2, '0') }}</span>
          </div>
        </div>

        <!-- 首尾日班機提示條 -->
        <div
          v-if="flightHint"
          class="mt-2.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
          :class="
            isPicturebook
              ? 'bg-[#EDF5F0] text-[#2F5241] border border-[#7BA08C]'
              : 'bg-[#F3EBD9] text-[#5C4636] border border-[#DFD1B8]'
          "
        >
          {{ flightHint }}
        </div>
      </header>

      <!-- 逐站時間軸 -->
      <div v-if="day.exportStops.length === 0" class="py-8 text-center text-xs text-[#8C7A6B]">
        這天尚未安排站點
      </div>

      <ol v-else class="space-y-1.5">
        <li
          v-for="(stop, idx) in day.exportStops"
          :key="`img-stop-${day.dayNumber}-${idx}`"
          class="space-y-1"
        >
          <div
            class="rounded-xl px-3 py-2.5"
            :class="
              isPicturebook
                ? 'bg-[#FCF8F0] border-[1.5px] border-[#3A2E25]/85'
                : 'bg-[#FAF5EB]/70 border border-[#E5DAC7]'
            "
          >
            <div class="flex items-center justify-between gap-2 mb-1">
              <span
                class="font-mono-num text-[11px] font-bold"
                :class="isPicturebook ? 'text-[#2F5241]' : 'text-[#5C4636]'"
              >
                {{ stop.time.arrivalTime }}–{{ stop.time.departTime }}
              </span>
              <div class="flex items-center gap-1.5 shrink-0">
                <span
                  v-if="stop.badge"
                  class="rounded-full px-2 py-0.5 text-[10px] font-bold leading-none"
                  :class="
                    stop.badge === '住宿' || stop.badge === '機場'
                      ? isPicturebook
                        ? 'bg-[#7BA08C] text-white'
                        : 'bg-[#5C6F56] text-[#FAF5EB]'
                      : isPicturebook
                        ? 'bg-[#F2A497] text-[#3A2E25]'
                        : 'bg-[#B5654D] text-[#FAF5EB]'
                  "
                >
                  {{ stop.badge }}
                </span>
                <span class="text-[10px] text-[#7A6552]">
                  <!-- 機場站的停留是入境／等飛機，不是飛行時長，講清楚避免誤讀 -->
                  {{
                    stop.isAirport && isFirstDay && idx === 0
                      ? `入境約 ${formatDurationShortZh(stop.stayMinutes)}`
                      : stop.isAirport && isLastDay && idx === day.exportStops.length - 1
                        ? '在機場等飛機'
                        : formatDurationShortZh(stop.stayMinutes)
                  }}
                </span>
              </div>
            </div>

            <p class="text-[14px] font-bold leading-snug break-words">
              {{ stop.displayName }}
            </p>

            <p
              v-if="stop.note"
              class="mt-1 rounded-md px-2 py-1 text-[11px] leading-snug break-words"
              :class="
                isPicturebook
                  ? 'bg-[#FFF5E4] text-[#5A422B] border border-[#E7C99B]'
                  : 'bg-[#F3EBD9] text-[#5C4636] border-l-2 border-[#8B6B4E]'
              "
            >
              備註：{{ stop.note }}
            </p>
          </div>

          <!-- 站間交通段 -->
          <div
            v-if="stop.segmentToNext"
            class="pl-4 py-0.5 flex items-center gap-1.5 text-[11px]"
            :class="isPicturebook ? 'text-[#5C6F56]' : 'text-[#7A5C3E]'"
          >
            <span class="font-bold">↓</span>
            <span class="font-medium break-words">
              {{ stop.segmentToNext.modeShort }}
              {{ stop.segmentToNext.isVerified ? '' : '約 ' }}{{ formatDurationShortZh(stop.segmentToNext.minutes) }}
              <template v-if="stop.segmentToNext.fareText">・{{ stop.segmentToNext.fareText }}</template>
              <template v-if="stop.segmentPass">・套票：{{ stop.segmentPass.name.split('（')[0] }}</template>
            </span>
          </div>
        </li>
      </ol>

      <!-- 當晚真實住宿（未填不顯示佔位文字） -->
      <div
        v-if="day.nightHotel"
        class="mt-3 rounded-xl px-3 py-2 text-[11px] break-words"
        :class="
          isPicturebook
            ? 'bg-[#EDF5F0] border border-[#7BA08C] text-[#2F5241]'
            : 'bg-[#F3EBD9] border border-[#DFD1B8] text-[#5C4636]'
        "
      >
        <span class="font-bold">今晚住這裡：</span>{{ day.nightHotel.place.name }}
      </div>

      <!-- 頁尾品牌署名 -->
      <footer
        class="mt-4 pt-2.5 flex items-center justify-between text-[10px]"
        :class="
          isPicturebook
            ? 'border-t border-dashed border-[#E3D5C3] text-[#8C7A6B]'
            : 'border-t border-[#E5DAC7] text-[#9A8570]'
        "
      >
        <span class="font-semibold">直直走 SmoothWay</span>
        <span>時間為估算參考</span>
      </footer>
    </div>
  </div>
</template>
