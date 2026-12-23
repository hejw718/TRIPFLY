<script setup lang="ts">
import { fetchDayRouteGeometry, type DayRouteGeometry } from '~/utils/mapRouteGeometry'
import { formatDurationShortZh } from '~/utils/routeMath'
import type { TripExportDay, TripExportModel, TripExportStop } from '~/utils/tripExportModel'
import type { TripThemeId } from '~/utils/tripTheme'
import { loadHuninnFont } from '~/utils/loadHuninnFont'
import SeasonTripCard from '~/components/planner/SeasonTripCard.vue'
import type { SeasonCard } from '~/utils/seasonStyle'

export type ImageCardTheme = TripThemeId

const props = withDefaults(
  defineProps<{
    model: TripExportModel
    theme?: ImageCardTheme
    /** 只畫這一天（一天一張）；不給就畫全程 */
    dayNumber?: number | null
    /** 聖誕款式（聖誕期間的行程才給）：有給就用聖誕圖卡，蓋過一般風格 */
    seasonCard?: SeasonCard | null
  }>(),
  {
    theme: 'timetable',
    dayNumber: null,
    seasonCard: null
  }
)

// 要畫的天：一天一張只取那一天；航班提示等仍以完整行程 (model.daysCount) 判斷首末日
const isSingleDay = computed(() => props.dayNumber != null)
const visibleDays = computed(() =>
  isSingleDay.value
    ? props.model.days.filter((d) => d.dayNumber === props.dayNumber)
    : props.model.days
)
const visibleStopsCount = computed(() =>
  isSingleDay.value
    ? visibleDays.value.reduce((sum, d) => sum + d.exportStops.length, 0)
    : props.model.totalStops
)
// 頁首範圍：全程「5 天」／單日「第 2 天（共 5 天）」
const scopeLabel = computed(() =>
  isSingleDay.value
    ? `第 ${props.dayNumber} 天（共 ${props.model.daysCount} 天）`
    : `${props.model.daysCount} 天`
)

const isPicturebook = computed(() => props.theme === 'picturebook')
const isTimetable = computed(() => props.theme === 'timetable')
const isMapRoute = computed(() => props.theme === 'maproute')

// 全程一張長圖：天數／站數多時自動縮字級與列高，圖可以長但字要可讀
const denseLevel = computed(() => {
  const stops = visibleStopsCount.value
  const days = visibleDays.value.length
  if (stops > 55 || days > 8) return 2
  if (stops > 32 || days > 5) return 1
  return 0
})

const dateRangeLabel = computed(() => {
  const first = visibleDays.value[0]?.dateLabel
  const last = visibleDays.value[visibleDays.value.length - 1]?.dateLabel
  if (first && last && first !== last) return `${first} – ${last}`
  return first || ''
})

function flightHintForDay(day: TripExportDay): string {
  const f = props.model.flight
  if (!f) return ''
  const isFirst = day.dayNumber === 1
  const isLast = day.dayNumber === props.model.daysCount
  if (isFirst && isLast && f.arrivalTime && f.departureTime) {
    return `當日往返・${f.arrivalTime} 落地 ／ ${f.departureTime} 起飛`
  }
  if (isFirst && f.arrivalTime) {
    const route = f.outboundDepartTime
      ? `${f.outboundDepartTime} 出發 → ${f.arrivalTime} 落地（當地時間）`
      : `${f.arrivalTime} 落地`
    return `去程班機 ${[f.outboundFlightNo, route].filter(Boolean).join('・')}`
  }
  if (isLast && f.departureTime) {
    const route = f.returnArrivalTime
      ? `${f.departureTime} 起飛 → ${f.returnArrivalTime} 抵達（當地時間）`
      : `${f.departureTime} 起飛`
    return `回程班機 ${[f.returnFlightNo, route].filter(Boolean).join('・')}`
  }
  return ''
}

function segmentText(stop: TripExportStop): string {
  const seg = stop.segmentToNext
  if (!seg) return ''
  const parts = [
    `${seg.modeShort} ${seg.isVerified ? '' : '約 '}${formatDurationShortZh(seg.minutes)}`
  ]
  if (seg.fareText) parts.push(seg.fareText)
  if (stop.segmentPass) parts.push(`套票：${stop.segmentPass.name.split('（')[0]}`)
  return parts.join('・')
}

