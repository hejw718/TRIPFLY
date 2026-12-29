<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import PoolAddToTripSheet from '~/components/pool/PoolAddToTripSheet.vue'
import PoolFeaturedCard from '~/components/pool/PoolFeaturedCard.vue'
import PoolSlimCard from '~/components/pool/PoolSlimCard.vue'
import {
  allPoolPlaces,
  filterPool,
  groupPoolByRegion,
  parsePoolKind,
  parsePoolSceneTag,
  poolCities,
  poolKindCounts,
  poolRegionCounts,
  poolRegionsFor,
  poolSceneTagCounts,
  splitPoolByArea,
  type PoolKind,
  type PoolPlace,
  type PoolSceneTagSlug
} from '~/utils/poolBrowse'
import { getTaipeiWeekTuesday, selectWeeklyPicks } from '~/utils/poolWeeklyPicks'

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

// 「加進我的行程」：區分精選大卡／瘦卡來源進 GA
const addingPlace = ref<{ id: string; name: string; cityId: string; cardType: 'featured' | 'slim' } | null>(null)
function startAdd(place: PoolPlace, cardType: 'featured' | 'slim') {
  addingPlace.value = {
    id: place.id,
    name: place.name,
    cityId: String(place.cityId || ''),
    cardType
  }
}
function pickTripForPlace(tripId: string) {
  const place = addingPlace.value
  addingPlace.value = null
  if (!place) return
  trackEvent('pool_add_to_trip', {
    city: props.slug,
    place_city: place.cityId,
    card_type: place.cardType,
    is_weekly: weeklyPickIds.value.has(place.id)
  })
  void navigateTo(`/planner/${tripId}?addPlace=${encodeURIComponent(place.id)}&step=3`)
}

// 篩選狀態進網址（kind／tag／area／q／sort），分享連結與既有海巡連結完全相容
const kind = ref<PoolKind>(parsePoolKind(route.query.kind))
const sceneTag = ref<PoolSceneTagSlug>(parsePoolSceneTag(route.query.tag))
const regions = poolRegionsFor(props.slug)
function parseRegion(raw: unknown): string {
  const v = Array.isArray(raw) ? raw[0] : raw
  return typeof v === 'string' && regions.some((r) => r.id === v) ? v : 'all'
}
const region = ref(parseRegion(route.query.area))
const query = ref(typeof route.query.q === 'string' ? route.query.q : '')
const newestFirst = ref(route.query.sort === 'checked')

const filterQuery = computed(() => ({
  ...(kind.value !== 'all' ? { kind: kind.value } : {}),
  ...(sceneTag.value ? { tag: sceneTag.value } : {}),
  ...(region.value !== 'all' ? { area: region.value } : {}),
  ...(query.value.trim() ? { q: query.value.trim() } : {}),
  ...(newestFirst.value ? { sort: 'checked' } : {})
}))

watch(filterQuery, (q) => {
  const current = { ...route.query }
  const same =
    (current.kind || undefined) === q.kind &&
    (current.tag || undefined) === q.tag &&
    (current.area || undefined) === q.area &&
    (current.q || undefined) === q.q &&
    (current.sort || undefined) === q.sort
  if (!same) router.replace({ query: q })
})
watch(
  () => route.query,
  (q) => {
    kind.value = parsePoolKind(q.kind)
    sceneTag.value = parsePoolSceneTag(q.tag)
    region.value = parseRegion(q.area)
    query.value = typeof q.q === 'string' ? q.q : ''
    newestFirst.value = q.sort === 'checked'
  }
)

// 是否處於「精選」預設落地狀態（無分類、無場景標籤、無搜尋、無地區篩選）
const isFeaturedLanding = computed(
  () =>
    kind.value === 'all' &&
    !sceneTag.value &&
    region.value === 'all' &&
    !query.value.trim()
)

