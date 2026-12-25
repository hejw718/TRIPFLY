<script setup lang="ts">
import { fetchDayRouteGeometry, type DayRouteGeometry } from '~/utils/mapRouteGeometry'
import { formatDurationShortZh } from '~/utils/routeMath'
import type { TripExportDay, TripExportModel, TripExportStop } from '~/utils/tripExportModel'
import type { TripThemeId } from '~/utils/tripTheme'
import { loadHuninnFont } from '~/utils/loadHuninnFont'
import SeasonDecor from '~/components/planner/SeasonDecor.vue'
import SeasonTripCard from '~/components/planner/SeasonTripCard.vue'
import StyleTripCard from '~/components/planner/StyleTripCard.vue'
import type { SeasonCard } from '~/utils/seasonStyle'
import { seasonCssVars } from '~/utils/seasonPalette'
import { pickTripTrinkets } from '~/utils/tripTrinkets'

export type ImageCardTheme = TripThemeId

const props = withDefaults(
  defineProps<{
    model: TripExportModel
    theme?: ImageCardTheme
    /** 只畫這一天（一天一張）；不給就畫全程 */
    dayNumber?: number | null
    /** 季節款式（依出發日月份）：預設只當裝飾層加在主題卡的頭尾，跟出門手冊一致 */
    seasonCard?: SeasonCard | null
    /** 改用「季節版圖卡」：整張換成節慶設計，主題不套用（匯出面板的開關） */
    seasonFullCard?: boolean
  }>(),
  {
    theme: 'bento',
    dayNumber: null,
    seasonCard: null,
    seasonFullCard: false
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

// 順路藍圖要畫每天真實路線（線形在這裡抓），其他款交給 StyleTripCard
const isMapRoute = computed(() => props.theme === 'blueprint')
const trinkets = computed(() => pickTripTrinkets(visibleDays.value, props.model.transportModeLabel))

/** 藍圖每天的距離刻度：交通段距離、分鐘加總（估算值） */
function dayRouteStats(day: TripExportDay) {
  const segs = day.exportStops.map((s) => s.segmentToNext).filter((s): s is NonNullable<typeof s> => Boolean(s))
  const km = segs.reduce((sum, s) => sum + (Number.isFinite(s.distanceKm) ? s.distanceKm : 0), 0)
  const minutes = segs.reduce((sum, s) => sum + (Number.isFinite(s.minutes) ? s.minutes : 0), 0)
  return { km: Math.round(km * 10) / 10, minutes }
}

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
watch([() => props.theme, () => props.seasonCard], ([t, x]) => { if (t === 'crayon' || x) loadHuninnFont() }, { immediate: true })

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
  <!-- 季節版圖卡：整張換掉主題，要勾了才用。預設走下面的「主題為底＋季節裝飾」，
       跟出門手冊同一套疊加規則（手冊是整頁套主題、季節只裝飾頭尾） -->
  <div v-if="seasonCard && seasonFullCard" class="w-[390px] box-border select-none" data-testid="season-trip-card">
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
    v-else-if="isMapRoute"
    class="bp-card w-[390px] box-border select-none p-5 text-white"
    data-style-card="blueprint"
    :style="seasonCard ? seasonCssVars(seasonCard.season, seasonCard.style) : undefined"
  >
    <SeasonDecor v-if="seasonCard" :season="seasonCard.season" :variant="seasonCard.style" part="top" />
    <!-- 03 順路藍圖註解：深海藍精密網格、白色技術線、螢光黃圈註；每天一張實際路線圖＋距離刻度 -->
    <header class="pb-3 border-b border-dashed border-white/50">
      <span class="inline-block rounded-[4px] bg-[#FBE14A] px-2 py-0.5 font-mono-num text-[10px] font-extrabold tracking-[0.14em] text-[#14437A]">03 / BLUEPRINT</span>
      <p class="mt-2 text-[12px] font-bold text-[#FBE14A]">
        {{ model.cityLabel }}・{{ scopeLabel }}<template v-if="dateRangeLabel">・{{ dateRangeLabel }}</template>
      </p>
      <h2 class="mt-0.5 text-[21px] font-extrabold leading-snug break-words">{{ model.title }}</h2>
      <p class="text-[11px] text-white/80">{{ model.transportModeLabel }}為主・共 {{ visibleStopsCount }} 站</p>
    </header>

    <section v-for="day in visibleDays" :key="`bp-day-${day.dayNumber}`" class="mt-4">
      <h3 class="flex items-baseline gap-2">
        <span class="text-[14px] font-extrabold">第 {{ day.dayNumber }} 天</span>
        <span v-if="day.dateLabel" class="text-[11px] font-semibold text-white/80">{{ day.dateLabel }}</span>
        <span class="bp-note ml-auto rounded-[4px] bg-[#FBE14A] px-1.5 py-px text-[10px] font-extrabold text-[#14437A]">共 {{ day.exportStops.length }} 站</span>
      </h3>
      <p v-if="flightHintForDay(day)" class="mt-1 rounded-md border border-white/40 px-2.5 py-1.5 text-[11px] font-semibold">{{ flightHintForDay(day) }}</p>
      <div class="mt-2 rounded-xl border-[1.5px] border-dashed border-white/60 overflow-hidden">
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
            class="bp-dash"
            :points="points"
            fill="none"
            stroke="#FBE14A"
            stroke-width="2.5"
            stroke-dasharray="7 5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <polyline
            v-for="(points, i) in mapLayoutForDay(day)!.roadPolylines"
            :key="`road-${day.dayNumber}-${i}`"
            :points="points"
            fill="none"
            stroke="#FFFFFF"
            stroke-width="2.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <g v-for="p in mapLayoutForDay(day)!.pins" :key="`pin-${day.dayNumber}-${p.idx}`">
            <circle :cx="p.x" :cy="p.y" r="10.5" fill="#14437A" stroke="#FFFFFF" stroke-width="2" />
            <text :x="p.x" :y="p.y + 4" text-anchor="middle" font-size="11" font-weight="bold" fill="#FBE14A">{{ p.idx + 1 }}</text>
          </g>
          <text
            v-if="mapLayoutForDay(day)!.schematic"
            x="342"
            :y="mapHeight - 6"
            text-anchor="end"
            font-size="9"
            fill="#FFFFFF"
            opacity="0.8"
          >
            {{ routesLoading && !routeGeometryByDay[day.dayNumber] ? '路線載入中…' : '路線示意' }}
          </text>
        </svg>
        <p v-else class="py-6 text-center text-xs text-white/80">這天的站點沒有座標，先看下方清單</p>
      </div>
      <!-- 距離刻度：0km ── 全天移動距離／分鐘（估算加總） -->
      <div v-if="day.exportStops.length > 1" class="mt-1.5 flex items-center gap-1.5 font-mono-num text-[10px] font-bold">
        <span>0km</span>
        <span class="bp-ruler h-2 flex-1" aria-hidden="true" />
        <span>{{ dayRouteStats(day).km }}km</span>
        <span class="bp-note rounded-[4px] bg-[#FBE14A] px-1.5 py-px text-[#14437A]">移動約 {{ formatDurationShortZh(dayRouteStats(day).minutes) }}</span>
      </div>
      <p v-if="day.exportStops.length === 0" class="py-4 text-center text-xs text-white/80">這天尚未安排站點</p>
      <ol v-else class="mt-1.5">
        <li v-for="(stop, idx) in day.exportStops" :key="`bp-${day.dayNumber}-${idx}`">
          <div class="flex items-baseline gap-2 border-b border-white/20" :class="denseLevel === 2 ? 'py-1.5' : 'py-2'">
            <span class="inline-flex h-[20px] w-[20px] shrink-0 translate-y-[3px] items-center justify-center rounded-full bg-[#FBE14A] text-[11px] font-bold text-[#14437A]">{{ idx + 1 }}</span>
            <span class="font-mono-num shrink-0 text-[11px] font-bold text-[#FBE14A]">{{ stop.time.arrivalTime }}</span>
            <span class="min-w-0 font-bold leading-snug break-words" :class="denseLevel === 2 ? 'text-[13px]' : 'text-[14px]'">
              {{ stop.displayName }}
              <span v-if="stop.badge" class="ml-1 align-middle rounded-full border border-white/70 px-1.5 py-0.5 text-[10px] font-bold">{{ stop.badge }}</span>
            </span>
          </div>
          <p v-if="stop.segmentToNext" class="pl-[28px] py-1 text-[10px] text-white/80">↓ {{ segmentText(stop) }}</p>
        </li>
      </ol>
      <p v-if="day.nightHotel" class="mt-2.5 rounded-lg border border-white/50 px-3 py-2 text-[12px] break-words">
        <span class="font-bold text-[#FBE14A]">今晚住這裡：</span>{{ day.nightHotel.place.name }}
      </p>
    </section>

    <footer class="mt-5 pt-2.5 flex items-center justify-between border-t border-dashed border-white/50 text-[10px] text-white/80">
      <span class="font-semibold">直直走 SmoothWay</span><span>時間、距離為估算參考</span>
    </footer>
    <SeasonDecor v-if="seasonCard" :season="seasonCard.season" :variant="seasonCard.style" part="bottom" />
  </div>
  <div
    v-else
    class="w-[390px] box-border select-none"
    :style="seasonCard ? seasonCssVars(seasonCard.season, seasonCard.style) : undefined"
  >
    <SeasonDecor v-if="seasonCard" :season="seasonCard.season" :variant="seasonCard.style" part="top" />
    <StyleTripCard
      :theme="theme === 'blueprint' ? 'bento' : theme"
      :city-label="model.cityLabel"
      :title="model.title"
      :scope-label="scopeLabel"
      :date-range-label="dateRangeLabel"
      :sub-label="`${model.transportModeLabel}為主・共 ${visibleStopsCount} 站`"
      :days="visibleDays"
      :dense="denseLevel"
      :trinkets="trinkets"
      :flight-hint="flightHintForDay"
      :segment-text="segmentText"
    />
    <SeasonDecor v-if="seasonCard" :season="seasonCard.season" :variant="seasonCard.style" part="bottom" />
  </div>
</template>

<style scoped>
/* 03 順路藍圖：深海藍＋淡白雙層網格（主格 40px、細格 10px） */
.bp-card {
  background:
    linear-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1px) 0 0 / 40px 40px,
    linear-gradient(90deg, rgba(255, 255, 255, 0.12) 1px, transparent 1px) 0 0 / 40px 40px,
    linear-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px) 0 0 / 10px 10px,
    linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px) 0 0 / 10px 10px,
    #14437a;
}
.bp-ruler {
  background:
    linear-gradient(90deg, #ffffff 1px, transparent 1px) 0 0 / 10% 100%,
    linear-gradient(#ffffff, #ffffff) 0 50% / 100% 1.5px no-repeat;
  border-right: 1px solid #ffffff;
}
/* 虛線緩慢流動；匯出時停在實際虛線（.is-exporting 凍結） */
.bp-dash { animation: dashFlow 1.6s linear infinite; }
.bp-note { animation: bpPulse 2.4s ease-in-out infinite; display: inline-block; }
@keyframes dashFlow { to { stroke-dashoffset: -24; } }
@keyframes bpPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.06); } }
@media (prefers-reduced-motion: reduce) {
  .bp-dash, .bp-note { animation: none !important; }
}
</style>