// 地圖路線：每天一小段編號標點＋實際道路線形（OSRM geometry，無底圖）；
// 缺座標的站跳過標點、清單保留，編號與清單對應。
// 線形抓不到／逾時退回虛線直線並標「路線示意」；大眾運輸以開車線形近似也標示意。
const mapHeight = computed(() => (denseLevel.value === 2 ? 104 : denseLevel.value === 1 ? 124 : 148))

const routeGeometryByDay = ref<Record<number, DayRouteGeometry>>({})
const routesLoading = ref(false)
let routeFetchSeq = 0
let routeFetchPromise: Promise<void> = Promise.resolve()

const routeSignature = computed(() =>
  visibleDays.value
    .map(
      (day) =>
        `${day.dayNumber}:` +
        day.exportStops
          .map((s) => `${s.place.lat},${s.place.lng},${s.segmentToNext?.displayMode || ''}`)
          .join(';')
    )
    .join('|')
)

function loadRouteGeometry() {
  if (!import.meta.client || !isMapRoute.value) return
  const seq = ++routeFetchSeq
  routesLoading.value = true
  routeFetchPromise = (async () => {
    const entries = await Promise.all(
      visibleDays.value.map(
        async (day) => [day.dayNumber, await fetchDayRouteGeometry(day, props.model)] as const
      )
    )
    if (seq !== routeFetchSeq) return
    routeGeometryByDay.value = Object.fromEntries(entries)
    routesLoading.value = false
  })()
}

watch([isMapRoute, routeSignature], loadRouteGeometry, { immediate: true })
watch([isPicturebook, () => props.seasonCard], ([v, x]) => { if (v || x) loadHuninnFont() }, { immediate: true })

/** 產 PNG 前等線形載入（上限 9 秒，逾時就用當下畫面：直線＋示意標籤） */
async function waitForRoutes(): Promise<void> {
  if (!isMapRoute.value) return
  await Promise.race([
    routeFetchPromise,
    new Promise((resolve) => setTimeout(resolve, 9000))
  ])
  await nextTick()
}

defineExpose({ waitForRoutes })

function mapLayoutForDay(day: TripExportDay) {
  const valid = day.exportStops
    .map((stop, idx) => ({ idx, lat: stop.place.lat, lng: stop.place.lng }))
    .filter((p) => p.lat && p.lng && Math.abs(p.lat) > 0.01 && Math.abs(p.lng) > 0.01)
  if (!valid.length) return null
  const geometry = routeGeometryByDay.value[day.dayNumber]
  const lineCoords = geometry
    ? [...geometry.roadLines.flat(), ...geometry.fallbackLines.flat()]
    : []
  // 投影範圍含道路線形，線才不會被裁掉；標點位置維持座標投影
  const allLat = [...valid.map((p) => p.lat), ...lineCoords.map(([lat]) => lat)]
  const allLng = [...valid.map((p) => p.lng), ...lineCoords.map(([, lng]) => lng)]
  const W = 350
  const H = mapHeight.value
  const PAD = 24
  const meanLat = allLat.reduce((s, v) => s + v, 0) / allLat.length
  const kx = Math.cos((meanLat * Math.PI) / 180)
  const minX = Math.min(...allLng) * kx
  const maxX = Math.max(...allLng) * kx
  const minY = Math.min(...allLat)
  const maxY = Math.max(...allLat)
  const spanX = Math.max(maxX - minX, 0.002)
  const spanY = Math.max(maxY - minY, 0.002)
  const scale = Math.min((W - PAD * 2) / spanX, (H - PAD * 2) / spanY)
  const offX = (W - spanX * scale) / 2
  const offY = (H - spanY * scale) / 2
  const project = (lat: number, lng: number) => ({
    x: offX + (lng * kx - minX) * scale,
    y: H - (offY + (lat - minY) * scale)
  })
  const toPoints = (coords: [number, number][]) =>
    coords
      .map(([lat, lng]) => {
        const p = project(lat, lng)
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
      })
      .join(' ')
  return {
    pins: valid.map((p) => ({ idx: p.idx, ...project(p.lat, p.lng) })),
    roadPolylines: (geometry?.roadLines || []).map(toPoints),
    fallbackPolylines: geometry
      ? geometry.fallbackLines.map(toPoints)
      : valid.length > 1
        ? [toPoints(valid.map((p) => [p.lat, p.lng] as [number, number]))]
        : [],
    schematic: !geometry || geometry.schematic
  }
}
</script>

