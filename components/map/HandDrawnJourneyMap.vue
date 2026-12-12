<script setup lang="ts">
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import {
  evaluateJourneyProgressForDate,
  minutesToHhmm,
  type ComputedDelayStop,
  type JourneyDateContext
} from '~/utils/scheduleDelay'

// 功能①：日系奶油手帳手繪風 SVG 互動時間地圖（不需 GPS，依當地時間或時間滑桿移動小頭像）
const props = defineProps<{
  stops: ComputedDelayStop[]
  activeMinutes: number
  isPreviewMode: boolean
  tzLabel: string
  dayNumber: number
  journeyContext?: JourneyDateContext
}>()

const emit = defineEmits<{
  (e: 'update:previewMinutes', minutes: number | null): void
  (e: 'select-stop', index: number): void
}>()

const selectedStopIdx = ref<number | null>(null)

watch(
  () => props.stops.length,
  () => {
    selectedStopIdx.value = null
  }
)

// 時間滑桿範圍：從首站前 30 分鐘到末站後 30 分鐘
const sliderMin = computed(() => {
  if (props.stops.length === 0) return 8 * 60
  return Math.max(0, props.stops[0].actualStartMin - 30)
})

const sliderMax = computed(() => {
  if (props.stops.length === 0) return 21 * 60
  const last = props.stops[props.stops.length - 1]
  return last.actualEndMin + 30
})

const clampedMinutes = computed(() =>
  Math.min(sliderMax.value, Math.max(sliderMin.value, props.activeMinutes))
)

const progress = computed(() =>
  evaluateJourneyProgressForDate(
    props.stops,
    props.activeMinutes,
    props.journeyContext || {
      phase: 'unknown',
      dayDateStr: null,
      daysUntilStart: null,
      isDayToday: false,
      isDayPast: false,
      isDayFuture: false
    },
    props.isPreviewMode
  )
)

// 依站點相對經緯度座標投影至 600x260 手繪畫布（若過於集中則混入順序橫向展開，避免重疊）
const nodePoints = computed(() => {
  const list = props.stops
  if (list.length === 0) return []
  if (list.length === 1) {
    return [{ x: 300, y: 132, stop: list[0] }]
  }

  const lats = list.map((s) => s.place.lat || 35)
  const lngs = list.map((s) => s.place.lng || 135)
  const minLat = Math.min(...lats)
  const maxLat = Math.max(...lats)
  const minLng = Math.min(...lngs)
  const maxLng = Math.max(...lngs)
  const latSpan = maxLat - minLat
  const lngSpan = maxLng - minLng

  const padX = 68
  const padY = 56
  const width = 600 - padX * 2
  const height = 260 - padY * 2

  return list.map((stop, idx) => {
    const t = idx / Math.max(1, list.length - 1)
    // 結合相對地理方位（45%）與順暢閱讀動線（55%），確保簡化手繪地圖既保留方位感又絕不重疊
    const geoX = lngSpan > 0.002 ? ((stop.place.lng - minLng) / lngSpan) : t
    const geoY = latSpan > 0.002 ? (1 - (stop.place.lat - minLat) / latSpan) : (idx % 2 === 0 ? 0.35 : 0.68)

    const blendX = t * 0.62 + geoX * 0.38
    const waveY = 0.5 + Math.sin(idx * 1.45) * 0.24
    const blendY = geoY * 0.58 + waveY * 0.42

    return {
      x: Math.round(padX + Math.min(1, Math.max(0, blendX)) * width),
      y: Math.round(padY + Math.min(1, Math.max(0, blendY)) * height),
      stop
    }
  })
})

