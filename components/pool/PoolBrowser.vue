<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import PoolBottomPrepCard from '~/components/pool/PoolBottomPrepCard.vue'
import AppIcon from '~/components/ui/AppIcon.vue'
import PoolFeaturedCard from '~/components/pool/PoolFeaturedCard.vue'
import PoolQuickPlanSheet from '~/components/pool/PoolQuickPlanSheet.vue'
import PoolSlimCard from '~/components/pool/PoolSlimCard.vue'
import PoolSubmitSheet from '~/components/pool/PoolSubmitSheet.vue'
import {
  allPoolPlaces,
  filterPool,
  groupPoolByRegion,
  parsePoolKind,
  parsePoolSceneTag,
  parsePoolSubKind,
  poolCities,
  poolDisplayName,
  poolKindCounts,
  poolRegionCounts,
  poolRegionsFor,
  poolSceneTagCounts,
  poolSubKindOptions,
  splitPoolByArea,
  type PoolKind,
  type PoolPlace,
  type PoolSceneTagSlug,
  type PoolSubKind
} from '~/utils/poolBrowse'
import { generateTripFromPoolPocket } from '~/utils/poolQuickPlan'
import { rememberGeneration } from '~/utils/recentGenerations'
import { encodePlannerSharePayload } from '~/utils/routeMath'
import { getTaipeiWeekTuesday, selectWeeklyPicks } from '~/utils/poolWeeklyPicks'
import { resolveAuthorThreadsUrl } from '~/utils/authorLink'
import { buildAsciiSearchQuery, readSearchQuery } from '~/utils/asciiQuery'

const props = defineProps<{ slug: string; title: string }>()
const { trackEvent } = useAnalytics()

const route = useRoute()
const router = useRouter()
const ALL_PLACES = allPoolPlaces()
const cities = poolCities(ALL_PLACES)
const city = computed(() => cities.find((c) => c.slug === props.slug))

// SSR 與 client 共用同一份台北週二日期，確保 hydration 零跳動
const weekKey = useState<string>(`pool-week-${props.slug}`, () => getTaipeiWeekTuesday())
const weeklyResult = computed(() =>
  selectWeeklyPicks(ALL_PLACES, props.slug, { weekKey: weekKey.value })
)
const weeklyPicks = computed(() => weeklyResult.value.picks)
const weeklyPickIds = computed(() => new Set(weeklyPicks.value.map((p) => p.id)))
const weeklyExpanded = ref(false)
const INITIAL_FEATURED_COUNT = 4
const visibleWeeklyPicks = computed(() =>
  weeklyExpanded.value ? weeklyPicks.value : weeklyPicks.value.slice(0, INITIAL_FEATURED_COUNT)
)

// 放口袋快速排程：點卡片零打斷收進口袋，底部口袋列一鍵排成順路行程或 Q 版手冊
const cityPlacesById = computed(() => {
  const map = new Map<string, PoolPlace>()
  for (const p of ALL_PLACES) {
    if (p.poolSlug === props.slug) map.set(p.id, p)
  }
  return map
})
const pickedIds = ref<string[]>([])
const pickedIdSet = computed(() => new Set(pickedIds.value))
const pickedPlaces = computed(() =>
  pickedIds.value.map((id) => cityPlacesById.value.get(id)).filter((p): p is PoolPlace => Boolean(p))
)
const quickPlanOpen = ref(false)
const quickGenerating = ref(false)

function pocketStorageKey(slug: string) {
  return `sw_pool_pocket_${slug}`
}
function loadPocket(slug: string) {
  if (!import.meta.client) return
  try {
    const raw = sessionStorage.getItem(pocketStorageKey(slug))
    const parsed = raw ? JSON.parse(raw) : []
    pickedIds.value = Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string' && cityPlacesById.value.has(id))
      : []
  } catch {
    pickedIds.value = []
  }
}
function savePocket() {
  if (!import.meta.client) return
  try {
    sessionStorage.setItem(pocketStorageKey(props.slug), JSON.stringify(pickedIds.value))
  } catch {}
}

function togglePocket(place: PoolPlace, cardType: 'featured' | 'slim') {
  const exists = pickedIdSet.value.has(place.id)
  if (exists) {
    pickedIds.value = pickedIds.value.filter((id) => id !== place.id)
  } else {
    pickedIds.value = [...pickedIds.value, place.id]
    trackEvent('pool_add_to_trip', {
      city: props.slug,
      place_city: String(place.poolSlug || ''),
      card_type: cardType,
      is_weekly: weeklyPickIds.value.has(place.id)
    })
  }
  savePocket()
}
function removeFromPocket(placeId: string) {
  pickedIds.value = pickedIds.value.filter((id) => id !== placeId)
  savePocket()
  if (pickedIds.value.length === 0) quickPlanOpen.value = false
}
function clearPocket() {
  pickedIds.value = []
  savePocket()
  quickPlanOpen.value = false
}

