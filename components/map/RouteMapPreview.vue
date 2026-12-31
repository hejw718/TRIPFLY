<script setup lang="ts">
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import 'leaflet/dist/leaflet.css'
import type { Map as LeafletMap, LayerGroup, Marker, TileLayer } from 'leaflet'
import type { Place } from '~/types/travel'
import { buildNaverMapDirectionsUrl, formatDurationZh } from '~/utils/routeMath'
import { buildNaverPlaceUrl } from '~/utils/placeMapLink'
import { isPlaceholderHotelPlace } from '~/data/sampleHotels'

// Leaflet 真實街道地圖動線預覽（免費免金鑰 CartoDB Voyager 底圖）＋ 一鍵匯出 Google Maps 多點路線
const props = defineProps<{
  places: Place[]
  comparePlaces?: Place[]
  title?: string
  travelMode?: 'transit' | 'car' | 'taxi'
  // 當日各站「實際排定的停留分鐘」（含自訂覆寫與機場入境／報到規則）：
  // 沒傳時退回地點預設停留分鐘。沒有它，地圖清單會拿地點預設值，
  // 跟時間軸（自訂覆寫後）的分鐘數對不上。
  stayMinutesByIndex?: (number | undefined)[]
  /** 精簡模式：隱藏站點清單（下方已有完整行程時不重複） */
  hideList?: boolean
  /** 窄欄（規劃頁地圖欄）：桌機左右並排時導航按鈕改用短標籤，完整說明放 title */
  compactLinks?: boolean
  /** 規劃器右側主角框：套用炭褐實線框＋微偏移陰影（doodle-card） */
  heroCard?: boolean
  /** 還沒定位的站（座標是暫放的）：不畫在地圖上，免得疊在別站上看起來像同一個地方；清單照列 */
  unlocatedIndices?: number[]
}>()

// 地圖上顯示的停留分鐘：優先用當日實際排定的，否則用地點預設值
function getDisplayStayMinutes(place: Place, idx: number): number {
  const actual = props.stayMinutesByIndex?.[idx]
  return typeof actual === 'number' && actual > 0 ? actual : place.stayMinutes
}

const emit = defineEmits<{
  (e: 'select-place', place: Place, index: number): void
}>()

const mapContainer = ref<HTMLElement | null>(null)
const activeIndex = ref<number | null>(null)
const isRealRoadGeometry = ref(false)

let LModule: typeof import('leaflet') | null = null
let mapInstance: LeafletMap | null = null
let routeLayer: LayerGroup | null = null
let tileLayer: TileLayer | null = null
let markersByIndex = new Map<number, Marker>()
let renderVersion = 0
let resizeObserver: ResizeObserver | null = null
let initializingMap = false
let tileErrorCount = 0
let usingOsmFallback = false
const refreshTimers: ReturnType<typeof setTimeout>[] = []

// 未定位站點常以 0,0 佔位；直接畫會把地圖拉到幾內亞灣，
// 也可能讓 fitBounds 變成全球範圍而看起來整片空白。
function hasValidCoords(place: Place): boolean {
  return (
    Number.isFinite(place.lat) &&
    Number.isFinite(place.lng) &&
    Math.abs(place.lat) <= 90 &&
    Math.abs(place.lng) <= 180 &&
    !(place.lat === 0 && place.lng === 0)
  )
}

const mapPlaces = computed(() =>
  props.places
    .map((place, index) => ({ place, index }))
    .filter(({ place, index }) => hasValidCoords(place) && !props.unlocatedIndices?.includes(index))
)
const listPlaces = computed(() =>
  props.places
    .map((place, index) => ({ place, index }))
    .filter(({ place, index }) => hasValidCoords(place) || props.unlocatedIndices?.includes(index))
)
const compareMapPlaces = computed(() =>
  (props.comparePlaces || []).filter(hasValidCoords)
)

// 站數跟全站統一算法一致（utils/myTrips countDayStops）：
// 未填住宿佔位卡不算站，機場與真實住宿照算；文案用「站」不用「景點」
// （清單含機場／餐廳／住宿，叫景點數會誤導）。
const displayStopCount = computed(
  () => props.places.filter((place) => !isPlaceholderHotelPlace(place)).length
)

// 判斷目前地圖景點是否位於韓國（韓國自動推薦使用 Naver Map）
const isKoreaRoute = computed(() =>
  mapPlaces.value.some(({ place }) => place.country === '韓國')
)