// 標籤避讓：站點密集（例如佐世保市區）時逐站試上下左右多個位置，
// 選不與已放標籤重疊且不超出畫布者；放不下就縮短站名。
const labelPlacements = computed(() => {
  // 站點圓點先當障礙物，標籤不壓到別站的圓點
  const obstacles: Array<{ x1: number; y1: number; x2: number; y2: number }> =
    nodePoints.value.map((pt) => ({ x1: pt.x - 13, x2: pt.x + 13, y1: pt.y - 13, y2: pt.y + 13 }))
  const placed: Array<{ x1: number; y1: number; x2: number; y2: number }> = []
  const overlapArea = (
    a: { x1: number; y1: number; x2: number; y2: number },
    b: { x1: number; y1: number; x2: number; y2: number },
  ) =>
    Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) *
    Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1))
  return nodePoints.value.map((pt, idx) => {
    const full = pt.stop.place.name.replace(/（.*?）/g, '')
    const dense = nodePoints.value.some(
      (o, j) => j !== idx && Math.hypot(o.x - pt.x, o.y - pt.y) < 110,
    )
    const name = full.slice(0, dense ? 4 : 7)
    const fontSize = dense ? 9 : 10.5
    const w = Math.max(40, name.length * (fontSize + 1) + 10)
    // 標籤含站名＋時間兩行，整塊一起避讓
    const candidates = [
      { dx: 0, dy: idx % 2 === 0 ? -30 : 34 },
      { dx: 0, dy: idx % 2 === 0 ? 34 : -30 },
      { dx: -58, dy: -30 }, { dx: 58, dy: 34 },
      { dx: -58, dy: 34 }, { dx: 58, dy: -30 },
      { dx: 0, dy: -58 }, { dx: 0, dy: 62 },
      { dx: -84, dy: 2 }, { dx: 84, dy: 2 },
      { dx: -84, dy: -44 }, { dx: 84, dy: 48 },
      { dx: -84, dy: 48 }, { dx: 84, dy: -44 },
      { dx: 0, dy: -84 }, { dx: 0, dy: 88 },
    ]
    let best: { cx: number; dy: number; score: number } | null = null
    for (const c of candidates) {
      const cx = Math.min(600 - w / 2 - 4, Math.max(w / 2 + 4, pt.x + c.dx))
      const nameY = pt.y + c.dy
      const timeY = nameY + (c.dy < 0 ? -13 : 13)
      const box = {
        x1: cx - w / 2, x2: cx + w / 2,
        y1: Math.min(nameY, timeY) - 11, y2: Math.max(nameY, timeY) + 5,
      }
      if (box.y1 < 2 || box.y2 > 258) continue
      let score = 0
      for (const b of placed) score += overlapArea(box, b) * 4
      obstacles.forEach((b, j) => { if (j !== idx) score += overlapArea(box, b) })
      score += Math.abs(c.dx) * 0.02 + Math.abs(c.dy) * 0.02
      if (!best || score < best.score) best = { cx, dy: c.dy, score }
      if (score < 3) break
    }
    const chosen = best || { cx: pt.x, dy: -30, score: 0 }
    const nameY = pt.y + chosen.dy
    const timeY = nameY + (chosen.dy < 0 ? -13 : 13)
    placed.push({
      x1: chosen.cx - w / 2, x2: chosen.cx + w / 2,
      y1: Math.min(nameY, timeY) - 11, y2: Math.max(nameY, timeY) + 5,
    })
    return { name, x: chosen.cx, nameY, timeY, fontSize }
  })
})

// 產生兩站之間帶輕微手繪弧度的貝茲曲線
function makeCurvePath(a: { x: number; y: number }, b: { x: number; y: number }, idx: number): string {
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  const bend = idx % 2 === 0 ? -18 : 18
  return `M ${a.x} ${a.y} Q ${mx} ${my + bend} ${b.x} ${b.y}`
}

// 計算每一段路線狀態：passed（已走完→實線）或 upcoming（尚未走完→虛線）
const segments = computed(() => {
  const pts = nodePoints.value
  const avatarIdx = progress.value.avatarStopIndex
  return pts.slice(0, -1).map((from, idx) => {
    const to = pts[idx + 1]
    const isPassed =
      progress.value.status === 'after_trip' || avatarIdx >= idx + 0.99
    return {
      idx,
      path: makeCurvePath(from, to, idx),
      isPassed
    }
  })
})