const pocketPreviewNames = computed(() => {
  const names = pickedPlaces.value.slice(0, 2).map((p) => poolDisplayName(p))
  if (pickedPlaces.value.length > 2) return `${names.join('、')} 等 ${pickedPlaces.value.length} 家`
  return names.join('、')
})

function handleQuickGenerate(payload: { days: number; target: 'planner' | 'handbook' }) {
  if (quickGenerating.value || !pickedPlaces.value.length) return
  quickGenerating.value = true
  try {
    const state = generateTripFromPoolPocket({
      slug: props.slug,
      cityName: city.value?.cityName || props.slug,
      pickedPlaces: pickedPlaces.value,
      days: payload.days
    })
    rememberGeneration(state)
    const token = encodePlannerSharePayload(state)
    trackEvent('quick_generate_trip', {
      mode: 'pool_pocket',
      city: props.slug,
      days: payload.days,
      wishlist_count: pickedPlaces.value.length,
      target: payload.target
    })
    quickPlanOpen.value = false
    const dest = payload.target === 'handbook'
      ? `/trip/${state.id}?data=${token}`
      : `/planner/${state.id}?data=${token}&step=3`
    void navigateTo(dest)
  } finally {
    quickGenerating.value = false
  }
}

function addPocketToExistingTrip(tripId: string) {
  const first = pickedPlaces.value[0]
  quickPlanOpen.value = false
  if (!first) return
  void navigateTo(`/planner/${tripId}?addPlace=${encodeURIComponent(first.id)}&step=3`)
}

watch(
  () => props.slug,
  (slug) => {
    loadPocket(slug)
  }
)

// 篩選狀態進網址（kind／sub／tag／area／q／sort），分享連結與既有海巡連結完全相容
const kind = ref<PoolKind>(parsePoolKind(route.query.kind))
const subKind = ref<PoolSubKind>(parsePoolSubKind(route.query.sub))
const sceneTag = ref<PoolSceneTagSlug>(parsePoolSceneTag(route.query.tag))
const regions = poolRegionsFor(props.slug)
function parseRegion(raw: unknown): string {
  const v = Array.isArray(raw) ? raw[0] : raw
  return typeof v === 'string' && regions.some((r) => r.id === v) ? v : 'all'
}
const region = ref(parseRegion(route.query.area))
const query = ref(readSearchQuery(route.query))
const newestFirst = ref(route.query.sort === 'checked')
const submitOpen = ref(false)