const rows = computed(() => {
  const base = filterPool(ALL_PLACES, {
    slug: props.slug,
    kind: kind.value,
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

// 膠囊數字與點下去看到的數量一致
const kindCounts = computed(() => poolKindCounts(ALL_PLACES, props.slug, region.value))
const sceneTagCounts = computed(() => poolSceneTagCounts(ALL_PLACES, props.slug, region.value))
const regionCounts = computed(() => poolRegionCounts(ALL_PLACES, props.slug, kind.value, sceneTag.value))
// 數量為 0 的地區膠囊直接隱藏，不留停用的死按鈕
const visibleRegions = computed(() => regions.filter((r) => (regionCounts.value[r.id] || 0) > 0))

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
  if (pill.type === 'kind') {
    kind.value = pill.id
    sceneTag.value = ''
  } else {
    kind.value = 'all'
    sceneTag.value = sceneTag.value === pill.id ? '' : pill.id
  }
  scrollTop()
}

function setRegion(id: string) {
  if (region.value === id) return
  region.value = id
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
  document.documentElement.style.setProperty('--floating-copy-h', '64px')
  if (isFeaturedLanding.value && weeklyPicks.value.length > 0) {
    trackEvent('pool_weekly_view', {
      city: props.slug,
      week: weekKey.value,
      count: weeklyPicks.value.length
    })
  }
})
onBeforeUnmount(() => {
  document.documentElement.style.removeProperty('--floating-copy-h')
})
</script>

<template>
  <div class="pb-6">
    <!-- 標題列：維持現況，不加副標 -->
    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h1 class="text-page font-bold text-[#3D2C24]">{{ props.title }}</h1>
      <p v-if="city" class="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-label text-[#736862]">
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
    </div>

    <!-- 搜尋框：乾淨細框，不跟頁首黑線打架 -->
    <label class="sr-only" for="pool-search">搜尋景點餐廳</label>
    <input
      id="pool-search"
      v-model="query"
      type="search"
      aria-label="搜尋景點餐廳"
      placeholder="搜名稱、車站、料理、關鍵字"
      class="mt-3 h-10 w-full rounded-full border-[1.5px] border-[#DDD3C4] bg-white px-4 text-body text-[#3D2C24] focus:border-[#3D2C24] focus:outline-none"
    >

    <!-- 分類與場景膠囊（只黏這一排，高度對齊手機頁首 108px 留乾淨上距） -->
    <div class="sticky top-[108px] z-20 -mx-5 mt-2.5 border-b border-[#EDE6DA] bg-[#FAF8F3] px-5 py-2.5 sm:top-[112px] sm:-mx-8 sm:px-8 md:top-[72px]">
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
      class="mt-4"
      data-testid="pool-weekly-section"
    >
      <div class="flex items-baseline justify-between gap-3">
        <h2 class="text-section font-bold text-[#3D2C24]">本週脆友推薦</h2>
        <span class="font-mono-num text-label text-[#736862]">{{ weeklyPicks.length }} 個</span>
      </div>

      <div class="mt-3 grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        <PoolFeaturedCard
          v-for="p in visibleWeeklyPicks"
          :key="`weekly-${p.id}`"
          :place="p"
          @add="(pl) => startAdd(pl, 'featured')"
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

    <!-- 全部地點・照地區找（瘦卡快速掃） -->
    <template v-if="rows.length">
      <div v-if="isFeaturedLanding" class="mt-8 flex items-baseline justify-between gap-3">
        <h2 class="text-section font-bold text-[#3D2C24]">
          {{ regions.length ? '全部地點・照地區找' : '全部地點' }}
        </h2>
        <span class="font-mono-num text-label text-[#736862]">{{ rows.length }} 個</span>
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
              @add="(pl) => startAdd(pl, 'slim')"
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
            @add="(pl) => startAdd(pl, 'slim')"
          />
        </div>
      </section>
    </template>
    <p v-else class="mt-10 text-center text-desc text-[#A89C90]">這個城市沒有符合的景點餐廳，換個關鍵字試試。</p>

    <!-- 底部導流列：改為 sticky bottom-0，滑到底自然隨容器結束露出頁尾，不蓋住最後一張卡與頁尾連結 -->
    <div class="sticky bottom-0 z-20 -mx-5 mt-8 border-t border-[#3D2C24]/20 bg-[#FAF8F3]/95 px-5 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-8 sm:px-8">
      <div class="mx-auto flex max-w-5xl justify-center">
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

    <PoolAddToTripSheet
      :open="Boolean(addingPlace)"
      :place-name="addingPlace?.name || ''"
      :place-city-id="addingPlace?.cityId || ''"
      @close="addingPlace = null"
      @pick="pickTripForPlace"
    />
  </div>
</template>
