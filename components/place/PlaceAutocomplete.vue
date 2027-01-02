<script setup lang="ts">
import { getRecommendedPlacesForDestination } from '~/data/recommendedPlaces'
import { calculateDistanceKm, formatDurationZh } from '~/utils/routeMath'
import { resolveDestinationCountry } from '~/utils/destination'
import { cleanOpenHours, formatOpenHoursLabel } from '~/utils/openHours'
import { displayCategoryLabel } from '~/utils/categoryLabel'
import type { CityId, Place } from '~/types/travel'

// 類似 Google Maps 的免 Key 地點搜尋下拉選單（支援依距離前一站由近到遠排序並顯示公里數）
const props = defineProps<{
  cityId: CityId
  cityLabel: string
  customCity?: string
  placeholder?: string
  excludeIds?: string[]
  nearLat?: number
  nearLng?: number
  nearLabel?: string
  // fill：用在接近滿版的加景點抽屜裡，搜尋欄固定、結果列表佔滿剩餘高度獨立捲動
  fill?: boolean
  // 這趟行程既有的地點（自訂站點＋住宿）：搜尋要找得到，
  // 例如把昨晚住的飯店加成今早早餐站，不必手動新增無座標的自訂地點
  extraPlaces?: Place[]
  // 加景點 sheet 的 tab：景點只出景點、餐別出餐廳、住宿出住宿（不傳＝全部）
  kind?: 'spot' | 'breakfast' | 'lunch' | 'dinner' | 'hotel'
}>()

const emit = defineEmits<{
  (e: 'select', place: Place, isCustom: boolean): void
}>()

interface RemoteCandidate {
  name: string
  displayName: string
  lat: number
  lng: number
  category: Place['category']
  stayMinutes: number
  openHours: string
  summary: string
  website?: string
  mapsUrl?: string
  googlePlaceId?: string
  source: 'nominatim' | 'photon' | 'google_places' | 'google_maps_link' | 'gsi' | 'gemini_address'
}

const keyword = ref('')
const isOpen = ref(false)
const loadingRemote = ref(false)
const loadingAiFallback = ref(false)
const aiFallbackTried = ref(false)
const remoteCandidates = ref<RemoteCandidate[]>([])
const rootEl = ref<HTMLElement | null>(null)
let debounceTimer: ReturnType<typeof setTimeout> | null = null

const hasAnchor = computed(
  () => typeof props.nearLat === 'number' && typeof props.nearLng === 'number'
)

function getDistFromAnchor(lat: number, lng: number): number | null {
  if (!hasAnchor.value) return null
  return calculateDistanceKm(props.nearLat!, props.nearLng!, lat, lng)
}

// 即時過濾本地推薦池；複合目的地拆城市合併，未知自訂目的地才走全球搜尋
function matchesKind(category: string): boolean {
  if (!props.kind) return true
  if (props.kind === 'hotel') return category === '住宿區域'
  if (props.kind === 'spot') return !['知名餐廳', '住宿區域', '交通樞紐'].includes(category)
  return category === '知名餐廳' // 早餐/午餐/晚餐
}

const localMatches = computed(() => {
  const kw = keyword.value.trim()
  const seen = new Set<string>()
  const seenNames = new Set<string>()
  let pool = [
    ...(props.extraPlaces || []),
    ...getRecommendedPlacesForDestination(props.cityId, props.customCity)
  ].filter((p) => {
    const nameKey = p.name.trim().toLowerCase()
    if (seen.has(p.id) || seenNames.has(nameKey) || props.excludeIds?.includes(p.id) || p.category === '交通樞紐' || !matchesKind(p.category)) return false
    seen.add(p.id)
    seenNames.add(nameKey)
    return true
  })

  if (kw) {
    pool = pool.filter(
      (p) =>
        p.name.includes(kw) ||
        p.cityName.includes(kw) ||
        p.category.includes(kw) ||
        p.tags.some((t) => t.includes(kw))
    )
  }

  const withDist = pool.map((place) => ({
    place,
    distanceKm: getDistFromAnchor(place.lat, place.lng)
  }))

  if (hasAnchor.value) {
    withDist.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999))
  }

  return withDist.slice(0, props.fill ? (kw ? 10 : 12) : kw ? 4 : 6)
})