interface ApprovedSubmission {
  id: string
  citySlug: string
  cityName: string
  name: string
  kind: 'meal' | 'snack' | 'spot'
  station: string
  mapUrl: string
  reason: string
  authorName: string
  photoDataUrl?: string
  createdAt: string
}
const approvedSubmissions = ref<ApprovedSubmission[]>([])
const expandedSubmissionPhotoId = ref('')
const visibleSubmissions = computed(() => {
  const q = query.value.trim().toLowerCase()
  return approvedSubmissions.value.filter((item) => {
    if (kind.value !== 'all' && item.kind !== kind.value) return false
    if (sceneTag.value) return false
    if (q) {
      const hay = `${item.name} ${item.station} ${item.reason} ${item.authorName}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
})
const SUBMISSION_KIND_LABEL: Record<'meal' | 'snack' | 'spot', string> = {
  meal: '正餐',
  snack: '點心咖啡',
  spot: '景點'
}
function threadsProfileUrl(authorName: string): string | null {
  if (!(authorName || '').trim()) return null
  return resolveAuthorThreadsUrl(authorName)
}

const filterQuery = computed(() => ({
  ...(kind.value !== 'all' ? { kind: kind.value } : {}),
  ...(subKind.value && (kind.value === 'meal' || kind.value === 'snack') ? { sub: subKind.value } : {}),
  ...(sceneTag.value ? { tag: sceneTag.value } : {}),
  ...(region.value !== 'all' ? { area: region.value } : {}),
  ...buildAsciiSearchQuery(query.value),
  ...(newestFirst.value ? { sort: 'checked' } : {})
}))

watch(filterQuery, (q) => {
  const current = { ...route.query }
  const same =
    (current.kind || undefined) === q.kind &&
    (current.sub || undefined) === q.sub &&
    (current.tag || undefined) === q.tag &&
    (current.area || undefined) === q.area &&
    (current.q || undefined) === q.q &&
    (current.sq || undefined) === q.sq &&
    (current.sort || undefined) === q.sort
  if (!same) router.replace({ query: q })
})
watch(
  () => route.query,
  (q) => {
    kind.value = parsePoolKind(q.kind)
    subKind.value = parsePoolSubKind(q.sub)
    sceneTag.value = parsePoolSceneTag(q.tag)
    region.value = parseRegion(q.area)
    const nextQuery = readSearchQuery(q)
    if (nextQuery !== query.value.trim()) query.value = nextQuery
    newestFirst.value = q.sort === 'checked'
  }
)

// 是否處於「精選」預設落地狀態（無分類、無細項、無場景標籤、無搜尋、無地區篩選）
const isFeaturedLanding = computed(
  () =>
    kind.value === 'all' &&
    !subKind.value &&
    !sceneTag.value &&
    region.value === 'all' &&
    !query.value.trim()
)

const rows = computed(() => {
  const base = filterPool(ALL_PLACES, {
    slug: props.slug,
    kind: kind.value,
    subKind: subKind.value,
    sceneTag: sceneTag.value,
    region: region.value,
    query: query.value,
    newestFirst: newestFirst.value
  })
  // 分類／場景落地（例如 ?kind=meal）且非搜尋／最新排序時：本週精選裡符合的置頂
  if (!isFeaturedLanding.value && !query.value.trim() && !newestFirst.value && weeklyPickIds.value.size > 0) {
    const featured: PoolPlace[] = []
    const rest: PoolPlace[] = []
    for (const p of base) {
      if (weeklyPickIds.value.has(p.id)) featured.push(p)
      else rest.push(p)
    }
    return [...featured, ...rest]
  }
  return base
})

// 搜尋時不分段；已有地區定義的城市（東京、京阪神、北海道等）直接照地區分組，
// 不再用近郊半徑重複拆第二次（避免山中湖／御殿場超出河口湖 12km 圓半徑，畫面上出現兩個「富士山・河口湖」）。
// 沒定義地區分組的城市（如釜山、濟州島）才用 splitPoolByArea 拆市區與近郊。
const splitAreas = computed(() =>
  query.value.trim() || regions.length > 0
    ? { city: rows.value, areas: [] as Array<{ label: string; rows: PoolPlace[] }> }
    : splitPoolByArea(rows.value)
)

const cityRegionGroups = computed(() => {
  // 已選單一地區或搜尋時不再重複顯示地區分組標題
  if (query.value.trim() || region.value !== 'all') {
    return splitAreas.value.city.length
      ? [{ id: 'filtered', label: '', rows: splitAreas.value.city }]
      : []
  }
  return groupPoolByRegion(splitAreas.value.city, props.slug, { keepOrder: newestFirst.value })
})

// 膠囊數字與點下去看到的數量一致（搜尋詞與料理細項一併套用，避免「有數字沒店家」）
const kindCounts = computed(() => poolKindCounts(ALL_PLACES, props.slug, region.value, query.value))
const sceneTagCounts = computed(() => poolSceneTagCounts(ALL_PLACES, props.slug, region.value, query.value))
const regionCounts = computed(() =>
  poolRegionCounts(ALL_PLACES, props.slug, kind.value, sceneTag.value, subKind.value, query.value)
)
// 數量為 0 的地區膠囊直接隱藏，不留停用的死按鈕（但若目前正選中該地區則保留以便取消）
const visibleRegions = computed(() => regions.filter((r) => (regionCounts.value[r.id] || 0) > 0 || region.value === r.id))
// 點選正餐／點心咖啡時才展開料理細項（平常顯示 ≥2 家；搜尋中顯示 ≥1 家）
const subKindOptions = computed(() =>
  sceneTag.value ? [] : poolSubKindOptions(ALL_PLACES, props.slug, kind.value, region.value, query.value, subKind.value)
)

type TopPill =
  | { key: string; type: 'kind'; id: PoolKind; label: string; count: number }
  | { key: string; type: 'tag'; id: Exclude<PoolSceneTagSlug, ''>; label: string; count: number }

// 膠囊順序：全部／正餐／點心咖啡／一人友善／景點，其餘場景標籤接在後面橫滑
const topPills = computed<TopPill[]>(() => [
  { key: 'kind:all', type: 'kind', id: 'all', label: '全部', count: kindCounts.value.all },
  { key: 'kind:meal', type: 'kind', id: 'meal', label: '正餐', count: kindCounts.value.meal },
  { key: 'kind:snack', type: 'kind', id: 'snack', label: '點心咖啡', count: kindCounts.value.snack },
  { key: 'tag:solo', type: 'tag', id: 'solo', label: '一人友善', count: sceneTagCounts.value.solo },
  { key: 'kind:spot', type: 'kind', id: 'spot', label: '景點', count: kindCounts.value.spot },
  { key: 'tag:indoor', type: 'tag', id: 'indoor', label: '雨天室內', count: sceneTagCounts.value.indoor },
  { key: 'tag:senior', type: 'tag', id: 'senior', label: '長輩好走', count: sceneTagCounts.value.senior },
  { key: 'tag:stroller', type: 'tag', id: 'stroller', label: '推車友善', count: sceneTagCounts.value.stroller }
])

function isPillActive(pill: TopPill): boolean {
  if (pill.type === 'kind') {
    if (pill.id === 'all') return kind.value === 'all' && !sceneTag.value
    return kind.value === pill.id && !sceneTag.value
  }
  return sceneTag.value === pill.id
}

function scrollTop() {
  if (import.meta.client) window.scrollTo({ top: 0, behavior: 'smooth' })
}

function selectTopPill(pill: TopPill) {
  subKind.value = ''
  if (pill.type === 'kind') {
    kind.value = pill.id
    sceneTag.value = ''
  } else {
    kind.value = 'all'
    sceneTag.value = sceneTag.value === pill.id ? '' : pill.id
  }
  scrollTop()
}

function selectSubKind(id: PoolSubKind) {
  subKind.value = subKind.value === id ? '' : id
}

function setRegion(id: string) {
  if (region.value === id) return
  region.value = id
  subKind.value = ''
  scrollTop()
}

function expandWeekly() {
  weeklyExpanded.value = true
  trackEvent('pool_weekly_expand', {
    city: props.slug,
    week: weekKey.value,
    count: weeklyPicks.value.length
  })
}

function slimBadgeFor(place: PoolPlace): string | undefined {
  if (!weeklyPickIds.value.has(place.id)) return undefined
  return isFeaturedLanding.value ? '本週精選' : '脆友推薦'
}

const bottomCtaHref = '/?import=1&utm_source=pool&utm_medium=internal&utm_campaign=weekly_picks'
function onBottomCtaClick() {
  trackEvent('pool_bottom_cta_click', {
    city: props.slug,
    week: weekKey.value
  })
}

onMounted(() => {
  loadPocket(props.slug)
  document.documentElement.style.setProperty('--floating-copy-h', '64px')
  if (isFeaturedLanding.value && weeklyPicks.value.length > 0) {
    trackEvent('pool_weekly_view', {
      city: props.slug,
      week: weekKey.value,
      count: weeklyPicks.value.length
    })
  }
  // 讀取已審核通過的旅人投稿，豐富這個城市的口袋名單
  $fetch<{ items?: ApprovedSubmission[] }>(`/api/pool-submissions?city=${encodeURIComponent(props.slug)}`)
    .then((res) => {
      if (Array.isArray(res?.items)) approvedSubmissions.value = res.items
    })
    .catch(() => {})
})
onBeforeUnmount(() => {
  document.documentElement.style.removeProperty('--floating-copy-h')
})
</script>

<template>
  <div class="pb-6">
    <!-- 標題列 + 我要投稿入口（手機版把地點數/排序與投稿按鈕排同行，省掉一整行高度） -->
    <div class="mt-0.5 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-3 sm:gap-y-2">
      <h1 class="text-page font-bold text-[#3D2C24]">{{ props.title }}</h1>
      <div class="flex items-center justify-between gap-2 sm:flex-1">
        <p v-if="city" class="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-label text-[#736862]">
          <span>
            <span class="font-mono-num font-medium text-[#3D2C24]">{{ rows.length }}</span> 個地點
            <template v-if="rows.length !== city.total">（共 {{ city.total }}）</template>
          </span>
          <span aria-hidden="true">・</span>
          <button
            type="button"
            :aria-pressed="newestFirst"
            class="inline-flex items-center gap-1 underline-offset-2 transition-colors hover:underline"
            :class="newestFirst ? 'font-medium text-[#4A6B5D]' : 'text-[#A89C90]'"
            @click="newestFirst = !newestFirst"
          >
            {{ newestFirst ? '最新加入' : '照地區排' }}
            <span aria-hidden="true">⇅</span>
          </button>
        </p>
        <button
          type="button"
          class="btn-line doodle-press h-8 shrink-0 gap-1 px-2.5 text-mini font-semibold sm:ml-auto sm:h-9 sm:gap-1.5 sm:px-3.5 sm:text-label"
          @click="submitOpen = true"
        >
          <AppIcon name="pencil" :size="16" />
          <span class="sm:hidden">推愛店</span>
          <span class="hidden sm:inline">推一間私藏愛店</span>
        </button>
      </div>
    </div>

    <!-- 搜尋框 + 地區／主要車站下拉選單（手機與桌機都排同行，省掉一排高度） -->
    <div class="mt-2.5 flex items-center gap-2">
      <div class="relative min-w-0 flex-1">
        <label class="sr-only" for="pool-search">搜尋景點餐廳</label>
        <input
          id="pool-search"
          v-model="query"
          type="search"
          aria-label="搜尋景點餐廳"
          placeholder="搜店名、站名、料理"
          class="h-10 w-full rounded-full border-[1.5px] border-[#DDD3C4] bg-white px-3.5 text-body text-[#3D2C24] focus:border-[#3D2C24] focus:outline-none sm:px-4"
        >
      </div>

      <div v-if="visibleRegions.length" class="relative w-[134px] shrink-0 sm:w-56">
        <label class="sr-only" for="pool-region-select">篩選地區或主要車站</label>
        <svg class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4A6B5D] sm:left-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 21s-7-5.7-7-11a7 7 0 1 1 14 0c0 5.3-7 11-7 11Z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
        <select
          id="pool-region-select"
          :value="region"
          aria-label="篩選地區或主要車站"
          class="h-10 w-full cursor-pointer appearance-none rounded-full border-[1.5px] border-[#3D2C24] bg-[#F6F1E7] pl-8 pr-7 text-body font-semibold text-[#3D2C24] focus:outline-none sm:pl-9 sm:pr-9 sm:text-label"
          @change="setRegion(($event.target as HTMLSelectElement).value)"
        >
          <option value="all">全部地區（{{ regionCounts.all }}）</option>
          <option v-for="r in visibleRegions" :key="r.id" :value="r.id">
            {{ r.label }}（{{ regionCounts[r.id] }}）
          </option>
        </select>
        <svg class="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3D2C24] sm:right-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
    </div>

    <!-- 分類與場景膠囊（只黏這一排，高度對齊頁首 110px / 118px / 73px 留乾淨上距） -->
    <div class="sticky top-[110px] z-20 -mx-5 mt-2 border-b border-[#EDE6DA] bg-[#FAF8F3] px-5 py-2 sm:top-[118px] sm:-mx-8 sm:px-8 sm:py-2.5 md:top-[73px]">
      <div
        role="radiogroup"
        aria-label="景點餐廳分類與情境"
        class="flex gap-2 overflow-x-auto no-scrollbar sm:flex-wrap"
      >
        <button
          v-for="pill in topPills"
          :key="pill.key"
          type="button"
          role="radio"
          :aria-checked="isPillActive(pill)"
          :disabled="pill.key !== 'kind:all' && pill.count === 0"
          class="chip-filter disabled:opacity-40"
          :class="isPillActive(pill) ? 'chip-filter-active' : ''"
          @click="selectTopPill(pill)"
        >
          {{ pill.label }}
          <span class="font-mono-num text-mini" :class="isPillActive(pill) ? 'text-[#4A6B5D]' : 'text-[#736862]'">
            {{ pill.count }}
          </span>
        </button>
      </div>

      <!-- 第二排料理細項：只有點進「正餐」或「點心咖啡」且有 ≥2 家店時才展開，平常不佔首屏 -->
      <div
        v-if="subKindOptions.length"
        role="radiogroup"
        aria-label="料理細項"
        class="mt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap"
      >
        <span class="shrink-0 text-mini font-semibold text-[#736862]">細項：</span>
        <button
          type="button"
          role="radio"
          :aria-checked="!subKind"
          class="inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-3 text-mini font-semibold transition-colors"
          :class="!subKind ? 'bg-[#3D2C24] text-[#FAF8F3]' : 'bg-[#F2EFE9] text-[#54473F] hover:bg-[#E7E0D4]'"
          @click="subKind = ''"
        >
          全部{{ kind === 'meal' ? '正餐' : '點心咖啡' }}
        </button>
        <button
          v-for="opt in subKindOptions"
          :key="opt.id"
          type="button"
          role="radio"
          :aria-checked="subKind === opt.id"
          class="inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-3 text-mini font-semibold transition-colors"
          :class="subKind === opt.id ? 'bg-[#3D2C24] text-[#FAF8F3]' : 'bg-[#F2EFE9] text-[#54473F] hover:bg-[#E7E0D4]'"
          @click="selectSubKind(opt.id)"
        >
          <span>{{ opt.label }}</span>
          <span class="font-mono-num opacity-75">{{ opt.count }}</span>
        </button>
      </div>
    </div>

    <!-- 地區膠囊：不在精選首屏跟分類擠成兩排；切分類或捲到地區清單才需要篩地區（0 筆的地區不顯示） -->
    <div
      v-if="visibleRegions.length && !isFeaturedLanding"
      role="radiogroup"
      aria-label="地區"
      class="mt-2.5 flex gap-2 overflow-x-auto no-scrollbar sm:flex-wrap"
    >
      <button
        v-for="r in [{ id: 'all', label: '全部地區' }, ...visibleRegions]"
        :key="r.id"
        type="button"
        role="radio"
        :aria-checked="region === r.id"
        class="chip-filter"
        :class="region === r.id ? 'chip-filter-active' : ''"
        @click="setRegion(r.id)"
      >
        {{ r.label }}
        <span class="font-mono-num text-mini" :class="region === r.id ? 'text-[#4A6B5D]' : 'text-[#736862]'">
          {{ regionCounts[r.id] }}
        </span>
      </button>
    </div>

    <!-- 本週脆友推薦（只在精選狀態、無搜尋、無地區篩選時出現；無副標、無日期句） -->
    <section
      v-if="isFeaturedLanding && weeklyPicks.length > 0"
      class="mt-3"
      data-testid="pool-weekly-section"
    >
      <div class="flex items-baseline justify-between gap-3">
        <h2 class="text-section font-bold text-[#3D2C24]">本週脆友推薦</h2>
        <span class="font-mono-num text-label text-[#736862]">{{ weeklyPicks.length }} 個</span>
      </div>

      <div class="mt-2.5 grid grid-cols-1 items-stretch gap-4 md:grid-cols-2">
        <PoolFeaturedCard
          v-for="p in visibleWeeklyPicks"
          :key="`weekly-${p.id}`"
          :place="p"
          :picked="pickedIdSet.has(p.id)"
          @add="(pl) => togglePocket(pl, 'featured')"
        />
      </div>

      <div v-if="!weeklyExpanded && weeklyPicks.length > INITIAL_FEATURED_COUNT" class="mt-4 text-center">
        <button
          type="button"
          data-testid="pool-weekly-expand"
          class="btn-line h-10 px-6 text-label font-semibold"
          @click="expandWeekly"
        >
          看全部 {{ weeklyPicks.length }} 個精選
        </button>
      </div>
    </section>

    <!-- 全部地點・照地區找（瘦卡快速掃；已審核通過的旅人推薦直接併入同一清單，不再另開重複區塊） -->
    <template v-if="rows.length || visibleSubmissions.length">
      <div v-if="isFeaturedLanding" class="mt-8 flex items-baseline justify-between gap-3">
        <h2 class="text-section font-bold text-[#3D2C24]">
          {{ regions.length ? '全部地點・照地區找' : '全部地點' }}
        </h2>
        <span class="font-mono-num text-label text-[#736862]">{{ rows.length + visibleSubmissions.length }} 個</span>
      </div>

      <!-- 精選頁的地區快速篩選放「全部地點・照地區找」標題下方，不搶首屏（0 筆的地區不顯示） -->
      <div
        v-if="visibleRegions.length && isFeaturedLanding"
        role="radiogroup"
        aria-label="地區"
        class="mt-2.5 flex gap-2 overflow-x-auto no-scrollbar sm:flex-wrap"
      >
        <button
          v-for="r in [{ id: 'all', label: '全部地區' }, ...visibleRegions]"
          :key="r.id"
          type="button"
          role="radio"
          :aria-checked="region === r.id"
          class="chip-filter"
          :class="region === r.id ? 'chip-filter-active' : ''"
          @click="setRegion(r.id)"
        >
          {{ r.label }}
          <span class="font-mono-num text-mini" :class="region === r.id ? 'text-[#4A6B5D]' : 'text-[#736862]'">
            {{ regionCounts[r.id] }}
          </span>
        </button>
      </div>

      <!-- 最新收錄的旅人推薦（直接併在全部地點清單前排，無需另開重複大標） -->
      <div v-if="visibleSubmissions.length && region === 'all'" class="mt-4 grid grid-cols-1 items-start gap-2.5 md:grid-cols-2">
        <article
          v-for="sub in visibleSubmissions"
          :key="sub.id"
          class="doodle-card-sm overflow-hidden px-3.5 py-3"
        >
          <div class="flex items-start gap-3">
            <!-- 有實景照時與內建瘦卡一樣固定正方形置中裁切（直照橫照都不變形），點開可看原比例全圖 -->
            <button
              v-if="sub.photoDataUrl"
              type="button"
              class="relative aspect-square h-14 w-14 shrink-0 overflow-hidden rounded-xl border-[1.5px] border-[#3D2C24] bg-[#F2EFE9]"
              :aria-expanded="expandedSubmissionPhotoId === sub.id"
              :aria-label="`展開「${sub.name}」實景照片`"
              @click="expandedSubmissionPhotoId = expandedSubmissionPhotoId === sub.id ? '' : sub.id"
            >
              <img
                :src="sub.photoDataUrl"
                :alt="`${sub.name}照片`"
                loading="lazy"
                class="h-full w-full object-cover object-center"
              >
            </button>
            <div class="min-w-0 flex-1">
              <div class="flex items-start justify-between gap-2">
                <h3 class="text-label font-bold text-[#3D2C24]">{{ sub.name }}</h3>
                <span class="shrink-0 rounded-full border border-[#5E806C] bg-[#DCEFE0] px-2 py-px text-mini font-bold text-[#3D2C24]">
                  {{ SUBMISSION_KIND_LABEL[sub.kind] }}
                </span>
              </div>
              <p class="mt-1 text-desc text-[#54473F]">{{ sub.reason }}</p>
              <div class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-mini text-[#736862]">
                <span v-if="sub.station" class="inline-flex items-center gap-0.5 font-medium text-[#3D2C24]">
                  <svg class="h-3 w-3 shrink-0 text-[#4A6B5D]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 21s-7-5.7-7-11a7 7 0 1 1 14 0c0 5.3-7 11-7 11Z" />
                    <circle cx="12" cy="10" r="2.5" />
                  </svg>
                  <span>{{ sub.station }}</span>
                </span>
                <a
                  v-if="sub.mapUrl"
                  :href="sub.mapUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="font-semibold text-[#4A6B5D] hover:underline"
                >
                  Google Maps ↗
                </a>
                <a
                  v-if="sub.authorName && threadsProfileUrl(sub.authorName)"
                  :href="threadsProfileUrl(sub.authorName)!"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="ml-auto inline-flex items-center gap-0.5 rounded-full bg-[#F6F1E7] px-2.5 py-0.5 font-semibold text-[#3D2C24] hover:bg-[#EDE4D3]"
                >
                  由 {{ sub.authorName }} 推薦 ↗
                </a>
                <span
                  v-else-if="sub.authorName"
                  class="ml-auto inline-flex items-center rounded-full bg-[#F6F1E7] px-2.5 py-0.5 font-medium text-[#54473F]"
                >
                  由 {{ sub.authorName }} 推薦
                </span>
              </div>
            </div>
          </div>
          <!-- 點縮圖原地展開完整原比例照片（直照橫照都不切頭） -->
          <div
            v-if="sub.photoDataUrl && expandedSubmissionPhotoId === sub.id"
            class="mt-3 overflow-hidden rounded-xl border border-[#EDE6DA] bg-[#FAF8F3] p-1.5"
          >
            <img
              :src="sub.photoDataUrl"
              :alt="`${sub.name}完整照片`"
              class="mx-auto max-h-64 w-full rounded-lg object-contain"
            >
          </div>
        </article>
      </div>

      <!-- 市區（依地區分組；無地區定義的城市整城一組） -->
      <div v-if="cityRegionGroups.length" class="mt-4 space-y-6">
        <section v-for="group in cityRegionGroups" :key="group.id">
          <div v-if="group.label" class="mb-2.5 flex items-baseline justify-between gap-2">
            <h3 class="text-card font-bold text-[#3D2C24]">{{ group.label }}</h3>
            <span class="font-mono-num text-mini text-[#736862]">{{ group.rows.length }} 個</span>
          </div>
          <div class="grid grid-cols-1 items-start gap-2.5 md:grid-cols-2">
            <PoolSlimCard
              v-for="p in group.rows"
              :key="p.id"
              :place="p"
              :weekly-badge="slimBadgeFor(p)"
              :picked="pickedIdSet.has(p.id)"
              @add="(pl) => togglePocket(pl, 'slim')"
            />
          </div>
        </section>
      </div>

      <!-- 近郊：要跑出市區排一整天，跟市區分開 -->
      <section v-for="area in splitAreas.areas" :key="area.label" class="mt-8">
        <div class="mb-2.5 flex items-baseline justify-between gap-2">
          <h3 class="text-card font-bold text-[#3D2C24]">{{ area.label }}</h3>
          <span class="font-mono-num text-mini text-[#736862]">{{ area.rows.length }} 個</span>
        </div>
        <div class="grid grid-cols-1 items-start gap-2.5 md:grid-cols-2">
          <PoolSlimCard
            v-for="p in area.rows"
            :key="p.id"
            :place="p"
            :weekly-badge="slimBadgeFor(p)"
            :picked="pickedIdSet.has(p.id)"
            @add="(pl) => togglePocket(pl, 'slim')"
          />
        </div>
      </section>

      <!-- 清單滑完後的輕量推坑提示卡（最想補一間的時機點） -->
      <div class="mt-8 flex flex-col items-start justify-between gap-3 rounded-[20px] border border-dashed border-[#D9CFC0] bg-[#F6F1E7]/70 px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <p class="text-label font-bold text-[#3D2C24]">
            漏掉你心目中的{{ city?.cityName || '' }}第一名了嗎？
          </p>
          <p class="mt-0.5 text-mini text-[#736862]">
            免登入 30 秒推一間，確認上架後會掛上你的 @Threads 帳號，幫下個旅人不踩雷。
          </p>
        </div>
        <button
          type="button"
          class="btn-line doodle-press inline-flex h-9 shrink-0 items-center gap-1.5 px-4 text-label font-semibold"
          @click="submitOpen = true"
        >
          <AppIcon name="pencil" :size="16" />
          <span>推一間私藏愛店</span>
        </button>
      </div>

      <!-- 全頁最底部淡淡放 1 張行前準備卡，不插在餐廳中間打斷瀏覽 -->
      <PoolBottomPrepCard
        v-if="city"
        :slug="props.slug"
        :city-name="city.cityName"
        :country="city.country"
      />
    </template>
    <div
      v-else
      class="mt-10 rounded-[20px] border border-dashed border-[#D9CFC0] bg-[#F6F1E7]/60 px-5 py-8 text-center"
    >
      <p class="text-desc text-[#736862]">這個城市沒有符合的景點餐廳，換個地區或關鍵字試試。</p>
      <button
        type="button"
        class="btn-line doodle-press mt-3 inline-flex h-9 items-center gap-1.5 px-4 text-label font-semibold"
        @click="submitOpen = true"
      >
        <AppIcon name="pencil" :size="16" />
        <span>沒看到你的愛店？推一間私藏愛店</span>
      </button>
    </div>

    <!-- 底部互動口袋列：已勾選店家時一鍵排順路行程；未勾選時保留原本導流按鈕 -->
    <div class="sticky bottom-0 z-20 -mx-5 mt-8 border-t border-[#3D2C24]/20 bg-[#FAF8F3]/95 px-5 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-8 sm:px-8">
      <div v-if="pickedPlaces.length > 0" class="mx-auto flex max-w-5xl items-center justify-between gap-3">
        <button
          type="button"
          class="min-w-0 flex-1 text-left"
          @click="quickPlanOpen = true"
        >
          <span class="inline-flex items-center gap-1.5 text-label font-bold text-[#3D2C24]">
            <span class="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#5E806C] px-1.5 font-mono-num text-mini font-bold text-white">
              {{ pickedPlaces.length }}
            </span>
            <span>已放口袋</span>
          </span>
          <span class="block truncate text-mini text-[#736862]">
            {{ pocketPreviewNames }}
          </span>
        </button>
        <button
          type="button"
          data-testid="pool-pocket-generate"
          class="btn-ink doodle-press h-10 shrink-0 px-4 text-label"
          @click="quickPlanOpen = true"
        >
          排成順路行程 →
        </button>
      </div>
      <div v-else class="mx-auto flex max-w-5xl justify-center">
        <NuxtLink
          :to="bottomCtaHref"
          data-testid="pool-bottom-cta"
          class="btn-ink doodle-press h-10 w-full max-w-md px-5 text-label"
          @click="onBottomCtaClick"
        >
          挑好了？把想吃的丟進來排順 →
        </NuxtLink>
      </div>
    </div>

    <PoolQuickPlanSheet
      :open="quickPlanOpen"
      :slug="props.slug"
      :city-name="city?.cityName || props.slug"
      :picked-places="pickedPlaces"
      :generating="quickGenerating"
      @close="quickPlanOpen = false"
      @remove="removeFromPocket"
      @clear="clearPocket"
      @generate="handleQuickGenerate"
      @add-to-existing="addPocketToExistingTrip"
    />

    <PoolSubmitSheet
      :open="submitOpen"
      :city-slug="props.slug"
      :city-name="city?.cityName || props.slug"
      @close="submitOpen = false"
    />
  </div>
</template>
