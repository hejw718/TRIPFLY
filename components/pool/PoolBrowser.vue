<script setup lang="ts">
import { ref } from 'vue'
import PoolAddToTripSheet from '~/components/pool/PoolAddToTripSheet.vue'
import PoolPlaceCard from '~/components/pool/PoolPlaceCard.vue'
import {
  allPoolPlaces,
  filterPool,
  parsePoolKind,
  poolCities,
  poolKindCounts,
  poolRegionCounts,
  poolRegionsFor,
  splitPoolByArea,
  type PoolKind,
  type PoolPlace
} from '~/utils/poolBrowse'

const props = defineProps<{ slug: string; title: string }>()
const { trackEvent } = useAnalytics()

// 「加進我的行程」：行程清單在 localStorage，所以選完行程才導過去，
// 由規劃器的 ?addPlace= 決定放哪天、插哪個位置（跟口袋清單同一套邏輯）。
const addingPlace = ref<{ id: string; name: string; cityId: string } | null>(null)
function startAdd(place: PoolPlace) {
  addingPlace.value = { id: place.id, name: place.name, cityId: String(place.cityId || '') }
}
function pickTripForPlace(tripId: string) {
  const place = addingPlace.value
  addingPlace.value = null
  if (!place) return
  trackEvent('pool_add_to_trip', { city: props.slug, place_city: place.cityId })
  void navigateTo(`/planner/${tripId}?addPlace=${encodeURIComponent(place.id)}&step=3`)
}

const route = useRoute()
const router = useRouter()
const ALL_PLACES = allPoolPlaces()
const cities = poolCities(ALL_PLACES)
const city = computed(() => cities.find((c) => c.slug === props.slug))

// 篩選狀態進網址（kind／q／sort），分享連結與上一頁都能還原；
// 城市切換走 /pool/[city] 路由本身，天然進歷史紀錄
const kind = ref<PoolKind>(parsePoolKind(route.query.kind))
// 地區篩選（京阪神分大阪／京都／神戶・有馬…）：沒分區的城市 regions 是空的，膠囊列不出現
const regions = poolRegionsFor(props.slug)
function parseRegion(raw: unknown): string {
  const v = Array.isArray(raw) ? raw[0] : raw
  return typeof v === 'string' && regions.some((r) => r.id === v) ? v : 'all'
}
const region = ref(parseRegion(route.query.area))
const query = ref(typeof route.query.q === 'string' ? route.query.q : '')
// 預設用清單本身的順序。依查證日期排是給在意資料新舊的人看的，不是旅人第一眼要的
const newestFirst = ref(route.query.sort === 'checked')

const filterQuery = computed(() => ({
  ...(kind.value !== 'all' ? { kind: kind.value } : {}),
  ...(region.value !== 'all' ? { area: region.value } : {}),
  ...(query.value.trim() ? { q: query.value.trim() } : {}),
  ...(newestFirst.value ? { sort: 'checked' } : {})
}))

watch(filterQuery, (q) => {
  const current = { ...route.query }
  const same =
    (current.kind || undefined) === q.kind &&
    (current.area || undefined) === q.area &&
    (current.q || undefined) === q.q &&
    (current.sort || undefined) === q.sort
  if (!same) router.replace({ query: q })
})
watch(
  () => route.query,
  (q) => {
    kind.value = parsePoolKind(q.kind)
    region.value = parseRegion(q.area)
    query.value = typeof q.q === 'string' ? q.q : ''
    newestFirst.value = q.sort === 'checked'
  }
)

const rows = computed(() =>
  filterPool(ALL_PLACES, {
    slug: props.slug,
    kind: kind.value,
    region: region.value,
    query: query.value,
    newestFirst: newestFirst.value
  })
)

// 搜尋時不分段：使用者要的是命中，不是分類。
const grouped = computed(() =>
  query.value.trim() ? { city: rows.value, areas: [] as Array<{ label: string; rows: PoolPlace[] }> } : splitPoolByArea(rows.value)
)

// 膠囊上的數字跟點下去看到的一致：分類數字先套地區、地區數字先套分類
const kindCounts = computed(() => poolKindCounts(ALL_PLACES, props.slug, region.value))
const regionCounts = computed(() => poolRegionCounts(ALL_PLACES, props.slug, kind.value))
const KINDS = [
  { id: 'all', label: '全部', icon: '' },
  { id: 'spot', label: '景點', icon: '◉' },
  { id: 'meal', label: '正餐', icon: '🍽' },
  { id: 'snack', label: '點心咖啡', icon: '☕' },
] as const