// 線上候選同樣依距離由近到遠排序（貼地圖連結、日本地址或 AI 補查結果不因分類 tab 被過濾掉）
const sortedRemoteCandidates = computed(() => {
  const list = remoteCandidates.value
    .filter((cand) => ['google_maps_link', 'gsi', 'gemini_address'].includes(cand.source) || matchesKind(cand.category))
    .map((cand) => ({
    cand,
    distanceKm: getDistFromAnchor(cand.lat, cand.lng)
  }))
  if (hasAnchor.value) {
    list.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999))
  }
  return list
})

// 偵測使用者是否直接貼上純經緯度（例如 "35.158, 129.171"）；Google Maps 網址則交由後端展開解析店名與精準座標
const isGoogleMapsLinkInput = computed(() =>
  /https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.|maps\.)?google\.[a-z.]+\/maps)/i.test(
    keyword.value.trim()
  )
)

const parsedDirectCoords = computed<{ lat: number; lng: number } | null>(() => {
  const raw = keyword.value.trim()
  if (!raw || isGoogleMapsLinkInput.value) return null
  const plainMatch = raw.match(/^(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)$/)
  if (plainMatch) {
    return { lat: Number(plainMatch[1]), lng: Number(plainMatch[2]) }
  }
  return null
})

// 停止輸入 350ms 後自動呼叫免費 /api/geocode 取得真實地圖多筆候選
watch([keyword, () => props.cityId], () => {
  if (debounceTimer) clearTimeout(debounceTimer)
  aiFallbackTried.value = false
  loadingAiFallback.value = false
  const kw = keyword.value.trim()
  if (kw.length < 2 || parsedDirectCoords.value) {
    remoteCandidates.value = []
    loadingRemote.value = false
    return
  }

  isOpen.value = true
  loadingRemote.value = true
  debounceTimer = setTimeout(async () => {
    try {
      const res = await $fetch<{
        found: boolean
        candidates?: RemoteCandidate[]
      }>('/api/geocode', {
        query: {
          q: kw,
          city: props.cityId,
          ...(props.customCity?.trim() ? { customCity: props.customCity.trim() } : {}),
          limit: 5
        }
      })
      // 過濾掉與本地已出現同名太近的重複項目
      const localNames = new Set(localMatches.value.map((item) => item.place.name))
      remoteCandidates.value = (res?.candidates || []).filter(
        (c) => !localNames.has(c.name)
      )
    } catch {
      remoteCandidates.value = []
    } finally {
      loadingRemote.value = false
    }
  }, 350)
})

async function searchWithAiFallback() {
  const kw = keyword.value.trim()
  if (kw.length < 3 || loadingAiFallback.value) return
  loadingAiFallback.value = true
  try {
    const res = await $fetch<{ found: boolean; candidates?: RemoteCandidate[] }>('/api/geocode', {
      query: {
        q: kw,
        city: props.cityId,
        ...(props.customCity?.trim() ? { customCity: props.customCity.trim() } : {}),
        limit: 3,
        aiFallback: '1'
      }
    })
    remoteCandidates.value = res?.candidates || []
  } catch {
    remoteCandidates.value = []
  } finally {
    loadingAiFallback.value = false
    aiFallbackTried.value = true
  }
}

function pickLocalPlace(place: Place) {
  emit('select', place, false)
  keyword.value = ''
  remoteCandidates.value = []
  isOpen.value = false
}