// 計算「我」小頭像在 SVG 上的精準座標（站點上或兩站貝茲曲線上）
const avatarCoord = computed(() => {
  const pts = nodePoints.value
  if (pts.length === 0) return { x: 300, y: 130 }
  const idxFloat = progress.value.avatarStopIndex
  const baseIdx = Math.min(pts.length - 1, Math.max(0, Math.floor(idxFloat)))
  const nextIdx = Math.min(pts.length - 1, baseIdx + 1)
  const frac = idxFloat - baseIdx

  const a = pts[baseIdx]
  const b = pts[nextIdx]
  if (baseIdx === nextIdx || frac <= 0.01) {
    return { x: a.x, y: a.y }
  }
  // 沿二次貝茲曲線插值
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2 + (baseIdx % 2 === 0 ? -18 : 18)
  const u = 1 - frac
  const x = u * u * a.x + 2 * u * frac * mx + frac * frac * b.x
  const y = u * u * a.y + 2 * u * frac * my + frac * frac * b.y
  return { x: Math.round(x), y: Math.round(y) }
})

const isMoving = computed(() => selectedStopIdx.value === null && progress.value.status === 'in_transit' && progress.value.currentStop && progress.value.nextStop)
const selectedStop = computed(() => {
  if (selectedStopIdx.value !== null && props.stops[selectedStopIdx.value]) {
    return props.stops[selectedStopIdx.value]
  }
  return progress.value.currentStop || props.stops[0] || null
})

function handleClickNode(idx: number) {
  selectedStopIdx.value = idx
  emit('select-stop', idx)
}

function handleSliderInput(e: Event) {
  const val = Number((e.target as HTMLInputElement).value)
  emit('update:previewMinutes', val)
}

function resetToLiveTime() {
  emit('update:previewMinutes', null)
}

function buildGoogleNavUrl(stop: ComputedDelayStop): string {
  const q = stop.place.lat && stop.place.lng
    ? `${stop.place.lat},${stop.place.lng}`
    : encodeURIComponent(stop.place.name)
  return `https://www.google.com/maps/dir/?api=1&destination=${q}`
}
</script>