// 產生 Naver Map 起終點或單點搜尋連結
const naverMapRouteUrl = computed(() => {
  const places = mapPlaces.value.map(({ place }) => place)
  if (!places.length) return ''
  if (places.length === 1) {
    return buildNaverPlaceUrl(places[0])
  }
  const origin = places[0]
  const destination = places[places.length - 1]
  return buildNaverMapDirectionsUrl(origin, destination, props.travelMode)
})

// 產生免費免金鑰的 Google Maps 多點路線導航連結
const googleMapsRouteUrl = computed(() => {
  const places = mapPlaces.value.map(({ place }) => place)
  if (!places.length) return ''

  if (places.length === 1) {
    const p = places[0]
    return `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`
  }

  const origin = places[0]
  const destination = places[places.length - 1]
  // Google Maps 免費網址最多支援約 9 個中途點
  const waypoints = places.slice(1, -1).slice(0, 9)

  const url = new URL('https://www.google.com/maps/dir/')
  url.searchParams.set('api', '1')
  url.searchParams.set('origin', `${origin.lat},${origin.lng}`)
  url.searchParams.set('destination', `${destination.lat},${destination.lng}`)
  if (waypoints.length > 0) {
    url.searchParams.set(
      'waypoints',
      waypoints.map((p) => `${p.lat},${p.lng}`).join('|')
    )
  }
  // 計程車走一般道路，用開車路線（與 Excel 匯出一致）
  url.searchParams.set('travelmode', props.travelMode === 'car' || props.travelMode === 'taxi' ? 'driving' : 'transit')
  return url.toString()
})

// 透過後端 OSRM 快取 API 取得沿著真實馬路彎曲的道路座標（失敗時降級回直線）
async function fetchRoadGeometry(list: Place[]): Promise<[number, number][] | null> {
  if (list.length < 2) return null
  try {
    const pointsParam = list.map((p) => `${p.lat},${p.lng}`).join('|')
    const res = await $fetch<{ ok: boolean; coords: [number, number][] }>(
      '/api/route-geometry',
      { query: { points: pointsParam } }
    )
    if (res?.ok && Array.isArray(res.coords) && res.coords.length > 1) {
      return res.coords
    }
  } catch {
    // 優雅降級
  }
  return null
}