function pickRemoteCandidate(cand: RemoteCandidate) {
  const customPlace: Place = {
    id: `geo-${props.cityId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    name: cand.name,
    cityId: props.cityId,
    cityName: props.cityLabel,
    country:
      resolveDestinationCountry(props.cityId, props.customCity) ||
      props.customCity?.trim() ||
      (props.cityId === 'busan' || props.cityId === 'seoul' ? '韓國' : '日本'),
    category: cand.category || '景點',
    lat: cand.lat,
    lng: cand.lng,
    stayMinutes: cand.stayMinutes || 90,
    openHours: cleanOpenHours(cand.openHours),
    summary: cand.summary || `地圖真實定位：${cand.displayName.split(',').slice(0, 3).join(' ')}`,
    estimatedCostTwd: 500,
    tags: ['必去', '地圖搜尋'],
    mapsUrl: cand.mapsUrl || (cand.source === 'google_maps_link' ? cand.website : undefined),
    googlePlaceId: cand.googlePlaceId
  }
  emit('select', customPlace, true)
  keyword.value = ''
  remoteCandidates.value = []
  isOpen.value = false
}

function pickManualFallback() {
  const raw = keyword.value.trim()
  if (!raw) return
  const pool = getRecommendedPlacesForDestination(props.cityId, props.customCity)
  const fallbackAnchor = pool.find((p) => p.category !== '交通樞紐') || pool[0]

  const coords = parsedDirectCoords.value
  const lat = coords?.lat ?? props.nearLat ?? (props.customCity?.trim() ? 0 : fallbackAnchor?.lat ?? 0)
  const lng = coords?.lng ?? props.nearLng ?? (props.customCity?.trim() ? 0 : fallbackAnchor?.lng ?? 0)
  const displayTitle = coords
    ? `自訂座標地點 (${lat.toFixed(4)}, ${lng.toFixed(4)})`
    : raw

  const customPlace: Place = {
    id: `manual-${props.cityId}-${Date.now().toString(36)}`,
    name: displayTitle,
    cityId: props.cityId,
    cityName: props.cityLabel,
    country:
      resolveDestinationCountry(props.cityId, props.customCity) ||
      props.customCity?.trim() ||
      (props.cityId === 'busan' || props.cityId === 'seoul' ? '韓國' : '日本'),
    category: '景點',
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
    stayMinutes: 90,
    openHours: '',
    summary: coords
      ? '透過經緯度／地圖網址精準加入的自訂地點。'
      : '還沒定位，先用前一站附近估算。補上定位後交通時間會準一點。',
    estimatedCostTwd: 500,
    tags: ['自訂', '必去']
  }
  emit('select', customPlace, true)
  keyword.value = ''
  remoteCandidates.value = []
  isOpen.value = false
}

function handleClickOutside(e: MouseEvent) {
  if (rootEl.value && !rootEl.value.contains(e.target as Node)) {
    isOpen.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutside)
})
</script>

<template>
  <div ref="rootEl" :class="fill ? 'flex min-h-0 flex-1 flex-col' : 'relative'">
    <div class="relative shrink-0">
      <input
        v-model="keyword"
        type="search"
        :placeholder="placeholder || `搜尋${cityLabel}景點、地址，或直接貼 Google Maps 分享連結...`"
        class="text-body w-full rounded-xl border border-[#CFC3B1] bg-white py-2.5 pl-3 pr-24 text-[#3D2C24] placeholder:text-[#9AABB8] focus:border-[#4A6B5D] focus:outline-none"
        @focus="isOpen = true"
        @keydown.esc="isOpen = false"
      />
      <span
        v-if="loadingRemote"
        class="text-mini absolute right-2.5 top-1/2 -translate-y-1/2 text-[#736862]"
      >
        {{ isGoogleMapsLinkInput ? '解析連結中...' : '搜尋地圖中...' }}
      </span>
    </div>

    <!-- 下拉候選清單（Google Maps 風格） -->
    <div
      v-if="
        (fill || isOpen) &&
        (localMatches.length > 0 ||
          sortedRemoteCandidates.length > 0 ||
          loadingRemote ||
          keyword.trim().length >= 1)
      "
      :data-scroll-lock-allow="fill ? '' : undefined"
      :class="
        fill
          ? 'mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-xl border border-[#DDD3C4] bg-white divide-y divide-[#EDF2F5]'
          : 'absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-[#DDD3C4] bg-white shadow-lg max-h-[min(18rem,38dvh)] overflow-y-auto divide-y divide-[#EDF2F5]'
      "
    >
      <!-- 若使用者直接貼上 Google Maps 網址或經緯度，直接提供精準加入 -->
      <button
        v-if="parsedDirectCoords"
        type="button"
        class="w-full text-left px-3 py-2.5 bg-[#FAF8F3] hover:bg-[#DCEFE0] transition-colors flex items-center justify-between gap-2"
        @click="pickManualFallback"
      >
        <div>
          <p class="text-desc font-semibold text-[#4A6B5D]">
            已偵測精準經緯度座標，點此直接加入
          </p>
          <p class="font-mono-num text-mini text-[#736862] mt-0.5">
            {{ parsedDirectCoords.lat.toFixed(5) }}, {{ parsedDirectCoords.lng.toFixed(5) }}
          </p>
        </div>
        <span class="font-mono-num text-mini text-[#4A6B5D] font-semibold">＋ 加入</span>
      </button>
      <!-- 本地精選地點 -->
      <div v-if="localMatches.length > 0">
        <p class="px-3 py-1.5 bg-[#FAF8F3] font-mono-num text-mini uppercase tracking-wider text-[#736862]">
          {{
            hasAnchor
              ? `依距離「${(nearLabel || '前一站').replace(/（.*?）/g, '')}」由近到遠推薦`
              : keyword.trim()
                ? `${cityLabel} 精選地點`
                : `${cityLabel} 熱門推薦（可直接點選或輸入新地標）`
          }}
        </p>
        <button
          v-for="item in localMatches"
          :key="`ac-local-${item.place.id}`"
          type="button"
          class="w-full text-left px-3 py-2.5 hover:bg-[#FAF8F3] transition-colors flex items-start justify-between gap-2"
          @click="pickLocalPlace(item.place)"
        >
          <div class="min-w-0">
            <p class="text-desc font-semibold text-[#3D2C24] min-w-0 break-words">
              {{ item.place.name }}
            </p>
            <p class="text-label text-[#736862] min-w-0 break-words mt-0.5">
              {{ item.place.cityName }} · {{ displayCategoryLabel(item.place.category) ? `${displayCategoryLabel(item.place.category)} · ` : '' }}建議待 {{ formatDurationZh(item.place.stayMinutes) }}
            </p>
          </div>
          <div class="shrink-0 text-right pt-0.5">
            <span
              v-if="item.distanceKm !== null"
              class="block font-mono-num text-mini font-semibold text-[#4A6B5D]"
            >
              {{ item.distanceKm < 1 ? `${Math.round(item.distanceKm * 1000)}m` : `${item.distanceKm.toFixed(1)} km` }}
            </span>
            <span class="font-mono-num text-mini text-[#736862]">＋ 加入</span>
          </div>
        </button>
      </div>

      <!-- 免費線上地圖真實候選（含 Google Maps 分享連結自動解析結果） -->
      <div v-if="sortedRemoteCandidates.length > 0">
        <p class="px-3 py-1.5 bg-[#FAF8F3] font-mono-num text-mini uppercase tracking-wider text-[#4A6B5D]">
          {{
            sortedRemoteCandidates[0]?.cand.source === 'google_maps_link'
              ? '✓ 已自動解析 Google Maps 分享連結（精準座標）'
              : hasAnchor
                ? '地圖搜尋結果（依距離由近到遠）'
                : '地圖搜尋結果（真實座標）'
          }}
        </p>
        <button
          v-for="(item, idx) in sortedRemoteCandidates"
          :key="`ac-remote-${idx}-${item.cand.lat}-${item.cand.lng}`"
          type="button"
          class="w-full text-left px-3 py-2.5 hover:bg-[#FAF8F3] transition-colors flex items-start justify-between gap-2"
          @click="pickRemoteCandidate(item.cand)"
        >
          <div class="min-w-0 space-y-0.5">
            <div class="flex flex-wrap items-center gap-1.5">
              <p class="text-desc font-semibold text-[#3D2C24] min-w-0 break-words">
                {{ item.cand.name }}
              </p>
              <span class="shrink-0 rounded-md font-mono-num text-mini bg-[#FAF8F3] border border-[#EDE6DA] px-1.5 py-0.2 text-[#736862]">
                {{ displayCategoryLabel(item.cand.category) ? `${displayCategoryLabel(item.cand.category)} · ` : '' }}建議待 {{ formatDurationZh(item.cand.stayMinutes) }}
              </span>
            </div>
            <p class="text-label text-[#736862] break-words leading-snug">
              {{ item.cand.summary }}
            </p>
            <p
              v-if="formatOpenHoursLabel(item.cand.openHours)"
              class="font-mono-num text-mini text-[#4A6B5D] min-w-0 break-words"
            >
              {{ formatOpenHoursLabel(item.cand.openHours) }}
            </p>
          </div>
          <div class="shrink-0 text-right pt-0.5">
            <span
              v-if="item.distanceKm !== null"
              class="block font-mono-num text-mini font-semibold text-[#B84A27]"
            >
              {{ item.distanceKm < 1 ? `${Math.round(item.distanceKm * 1000)}m` : `${item.distanceKm.toFixed(1)} km` }}
            </span>
            <span class="font-mono-num text-mini text-[#736862]">＋ 選取</span>
          </div>
        </button>
      </div>

      <!-- 保底選項：搜不到冷門小店或暱稱時，先提供 AI 查地址定位，依然找不到可 1 秒直接手動加入 -->
      <div
        v-if="keyword.trim().length >= 1 && !parsedDirectCoords"
        class="p-2.5 bg-[#FAF8F3] space-y-1.5"
      >
        <p
          v-if="!loadingRemote && localMatches.length === 0 && sortedRemoteCandidates.length === 0"
          class="text-label text-[#736862] px-1"
        >
          {{
            aiFallbackTried
              ? `還是找不到「${keyword.trim()}」的位置，建議貼上 Google Maps 分享連結或直接手動加入：`
              : `地圖暫無「${keyword.trim()}」的精準資料，可試用 AI 查地址，或貼上 Google Maps 連結定位：`
          }}
        </p>
        <button
          v-if="
            !loadingRemote &&
            localMatches.length === 0 &&
            sortedRemoteCandidates.length === 0 &&
            keyword.trim().length >= 3 &&
            !isGoogleMapsLinkInput &&
            !aiFallbackTried
          "
          type="button"
          :disabled="loadingAiFallback"
          class="w-full rounded-xl text-left border border-[#5E806C]/40 bg-[#DCEFE0]/50 hover:bg-[#DCEFE0] px-3 py-2 text-desc font-semibold text-[#385347] flex items-center justify-between gap-2 transition-colors disabled:opacity-60"
          @click="searchWithAiFallback"
        >
          <span class="min-w-0 break-words">
            {{ loadingAiFallback ? '正在查詢地址定位…' : `用 AI 找「${keyword.trim()}」的地址定位` }}
          </span>
          <span class="shrink-0 font-mono-num text-mini text-[#4A6B5D]">定位</span>
        </button>
        <button
          type="button"
          class="w-full rounded-xl text-left border border-dashed border-[#CFC3B1] bg-white hover:border-[#4A6B5D] hover:text-[#4A6B5D] px-3 py-2 text-desc font-medium text-[#3D2C24] flex items-center justify-between gap-2 transition-colors"
          @click="pickManualFallback"
        >
          <span class="min-w-0 break-words">＋ 直接以自訂地點加入「{{ keyword.trim() }}」</span>
          <span class="shrink-0 font-mono-num text-mini text-[#736862]">手動新增</span>
        </button>
      </div>
    </div>
  </div>
</template>