<template>
  <section class="rounded-2xl bg-[#FFFFFF] border border-[#D7E1E8] p-4 sm:p-5 space-y-4">
    <!-- 頂部標題與當地時間狀態 -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <p class="font-mono-num text-[10px] uppercase tracking-[0.18em] text-[#7B91A1]">
          HAND-DRAWN JOURNEY MAP · DAY {{ String(dayNumber).padStart(2, '0') }}
        </p>
        <h3 class="text-sm sm:text-base text-[#1E3240] mt-0.5">
          手繪風行程時間地圖（點站點看詳情）
        </h3>
      </div>

      <div class="flex items-center gap-2 text-[11px]">
        <span
          class="font-mono-num rounded-full px-2.5 py-1 border"
          :class="
            isPreviewMode
              ? 'bg-[#E6EEF3] border-[#C4D2DC] text-[#5D7485]'
              : 'bg-[#E3ECE6]/70 border-[#C5D8CC] text-[#385347]'
          "
        >
          {{ isPreviewMode ? '預覽時間' : '當地即時' }} {{ minutesToHhmm(activeMinutes) }}
        </span>
        <button
          v-if="isPreviewMode"
          type="button"
          class="btn btn-brand btn-pill btn-sm btn-h-sm"
          @click="resetToLiveTime"
        >
          回到當地時間
        </button>
      </div>
    </div>

    <!-- 手繪風 SVG 地圖畫布 -->
    <div class="rounded-xl border border-[#D7E1E8] bg-[#F4F7F9] overflow-hidden">
      <svg
        viewBox="0 0 600 260"
        class="w-full h-auto block select-none"
        role="img"
        aria-label="手繪風當日行程路線地圖"
      >
        <!-- 手帳紙紋理格線與淡雅背景地形裝飾 -->
        <defs>
          <pattern id="notebook-dots" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="0.8" fill="#B8C8D4" opacity="0.65" />
          </pattern>
        </defs>
        <rect width="600" height="260" fill="#F4F7F9" />
        <rect width="600" height="260" fill="url(#notebook-dots)" />

        <!-- 手繪感淡雅山丘／海波裝飾（不干擾主路線） -->
        <path
          d="M16 42Q42 26 68 42T120 42"
          stroke="#C5D8CC"
          stroke-width="1.2"
          fill="none"
          stroke-linecap="round"
        />
        <path
          d="M474 226Q502 214 530 226T584 226"
          stroke="#C5D8CC"
          stroke-width="1.2"
          fill="none"
          stroke-linecap="round"
        />
        <!-- 右上角極簡手繪指南針 -->
        <g transform="translate(556, 36)" stroke="#7B91A1" stroke-width="1" fill="none" opacity="0.75">
          <circle r="14" stroke-dasharray="2 2" />
          <path d="M0 -9L3 0L0 9L-3 0Z" fill="#E3ECE6" />
          <text y="-16" text-anchor="middle" fill="#7B91A1" font-size="8" stroke="none" font-family="Google Sans Flex, sans-serif">N</text>
        </g>

        <!-- 路線連接線：已走過畫深咖啡實線，未走過畫燕麥虛線 -->
        <g v-for="seg in segments" :key="`seg-${seg.idx}`">
          <path
            :d="seg.path"
            fill="none"
            :stroke="seg.isPassed ? '#1E3240' : '#8FA4B3'"
            :stroke-width="seg.isPassed ? 2.6 : 2"
            :stroke-dasharray="seg.isPassed ? undefined : '6 6'"
            stroke-linecap="round"
          />
        </g>

        <!-- 各站點手繪圓點與名稱標籤 -->
        <g
          v-for="(pt, idx) in nodePoints"
          :key="`node-${pt.stop.place.id}-${idx}`"
          class="cursor-pointer"
          @click="handleClickNode(idx)"
        >
          <circle
            :cx="pt.x"
            :cy="pt.y"
            :r="selectedStop?.index === idx ? 12 : 9.5"
            :fill="
              selectedStop?.index === idx
                ? '#1E3240'
                : progress.avatarStopIndex >= idx
                  ? '#E3ECE6'
                  : '#FFFFFF'
            "
            :stroke="pt.stop.delayAddedMin > 0 ? '#B85D3B' : '#1E3240'"
            stroke-width="1.8"
          />
          <text
            :x="pt.x"
            :y="pt.y + 3.5"
            text-anchor="middle"
            :fill="selectedStop?.index === idx ? '#F4F7F9' : '#1E3240'"
            font-size="9.5"
            font-weight="600"
            font-family="Google Sans Flex, sans-serif"
          >
            {{ idx + 1 }}
          </text>

          <!-- 站點名稱與實際時間 -->
          <text
            :x="labelPlacements[idx].x"
            :y="labelPlacements[idx].nameY"
            text-anchor="middle"
            fill="#1E3240"
            :font-size="labelPlacements[idx].fontSize"
            font-family="ZevHeiTC-N Web, Noto Sans TC, sans-serif"
            paint-order="stroke"
            stroke="#F4F7F9"
            stroke-width="3"
          >
            {{ labelPlacements[idx].name }}
          </text>
          <text
            :x="labelPlacements[idx].x"
            :y="labelPlacements[idx].timeY"
            text-anchor="middle"
            :fill="pt.stop.delayAddedMin > 0 ? '#B85D3B' : '#7B91A1'"
            font-size="9"
            font-family="Google Sans Flex, sans-serif"
            paint-order="stroke"
            stroke="#F4F7F9"
            stroke-width="3"
          >
            {{ pt.stop.actualStartMin >= 1440 ? '隔天 ' : '' }}{{ minutesToHhmm(pt.stop.actualStartMin) }}
          </text>
        </g>

        <!-- 「我」小頭像標記（依行程時間平滑移動，免 GPS） -->
        <g
          v-if="stops.length > 0"
          :transform="`translate(${avatarCoord.x}, ${avatarCoord.y - 26})`"
          class="transition-transform duration-300"
        >
          <!-- 輕柔底暈 -->
          <circle cx="0" cy="0" r="15" fill="#E3ECE6" opacity="0.85" />
          <circle cx="0" cy="0" r="12" fill="#FFFFFF" stroke="#1E3240" stroke-width="1.8" />
          <!-- 極簡旅人小頭像 -->
          <circle cx="0" cy="-2.5" r="3.4" fill="#1E3240" />
          <path d="M-5.5 6.2C-4.8 2.8 4.8 2.8 5.5 6.2" fill="#1E3240" />
          <!-- 往下指示小尖角 -->
          <path d="M-3.5 11.5L0 16.5L3.5 11.5Z" fill="#1E3240" />
        </g>
      </svg>

      <!-- 圖例說明 -->
      <div class="px-4 py-2 bg-[#E6EEF3]/60 border-t border-[#D7E1E8] flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#5D7485]">
        <div class="flex items-center gap-4">
          <span
            v-if="isPreviewMode || progress.status !== 'before_trip'"
            class="inline-flex items-center gap-1.5"
          >
            <span class="w-5 border-t-2 border-[#1E3240]" />
            <span>已經過路段</span>
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="w-5 border-t-2 border-dashed border-[#7B91A1]" />
            <span>{{ !isPreviewMode && progress.status === 'before_trip' ? '預定路線（還沒出發）' : '待前往路段' }}</span>
          </span>
        </div>
        <span class="font-mono-num text-[#7B91A1]">{{ tzLabel }}</span>
      </div>
    </div>

    <!-- 時間滑桿：出發前可自由拖動預覽小頭像位置 -->
    <div v-if="stops.length > 0" class="rounded-xl bg-[#F4F7F9] border border-[#D7E1E8] px-4 py-3 space-y-2">
      <div class="flex items-center justify-between text-[11px] text-[#5D7485]">
        <span>拖動時間軸，提前預覽小頭像所在站點</span>
        <span class="font-mono-num text-[#1E3240]">
          {{ minutesToHhmm(sliderMin) }} — {{ sliderMax >= 1440 ? '隔天 ' : '' }}{{ minutesToHhmm(sliderMax) }}
        </span>
      </div>
      <input
        type="range"
        :min="sliderMin"
        :max="sliderMax"
        :step="5"
        :value="clampedMinutes"
        class="w-full accent-[#1E3240] cursor-pointer"
        aria-label="行程時間預覽滑桿"
        @input="handleSliderInput"
      />
    </div>

    <!-- 點擊站點後，於下方呈現該站詳細行程 -->
    <div
      v-if="selectedStop"
      class="rounded-xl bg-[#F4F7F9]/80 border border-[#D7E1E8] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
    >
      <div class="space-y-1 min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-mono-num rounded-full bg-[#1E3240] text-[#F4F7F9] px-2 py-0.5 text-[10px]">
            {{ isMoving ? '移動中' : `第 ${selectedStop.index + 1} 站` }}
          </span>
          <span
            class="font-mono-num text-[11px]"
            :class="selectedStop.delayAddedMin > 0 ? 'text-[#B85D3B] font-semibold' : 'text-[#4A6B5D]'"
          >
            {{ minutesToHhmm(selectedStop.actualStartMin) }} – {{ minutesToHhmm(selectedStop.actualEndMin) }}
            <span v-if="selectedStop.delayAddedMin > 0" class="ml-1">
              (+{{ selectedStop.delayAddedMin }} 分)
            </span>
          </span>
          <span
            v-if="selectedStop.isLocked"
            class="badge badge-success badge-pill badge-sm"
          >
            🔒 固定行程
          </span>
        </div>
        <p class="text-sm text-[#1E3240]">
          {{ isMoving ? `${progress.currentStop?.place.name} → ${progress.nextStop?.place.name}` : selectedStop.place.name }}
        </p>
        <p v-if="isMoving" class="text-[11.5px] text-[#5D7485]">移動中，預計 {{ progress.nextStop ? minutesToHhmm(progress.nextStop.actualStartMin) : '' }} 抵達下一站</p>
        <p class="text-[11.5px] text-[#5D7485] leading-relaxed">
          {{ selectedStop.place.summary }}
        </p>
      </div>

      <a
        :href="buildGoogleNavUrl(selectedStop)"
        target="_blank"
        rel="noopener noreferrer"
        class="shrink-0 self-start sm:self-center rounded-full border border-[#1E3240] bg-[#FFFFFF] hover:bg-[#1E3240] text-[#1E3240] hover:text-[#F4F7F9] px-3.5 transition-colors btn-h-sm"
      >
        Google 導航 <ExternalIcon />
      </a>
    </div>
  </section>
</template>