// 重繪地圖上的標記與真實道路線，並自動縮放到涵蓋當日所有景點
async function renderMarkersAndRoute() {
  if (!LModule || !mapInstance || !routeLayer) return

  const currentVersion = ++renderVersion
  routeLayer.clearLayers()
  markersByIndex = new Map()
  isRealRoadGeometry.value = false

  if (!mapPlaces.value.length) return

  const L = LModule
  const latLngs: [number, number][] = mapPlaces.value.map(({ place }) => [place.lat, place.lng])

  // 先快速畫出即時預覽線與標記，避免等待道路查詢時畫面空白
  let mainPolyline: ReturnType<typeof L.polyline> | null = null
  let comparePolyline: ReturnType<typeof L.polyline> | null = null

  if (compareMapPlaces.value.length > 1) {
    const compareCoords: [number, number][] = compareMapPlaces.value.map((p) => [p.lat, p.lng])
    comparePolyline = L.polyline(compareCoords, {
      color: '#B84A27',
      weight: 2.5,
      opacity: 0.55,
      dashArray: '4, 6'
    }).addTo(routeLayer)
  }

  if (latLngs.length > 1) {
    mainPolyline = L.polyline(latLngs, {
      color: '#4A6B5D',
      weight: 3,
      opacity: 0.55,
      dashArray: '6, 6'
    }).addTo(routeLayer)
  }

  // 同一個位置的站（例如飯店出發又回飯店）合成一顆「1・6」：分開畫會整顆疊住，看不到 1 號
  const pinGroups = new Map<string, { place: Place; indices: number[] }>()
  mapPlaces.value.forEach(({ place, index: idx }) => {
    const key = `${place.lat.toFixed(4)},${place.lng.toFixed(4)}`
    const group = pinGroups.get(key)
    if (group) group.indices.push(idx)
    else pinGroups.set(key, { place, indices: [idx] })
  })

  pinGroups.forEach(({ place, indices }) => {
    const idx = indices[0]
    const coords: [number, number] = [place.lat, place.lng]
    const isLast = indices.includes(props.places.length - 1) && props.places.length > 1
    const bgColor = isLast ? '#B84A27' : '#4A6B5D'
    const label = indices.map((i) => i + 1).join('・')
    const width = indices.length > 1 ? 16 + label.length * 7 : 24

    const icon = L.divIcon({
      className: 'tripfly-map-pin',
      html: `<div style="width:${width}px;height:24px;border-radius:9999px;background:${bgColor};color:#FAF8F3;border:2px solid #FAF8F3;box-shadow:0 2px 6px rgba(28,25,23,0.28);display:flex;align-items:center;justify-content:center;font-family:'IBM Plex Mono',monospace;font-size:11px;font-weight:600;white-space:nowrap;">${label}</div>`,
      iconSize: [width, 24],
      iconAnchor: [width / 2, 12],
      popupAnchor: [0, -14]
    })

    const marker = L.marker(coords, { icon }).addTo(routeLayer!)
    marker.bindPopup(
      `<div style="font-family:'Noto Sans TC',sans-serif;min-width:140px;">
        <div style="font-size:11px;color:#736862;margin-bottom:2px;">${indices.map((i) => `#${i + 1}`).join('・')} · ${place.category}</div>
        <div style="font-size:13px;font-weight:700;color:#3D2C24;">${place.name}</div>
        <div style="font-size:11px;color:#736862;margin-top:3px;">建議停留 ${formatDurationZh(getDisplayStayMinutes(place, idx))}</div>
      </div>`
    )

    marker.on('click', () => {
      activeIndex.value = idx + 1
      emit('select-place', place, idx)
    })

    indices.forEach((i) => markersByIndex.set(i, marker))
  })

  if (latLngs.length === 1) {
    mapInstance.setView(latLngs[0], 14, { animate: true })
  } else {
    mapInstance.fitBounds(L.latLngBounds(latLngs), {
      padding: [32, 32],
      maxZoom: 14,
      animate: true
    })
  }

  // 非同步載入免費 OSRM 真實街道幾何路線並無縫替換虛線
  if (latLngs.length > 1) {
    const [realMain, realCompare] = await Promise.all([
      fetchRoadGeometry(mapPlaces.value.map(({ place }) => place)),
      compareMapPlaces.value.length > 1
        ? fetchRoadGeometry(compareMapPlaces.value)
        : Promise.resolve(null)
    ])

    // 若期間使用者又切換了路線，丟棄過期結果
    if (currentVersion !== renderVersion || !routeLayer) return

    if (realMain && mainPolyline) {
      mainPolyline.setLatLngs(realMain)
      mainPolyline.setStyle({
        weight: 3.5,
        opacity: 0.9,
        dashArray: undefined
      })
      isRealRoadGeometry.value = true
    }

    if (realCompare && comparePolyline) {
      comparePolyline.setLatLngs(realCompare)
    }
  }
}

function focusPlaceFromList(place: Place, idx: number) {
  activeIndex.value = idx + 1
  const marker = markersByIndex.get(idx)
  if (mapInstance && marker && hasValidCoords(place)) {
    mapInstance.invalidateSize(false)
    mapInstance.panTo([place.lat, place.lng], { animate: true })
    marker.openPopup()
  }
  emit('select-place', place, idx)
}

function containerHasSize(): boolean {
  const el = mapContainer.value
  return Boolean(el && el.clientWidth > 0 && el.clientHeight > 0)
}

function addTileLayerWithFallback() {
  if (!LModule || !mapInstance) return
  const runtimeConfig = useRuntimeConfig()
  const cartoKey = String(runtimeConfig.public.cartoApiKey || '').trim()
  const cartoUrl = cartoKey
    ? `https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(cartoKey)}`
    : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'

  tileLayer = LModule.tileLayer(cartoUrl, {
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    subdomains: 'abcd',
    maxZoom: 19
  }).addTo(mapInstance)

  // CARTO key 失效、CSP 或網路阻擋時，連續圖磚錯誤就切標準 OSM，
  // 不讓使用者只看到米色底與縮放鈕。
  tileLayer.on('tileerror', () => {
    if (usingOsmFallback || !LModule || !mapInstance || !containerHasSize()) return
    tileErrorCount += 1
    if (tileErrorCount < 3) return
    usingOsmFallback = true
    if (tileLayer) mapInstance.removeLayer(tileLayer)
    tileLayer = LModule.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(mapInstance)
    refreshMapSize()
  })
  tileLayer.on('tileload', () => {
    tileErrorCount = 0
  })
}

function refreshMapSize() {
  if (!mapInstance || !containerHasSize()) return
  mapInstance.invalidateSize(false)
  void renderMarkersAndRoute()
}

function scheduleMapRefresh() {
  if (!import.meta.client) return
  nextTick(() => {
    requestAnimationFrame(() => refreshMapSize())
  })
  for (const delay of [80, 300]) {
    const timer = setTimeout(() => refreshMapSize(), delay)
    refreshTimers.push(timer)
  }
}

async function initializeMap() {
  if (!import.meta.client || initializingMap || mapInstance) {
    if (mapInstance) scheduleMapRefresh()
    return
  }
  // 手機分頁切換前父層是 display:none；此時 Leaflet 會以 0×0 初始化，
  // 之後只剩米色底與 +/-。等 ResizeObserver 回報實際寬高再建圖。
  if (!mapContainer.value || !containerHasSize()) return

  initializingMap = true
  try {
    const leaflet = await import('leaflet')
    LModule = leaflet.default || leaflet
    await nextTick()
    if (!mapContainer.value || !containerHasSize() || mapInstance) return

    const first = mapPlaces.value[0]?.place
    const initialCenter: [number, number] = first
      ? [first.lat, first.lng]
      : [35.1578, 129.0596]

    mapInstance = LModule.map(mapContainer.value, {
      center: initialCenter,
      zoom: 12,
      zoomControl: true,
      scrollWheelZoom: false
    })
    addTileLayerWithFallback()
    routeLayer = LModule.layerGroup().addTo(mapInstance)
    scheduleMapRefresh()
  } finally {
    initializingMap = false
  }
}

onMounted(() => {
  if (!import.meta.client || !mapContainer.value) return
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (!containerHasSize()) return
      if (mapInstance) scheduleMapRefresh()
      else void initializeMap()
    })
    resizeObserver.observe(mapContainer.value)
  }
  void initializeMap()
  scheduleMapRefresh()
})

watch(
  () =>
    `${props.places.map((p) => `${p.id}:${p.lat},${p.lng}`).join('|')}__${(props.comparePlaces || []).map((p) => `${p.id}:${p.lat},${p.lng}`).join('|')}__${(props.stayMinutesByIndex || []).join(',')}__${(props.unlocatedIndices || []).join(',')}`,
  () => {
    nextTick(() => {
      if (mapInstance) scheduleMapRefresh()
      else void initializeMap()
    })
  }
)

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  for (const timer of refreshTimers) clearTimeout(timer)
  refreshTimers.length = 0
  if (mapInstance) {
    mapInstance.remove()
    mapInstance = null
  }
  routeLayer = null
  tileLayer = null
  markersByIndex.clear()
})
</script>

<template>
  <div :class="heroCard ? 'doodle-card p-4 space-y-3' : 'paper-panel p-4 space-y-3'">
    <div class="flex items-baseline justify-between gap-2">
      <h3 class="text-mini font-semibold text-[#736862]">
        {{ title || '街道動線地圖' }}
      </h3>
      <span class="font-mono-num text-mini font-semibold text-[#736862]">
        {{ displayStopCount }} 站
      </span>
    </div>

    <!-- 雙線對比圖例 -->
    <div
      v-if="compareMapPlaces.length > 1"
      class="flex flex-wrap items-center gap-4 rounded-xl bg-[#FAF8F3] border border-[#DDD3C4] px-3 py-1.5 text-mini"
    >
      <span class="flex items-center gap-1.5 text-[#4A6B5D] font-medium">
        <span class="inline-block w-4 h-0.5 bg-[#4A6B5D]" />
        建議更順動線
      </span>
      <span class="flex items-center gap-1.5 text-[#B84A27]">
        <span class="inline-block w-4 border-t-2 border-dashed border-[#B84A27]" />
        原本路線
      </span>
    </div>

    <!-- 真實街道地圖畫布（固定高度避免畫面位移） -->
    <div class="relative rounded-2xl border border-[#3D2C24]/15 bg-[#F2EFE9] overflow-hidden">
      <div
        v-if="mapPlaces.length === 0"
        class="h-[248px] flex items-center justify-center px-4 text-center text-desc text-[#736862]"
      >
        {{ places.length === 0 ? '加入景點後會畫出路線' : '站點還沒定位，補上後會畫出路線' }}
      </div>
      <div
        ref="mapContainer"
        class="w-full h-[248px] z-0"
        :class="mapPlaces.length === 0 ? 'hidden' : 'block'"
      />
    </div>

    <!-- 站點快速定位清單 -->
    <ol v-if="mapPlaces.length > 0 && !hideList" class="divide-y divide-[#F0ECE4] max-h-40 overflow-y-auto">
      <li
        v-for="{ place, index: idx } in listPlaces"
        :key="`${place.id}-legend-${idx}`"
        class="text-desc flex items-center justify-between py-1.5 px-1 cursor-pointer transition-colors"
        :class="activeIndex === idx + 1 ? 'bg-[#F2EFE9] text-[#3D2C24] font-medium' : 'text-[#736862] hover:bg-[#FAF8F3]'"
        @mouseenter="activeIndex = idx + 1"
        @mouseleave="activeIndex = null"
        @click="focusPlaceFromList(place, idx)"
      >
        <span class="min-w-0 break-words">
          <span class="font-mono-num inline-block w-5 text-[#4A6B5D] font-semibold">
            {{ String(idx + 1).padStart(2, '0') }}
          </span>
          {{ place.name }}
        </span>
        <!-- 跟時間軸站卡同一個說法「待 X」：只寫數字會被看成車程 -->
        <span class="font-mono-num text-[#736862] shrink-0 ml-2">
          <template v-if="unlocatedIndices?.includes(idx)">還沒定位</template>
          <template v-else>待 {{ formatDurationZh(getDisplayStayMinutes(place, idx)) }}</template>
        </span>
      </li>
    </ol>

    <!-- 導航匯出按鈕：韓國自動優先顯示 Naver Map，其他國家顯示 Google Maps -->
    <!-- 手機上下疊；桌機（lg 以上）左右並排 -->
    <div v-if="mapPlaces.length > 0" class="flex flex-col gap-2 lg:flex-row">
      <a
        v-if="isKoreaRoute && naverMapRouteUrl"
        :href="naverMapRouteUrl"
        title="在 Naver Map 開啟韓國路線（推薦）"
        target="_blank"
        rel="noopener noreferrer"
        class="btn-h-md btn-h-rect w-full lg:min-w-0 lg:flex-1 bg-[#233034] hover:bg-[#3D2C24] text-[#FAF8F3] font-medium transition-colors"
      >
        <!-- 窄欄（compactLinks）桌機並排時用短標籤；完整說明放 title -->
        <span :class="{ 'lg:hidden': compactLinks }">在 Naver Map 開啟韓國路線（推薦）</span>
        <span v-if="compactLinks" class="hidden lg:inline">Naver Map（推薦）</span>
        <ExternalIcon />
      </a>

      <a
        v-if="googleMapsRouteUrl"
        :href="googleMapsRouteUrl"
        :title="isKoreaRoute ? '改用 Google Maps 檢視相對位置' : '在 Google Maps 開啟完整多點路線'"
        target="_blank"
        rel="noopener noreferrer"
        class="btn-h-md btn-h-rect w-full lg:min-w-0 lg:flex-1 border border-[#3D2C24] bg-white hover:bg-[#3D2C24] text-[#3D2C24] hover:text-[#FAF8F3] font-medium transition-colors"
      >
        <span v-if="isKoreaRoute" :class="{ 'lg:hidden': compactLinks }">改用 Google Maps 檢視相對位置</span>
        <span v-if="isKoreaRoute && compactLinks" class="hidden lg:inline">Google Maps</span>
        <span v-if="!isKoreaRoute">在 Google Maps 開啟完整多點路線</span>
        <ExternalIcon />
      </a>
    </div>
  </div>
</template>

<style scoped>
:deep(.leaflet-container) {
  /* 高度交給容器的 h-[248px]；寫 100% 會蓋掉它，外層沒有高度時地圖變 0 高看不到 */
  width: 100%;
  background: #f4f0e8;
  font-family: inherit;
}

:deep(.leaflet-container img.leaflet-tile) {
  max-width: none !important;
}

:deep(.tripfly-map-pin) {
  background: transparent;
  border: none;
}

:deep(.leaflet-popup-content-wrapper) {
  border-radius: 2px;
  border: 1px solid #e7e2d9;
  box-shadow: 0 4px 12px rgba(28, 25, 23, 0.12);
}

:deep(.leaflet-control-attribution) {
  font-size: 9px;
  background: rgba(250, 248, 245, 0.85) !important;
}
</style>