// 切換分類／地區回到頂部：篩選列是 sticky 的，人捲到清單中段切換時，
// 新清單從中段開始看會漏掉前面幾張；回到頂部從第一張看起
function scrollTop() {
  if (import.meta.client) window.scrollTo({ top: 0, behavior: 'smooth' })
}
function setKind(id: PoolKind) {
  if (kind.value === id) return
  kind.value = id
  scrollTop()
}
function setRegion(id: string) {
  if (region.value === id) return
  region.value = id
  scrollTop()
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h1 class="text-page font-bold text-[#1E3240]">{{ props.title }}</h1>
      <p v-if="city" class="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-label text-[#566C7C]">
        <span>
          <span class="font-mono-num font-medium text-[#1E3240]">{{ rows.length }}</span> 個地點
          <template v-if="rows.length !== city.total">（共 {{ city.total }}）</template>
        </span>
        <span aria-hidden="true">・</span>
        <!-- 查證日期是給在意資料新舊的人看的，不佔一組膠囊 -->
        <button
          type="button"
          :aria-pressed="newestFirst"
          class="inline-flex items-center gap-1 underline-offset-2 transition-colors hover:underline"
          :class="newestFirst ? 'font-medium text-[#4A6B5D]' : 'text-[#8FA4B3]'"
          @click="newestFirst = !newestFirst"
        >
          {{ newestFirst ? '依查證日期排序' : '依清單順序' }}
          <span aria-hidden="true">⇅</span>
        </button>
      </p>
    </div>

    <!-- 搜尋放第一順位：上百個的城市只有搜尋撐得住 -->
    <label class="sr-only" for="pool-search">搜尋景點餐廳</label>
    <input
      id="pool-search"
      v-model="query"
      type="search"
      aria-label="搜尋景點餐廳"
      placeholder="搜名稱、車站、料理、關鍵字"
      class="mt-4 h-11 w-full rounded-full border border-[#D7E1E8] bg-white px-5 text-body text-[#1E3240]"
    >

    <!-- 分類膠囊帶數字：橫向捲動，窄螢幕不換行擠成三排。
         sticky 貼在固定頁首正下方（手機頁首兩列約 99px、sm 107px、md 起只剩 logo 列 73px，
         top 各少 1px 讓篩選列上緣藏進頁首底下，不留卡片鑽過去的縫）；
         搜尋框不一起固定，捲下去只留分類切換。不透明底色蓋住滑過去的卡片。 -->
    <div class="sticky top-[98px] z-20 -mx-5 mt-3 bg-[#F4F7F9] px-5 py-2 sm:top-[106px] sm:-mx-8 sm:px-8 md:top-[72px]">
      <div
        role="radiogroup"
        aria-label="景點餐廳種類"
        class="flex gap-2 overflow-x-auto sm:flex-wrap"
      >
        <button
          v-for="k in KINDS"
          :key="k.id"
          type="button"
          role="radio"
          :aria-checked="kind === k.id"
          :disabled="k.id !== 'all' && kindCounts[k.id] === 0"
          class="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-label transition-colors disabled:opacity-40"
          :class="kind === k.id
            ? 'border-[#4A6B5D] bg-[#4A6B5D] text-white'
            : 'border-[#D7E1E8] bg-white text-[#1E3240] hover:border-[#7B91A1]'"
          @click="setKind(k.id)"
        >
          <span v-if="k.icon" aria-hidden="true">{{ k.icon }}</span>
          {{ k.label }}
          <span class="font-mono-num" :class="kind === k.id ? 'text-white/75' : 'text-[#8FA4B3]'">
            {{ kindCounts[k.id] }}
          </span>
        </button>
      </div>
      <!-- 地區膠囊：跟分類疊加（京都的正餐、神戶・有馬的景點），一樣橫滑不換行 -->
      <div
        v-if="regions.length"
        role="radiogroup"
        aria-label="地區"
        class="mt-2 flex gap-2 overflow-x-auto sm:flex-wrap"
      >
        <button
          v-for="r in [{ id: 'all', label: '全部地區' }, ...regions]"
          :key="r.id"
          type="button"
          role="radio"
          :aria-checked="region === r.id"
          :disabled="r.id !== 'all' && regionCounts[r.id] === 0"
          class="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-label transition-colors disabled:opacity-40"
          :class="region === r.id
            ? 'border-[#1E3240] bg-[#1E3240] text-white'
            : 'border-[#D7E1E8] bg-white text-[#1E3240] hover:border-[#7B91A1]'"
          @click="setRegion(r.id)"
        >
          {{ r.label }}
          <span class="font-mono-num" :class="region === r.id ? 'text-white/75' : 'text-[#8FA4B3]'">
            {{ regionCounts[r.id] }}
          </span>
        </button>
      </div>
    </div>

    <template v-if="rows.length">
      <!-- 市區 -->
      <div v-if="grouped.city.length" class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <PoolPlaceCard v-for="p in grouped.city" :key="p.id" :place="p" @add="startAdd" />
      </div>

      <!-- 近郊：要跑出市區排一整天，跟市區順路的站分開看 -->
      <section v-for="area in grouped.areas" :key="area.label" class="mt-8">
        <h2 class="text-section font-bold text-[#1E3240]">{{ area.label }}</h2>
        <p class="mt-1 text-label text-[#566C7C]">跑出市區・{{ area.rows.length }} 個，通常排一整天</p>
        <div class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <PoolPlaceCard v-for="p in area.rows" :key="p.id" :place="p" @add="startAdd" />
        </div>
      </section>
    </template>
    <p v-else class="mt-10 text-center text-desc text-[#8FA4B3]">這個城市沒有符合的景點餐廳，換個關鍵字試試。</p>

    <PoolAddToTripSheet
      :open="Boolean(addingPlace)"
      :place-name="addingPlace?.name || ''"
      :place-city-id="addingPlace?.cityId || ''"
      @close="addingPlace = null"
      @pick="pickTripForPlace"
    />
  </div>
</template>