<template>
  <!-- 全程一張長圖：固定 390px 設計寬（2x 轉 PNG = 780px），純 CSS + inline SVG -->
  <div v-if="seasonCard" class="w-[390px] box-border select-none" data-testid="season-trip-card">
    <SeasonTripCard
      :season="seasonCard.season"
      :variant="seasonCard.style"
      :city-label="model.cityLabel"
      :title="model.title"
      :scope-label="scopeLabel"
      :date-range-label="dateRangeLabel"
      :sub-label="`${model.transportModeLabel}為主・共 ${visibleStopsCount} 站`"
      :days="visibleDays"
      :dense="denseLevel"
      :flight-hint="flightHintForDay"
      :segment-text="segmentText"
    />
  </div>
  <div
    v-else
    class="w-[390px] box-border select-none"
    :class="
      isTimetable || isMapRoute
        ? 'bg-white text-[#1E3240] p-5'
        : isPicturebook
          ? 'bg-[#FFFCF6] text-[#3E3A39] p-5 font-huninn'
          : 'bg-[#F7ECD2] text-[#33261B] p-5'
    "
  >
    <!-- 清爽時間表風：白底大字，傳 LINE 給旅伴看 -->
    <div v-if="isTimetable">
      <header class="pb-3 border-b-2 border-[#1E3240]">
        <p class="text-[12px] font-bold text-[#4A6B5D]">
          {{ model.cityLabel }}・{{ scopeLabel }}<template v-if="dateRangeLabel">・{{ dateRangeLabel }}</template>
        </p>
        <h2 class="mt-0.5 text-[20px] font-extrabold leading-snug break-words">{{ model.title }}</h2>
        <p class="text-[11px] text-[#5D7485]">{{ model.transportModeLabel }}為主・共 {{ visibleStopsCount }} 站</p>
      </header>

      <section v-for="day in visibleDays" :key="`tt-day-${day.dayNumber}`" class="mt-4">
        <h3 class="flex items-baseline gap-2 rounded-lg bg-[#EDF5F0] px-2.5 py-1.5">
          <span class="text-[14px] font-extrabold text-[#2F5241]">第 {{ day.dayNumber }} 天</span>
          <span v-if="day.dateLabel" class="text-[11px] font-semibold text-[#5D7485]">{{ day.dateLabel }}</span>
          <span class="ml-auto text-[10px] text-[#7A8B99]">{{ day.exportStops.length }} 站</span>
        </h3>
        <p v-if="flightHintForDay(day)" class="mt-1.5 px-1 text-[11px] font-semibold text-[#2F5241]">{{ flightHintForDay(day) }}</p>
        <p v-if="day.exportStops.length === 0" class="py-4 text-center text-xs text-[#5D7485]">這天尚未安排站點</p>
        <ol v-else>
          <li v-for="(stop, idx) in day.exportStops" :key="`tt-${day.dayNumber}-${idx}`">
            <div
              class="grid grid-cols-[84px_1fr] gap-2 border-b border-[#E5ECEF]"
              :class="denseLevel === 2 ? 'py-1.5' : denseLevel === 1 ? 'py-2' : 'py-2.5'"
            >
              <div class="font-mono-num font-bold text-[#2F5241]" :class="denseLevel === 2 ? 'text-[11px]' : 'text-[12px]'">
                {{ stop.time.arrivalTime }}<span class="text-[#94A8B6] font-medium">–{{ stop.time.departTime }}</span>
              </div>
              <div class="min-w-0">
                <p class="font-bold leading-snug break-words" :class="denseLevel === 2 ? 'text-[13px]' : denseLevel === 1 ? 'text-[14px]' : 'text-[15px]'">
                  {{ stop.displayName }}
                  <span v-if="stop.badge" class="ml-1 align-middle rounded-full bg-[#E3ECE6] px-1.5 py-0.5 text-[10px] font-bold text-[#2F4B3F]">{{ stop.badge }}</span>
                </p>
                <p v-if="stop.note" class="mt-0.5 text-[11px] leading-snug text-[#5D7485] break-words">{{ stop.note }}</p>
              </div>
            </div>
            <p v-if="stop.segmentToNext" class="grid grid-cols-[84px_1fr] gap-2 py-1 text-[10px] text-[#7A8B99]">
              <span />
              <span>↓ {{ segmentText(stop) }}</span>
            </p>
          </li>
        </ol>
        <p v-if="day.nightHotel" class="mt-2.5 rounded-lg bg-[#EDF5F0] px-3 py-2 text-[12px] text-[#2F5241] break-words">
          <span class="font-bold">今晚住這裡：</span>{{ day.nightHotel.place.name }}
        </p>
      </section>

      <footer class="mt-5 pt-2.5 flex items-center justify-between border-t border-[#E5ECEF] text-[10px] text-[#94A8B6]">
        <span class="font-semibold">直直走 SmoothWay</span><span>時間為估算參考</span>
      </footer>
    </div>

    <!-- 地圖路線風：每天一小段編號標點＋連線，下方清單對應 -->
    <div v-else-if="isMapRoute">
      <header class="pb-2.5 border-b-2 border-[#1E3240]">
        <p class="text-[12px] font-bold text-[#4A6B5D]">
          {{ model.cityLabel }}・{{ scopeLabel }}<template v-if="dateRangeLabel">・{{ dateRangeLabel }}</template>
        </p>
        <h2 class="mt-0.5 text-[19px] font-extrabold leading-snug break-words">{{ model.title }}</h2>
        <p class="text-[11px] text-[#5D7485]">{{ model.transportModeLabel }}為主・共 {{ visibleStopsCount }} 站</p>
      </header>

      <section v-for="day in visibleDays" :key="`mr-day-${day.dayNumber}`" class="mt-4">
        <h3 class="flex items-baseline gap-2">
          <span class="text-[14px] font-extrabold text-[#2F5241]">第 {{ day.dayNumber }} 天</span>
          <span v-if="day.dateLabel" class="text-[11px] font-semibold text-[#5D7485]">{{ day.dateLabel }}</span>
        </h3>
        <p v-if="flightHintForDay(day)" class="mt-1 rounded-md bg-[#EDF5F0] px-2.5 py-1.5 text-[11px] font-semibold text-[#2F5241]">{{ flightHintForDay(day) }}</p>
        <div class="mt-2 rounded-2xl border border-[#D7E1E8] bg-[#F2F7F4] overflow-hidden">
          <svg
            v-if="mapLayoutForDay(day)"
            :viewBox="`0 0 350 ${mapHeight}`"
            class="block w-full"
            role="img"
            :aria-label="`第 ${day.dayNumber} 天路線圖`"
          >
            <polyline
              v-for="(points, i) in mapLayoutForDay(day)!.fallbackPolylines"
              :key="`fallback-${day.dayNumber}-${i}`"
              :points="points"
              fill="none"
              stroke="#4A6B5D"
              stroke-width="2.5"
              stroke-dasharray="6 5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <polyline
              v-for="(points, i) in mapLayoutForDay(day)!.roadPolylines"
              :key="`road-${day.dayNumber}-${i}`"
              :points="points"
              fill="none"
              stroke="#4A6B5D"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <g v-for="p in mapLayoutForDay(day)!.pins" :key="`pin-${day.dayNumber}-${p.idx}`">
              <circle :cx="p.x" :cy="p.y" r="11" fill="#4A6B5D" stroke="#fff" stroke-width="2.5" />
              <text :x="p.x" :y="p.y + 4" text-anchor="middle" font-size="11" font-weight="bold" fill="#fff">{{ p.idx + 1 }}</text>
            </g>
            <text
              v-if="mapLayoutForDay(day)!.schematic"
              x="342"
              :y="mapHeight - 6"
              text-anchor="end"
              font-size="9"
              fill="#7A8B99"
            >
              {{ routesLoading && !routeGeometryByDay[day.dayNumber] ? '路線載入中…' : '路線示意' }}
            </text>
          </svg>
          <p v-else class="py-6 text-center text-xs text-[#5D7485]">這天的站點沒有座標，先看下方清單</p>
        </div>
        <p v-if="day.exportStops.length === 0" class="py-4 text-center text-xs text-[#5D7485]">這天尚未安排站點</p>
        <ol v-else class="mt-1.5">
          <li v-for="(stop, idx) in day.exportStops" :key="`mr-${day.dayNumber}-${idx}`">
            <div class="flex items-baseline gap-2 border-b border-[#E5ECEF]" :class="denseLevel === 2 ? 'py-1.5' : 'py-2'">
              <span class="inline-flex h-[20px] w-[20px] shrink-0 translate-y-[3px] items-center justify-center rounded-full bg-[#4A6B5D] text-[11px] font-bold text-white">{{ idx + 1 }}</span>
              <span class="font-mono-num shrink-0 text-[11px] font-bold text-[#2F5241]">{{ stop.time.arrivalTime }}</span>
              <span class="min-w-0 font-bold leading-snug break-words" :class="denseLevel === 2 ? 'text-[13px]' : 'text-[14px]'">
                {{ stop.displayName }}
                <span v-if="stop.badge" class="ml-1 align-middle rounded-full bg-[#E3ECE6] px-1.5 py-0.5 text-[10px] font-bold text-[#2F4B3F]">{{ stop.badge }}</span>
              </span>
            </div>
            <p v-if="stop.segmentToNext" class="pl-[28px] py-1 text-[10px] text-[#7A8B99]">↓ {{ segmentText(stop) }}</p>
          </li>
        </ol>
        <p v-if="day.nightHotel" class="mt-2.5 rounded-lg bg-[#EDF5F0] px-3 py-2 text-[12px] text-[#2F5241] break-words">
          <span class="font-bold">今晚住這裡：</span>{{ day.nightHotel.place.name }}
        </p>
      </section>

      <footer class="mt-5 pt-2.5 flex items-center justify-between border-t border-[#E5ECEF] text-[10px] text-[#94A8B6]">
        <span class="font-semibold">直直走 SmoothWay</span><span>時間為估算參考</span>
      </footer>
    </div>

    <!-- 日系繪本／旅手帳風：全程分段手繪卡 -->
    <div
      v-else
      class="relative overflow-hidden"
      :class="
        isPicturebook
          ? 'rounded-[22px] border-[3px] border-[#3E3A39] bg-[#FFFCF6] p-4 shadow-[3px_3px_0_#3E3A39]'
          : 'rounded-md border-2 border-dashed border-[#B8A58B] bg-[#FFF9EC] p-4 shadow-[inset_0_0_0_6px_#F3E5C8]'
      "
    >
      <!-- 旅手帳：和紙膠帶＋橫線紙紋，與繪本的粗框扁平色塊區隔 -->
      <template v-if="!isPicturebook">
        <div aria-hidden="true" class="pointer-events-none absolute -top-1 left-8 h-5 w-24 -rotate-3 bg-[#E8B4A0]/70" />
        <div aria-hidden="true" class="pointer-events-none absolute -top-1 right-8 h-5 w-20 rotate-2 bg-[#A8C3A0]/70" />
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 opacity-60"
          style="background-image: repeating-linear-gradient(to bottom, transparent 0, transparent 27px, rgba(184,165,139,0.18) 27px, rgba(184,165,139,0.18) 28px)"
        />
      </template>
      <header
        class="pb-3.5"
        :class="isPicturebook ? 'border-b-2 border-dashed border-[#E3D5C3]' : 'border-b border-dashed border-[#B8A58B]'"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0 space-y-1">
            <span
              class="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold"
              :class="isPicturebook ? 'bg-[#F2A497] text-[#3E3A39] border-2 border-[#3E3A39]' : 'bg-[#5C4636] text-[#FAF5EB]'"
            >
              {{ model.cityLabel }}・{{ isSingleDay ? scopeLabel : `${model.daysCount} 天全程` }}
            </span>
            <h2 class="text-[18px] font-extrabold leading-snug break-words">{{ model.title }}</h2>
            <p class="text-[11px]" :class="isPicturebook ? 'text-[#7A6352]' : 'text-[#6B5138]'">
              <template v-if="dateRangeLabel">{{ dateRangeLabel }}・</template>{{ model.transportModeLabel }}為主・共 {{ visibleStopsCount }} 站
            </p>
          </div>
          <svg v-if="isPicturebook" class="w-11 h-11 shrink-0" viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <circle cx="31" cy="15" r="7" fill="#F6D27A" stroke="#3E3A39" stroke-width="2" />
            <path d="M31 4V6.5M31 23.5V26M42 15H39.5M22.5 15H20M38.8 7.2L37 9M25 21L23.2 22.8M38.8 22.8L37 21" stroke="#3E3A39" stroke-width="1.8" stroke-linecap="round" />
            <path
              d="M12 34H31C34.3 34 37 31.3 37 28C37 25 34.8 22.6 31.9 22.1C30.8 18.6 27.5 16 23.6 16C18.9 16 15.1 19.7 15 24.4C11.7 24.9 9 27.7 9 31C9 32.7 10.3 34 12 34Z"
              fill="#FFFCF6"
              stroke="#3E3A39"
              stroke-width="2"
              stroke-linejoin="round"
            />
          </svg>
          <div
            v-else
            class="w-11 h-11 shrink-0 rounded-full border border-dashed border-[#7A5C3E] flex flex-col items-center justify-center text-[#6B5138] leading-none"
          >
            <span class="text-[9px] font-semibold">{{ isSingleDay ? 'DAY' : 'DAYS' }}</span>
            <span class="text-sm font-bold font-mono-num">{{ String(isSingleDay ? dayNumber : model.daysCount).padStart(2, '0') }}</span>
          </div>
        </div>
      </header>

      <section v-for="day in visibleDays" :key="`pb-day-${day.dayNumber}`" class="mt-4">
        <h3 class="flex items-center gap-2 flex-wrap">
          <span
            class="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold"
            :class="isPicturebook ? 'bg-[#F2A497] text-[#3E3A39] border-2 border-[#3E3A39]' : 'bg-[#5C4636] text-[#FAF5EB]'"
          >
            第 {{ day.dayNumber }} 天
          </span>
          <span v-if="day.dateLabel" class="text-[11px] font-semibold" :class="isPicturebook ? 'text-[#7A6352]' : 'text-[#6B5138]'">
            {{ day.dateLabel }}
          </span>
        </h3>
        <p
          v-if="flightHintForDay(day)"
          class="mt-2 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
          :class="
            isPicturebook
              ? 'bg-[#EDF5F0] text-[#2F5241] border border-[#7BA08C]'
              : 'bg-[#F3EBD9] text-[#5C4636] border border-[#DFD1B8]'
          "
        >
          {{ flightHintForDay(day) }}
        </p>
        <p v-if="day.exportStops.length === 0" class="py-4 text-center text-xs text-[#8C7A6B]">這天尚未安排站點</p>
        <ol v-else class="mt-2 space-y-1.5">
          <li v-for="(stop, idx) in day.exportStops" :key="`pb-${day.dayNumber}-${idx}`" class="space-y-1">
            <div
              class="rounded-xl px-3"
              :class="[
                denseLevel === 2 ? 'py-1.5' : denseLevel === 1 ? 'py-2' : 'py-2.5',
                isPicturebook ? 'bg-white border-[3px] border-[#3E3A39]' : 'bg-[#FFFCF4] border border-[#DCC9A8]'
              ]"
            >
              <div class="flex items-center justify-between gap-2 mb-0.5">
                <span class="font-mono-num text-[11px] font-bold" :class="isPicturebook ? 'text-[#2F5241]' : 'text-[#5C4636]'">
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
                          ? 'bg-[#F2A497] text-[#3E3A39]'
                          : 'bg-[#B5654D] text-[#FAF5EB]'
                    "
                  >
                    {{ stop.badge }}
                  </span>
                  <span class="text-[10px] text-[#6B5138]">
                    {{
                      stop.isAirport && day.dayNumber === 1 && idx === 0
                        ? `入境約 ${formatDurationShortZh(stop.stayMinutes)}`
                        : stop.isAirport && day.dayNumber === model.daysCount && idx === day.exportStops.length - 1
                          ? '在機場等飛機'
                          : formatDurationShortZh(stop.stayMinutes)
                    }}
                  </span>
                </div>
              </div>
              <p class="font-bold leading-snug break-words" :class="denseLevel === 2 ? 'text-[13px]' : 'text-[14px]'">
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
            <div
              v-if="stop.segmentToNext"
              class="pl-4 py-0.5 flex items-center gap-1.5 text-[11px]"
              :class="isPicturebook ? 'text-[#5C6F56]' : 'text-[#5F4630]'"
            >
              <span class="font-bold">↓</span>
              <span class="font-medium break-words">{{ segmentText(stop) }}</span>
            </div>
          </li>
        </ol>
        <div
          v-if="day.nightHotel"
          class="mt-2.5 rounded-xl px-3 py-2 text-[11px] break-words"
          :class="
            isPicturebook
              ? 'bg-[#EDF5F0] border border-[#7BA08C] text-[#2F5241]'
              : 'bg-[#F3EBD9] border border-[#DFD1B8] text-[#5C4636]'
          "
        >
          <span class="font-bold">今晚住這裡：</span>{{ day.nightHotel.place.name }}
        </div>
      </section>

      <footer
        class="mt-5 pt-2.5 flex items-center justify-between text-[10px]"
        :class="
          isPicturebook
            ? 'border-t border-dashed border-[#E3D5C3] text-[#8C7A6B]'
            : 'border-t border-[#DCC9A8] text-[#6F5A44]'
        "
      >
        <span class="font-semibold">直直走 SmoothWay</span>
        <span>時間為估算參考</span>
      </footer>
    </div>
  </div>
</template>
