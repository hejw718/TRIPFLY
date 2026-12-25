<script setup lang="ts">
import { ref } from 'vue'
import ChevronIcon from '~/components/ui/ChevronIcon.vue'
import PoolAddToTripSheet from '~/components/pool/PoolAddToTripSheet.vue'
import PoolPlaceCard from '~/components/pool/PoolPlaceCard.vue'
import {
  allPoolPlaces,
  filterPool,
  parsePoolKind,
  poolCities,
  splitPoolByArea,
  type PoolKind,
  type PoolPlace
} from '~/utils/poolBrowse'

const props = defineProps<{ slug: string }>()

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
const query = ref(typeof route.query.q === 'string' ? route.query.q : '')
const newestFirst = ref(route.query.sort !== 'pool')

const filterQuery = computed(() => ({
  ...(kind.value !== 'all' ? { kind: kind.value } : {}),
  ...(query.value.trim() ? { q: query.value.trim() } : {}),
  ...(!newestFirst.value ? { sort: 'pool' } : {})
}))

watch(filterQuery, (q) => {
  const current = { ...route.query }
  const same =
    (current.kind || undefined) === q.kind &&
    (current.q || undefined) === q.q &&
    (current.sort || undefined) === q.sort
  if (!same) router.replace({ query: q })
})
watch(
  () => route.query,
  (q) => {
    kind.value = parsePoolKind(q.kind)
    query.value = typeof q.q === 'string' ? q.q : ''
    newestFirst.value = q.sort !== 'pool'
  }
)

const rows = computed(() =>
  filterPool(ALL_PLACES, {
    slug: props.slug,
    kind: kind.value,
    query: query.value,
    newestFirst: newestFirst.value
  })
)

// 搜尋時不分段：使用者要的是命中，不是分類。
const grouped = computed(() =>
  query.value.trim() ? { city: rows.value, areas: [] as Array<{ label: string; rows: PoolPlace[] }> } : splitPoolByArea(rows.value)
)

// 城市 chip 依站數排序，預設只露前 8 大（目前城市不在裡面就補進來），其餘收在「顯示全部」後。
// 站數太少的不進預設清單：21 個城市裡有 10 個不到 6 站，點進去只會失望。
const MIN_CHIP_STATIONS = 6
const showAllCities = ref(false)
const visibleCities = computed(() => {
  const top = cities.filter((c) => c.total >= MIN_CHIP_STATIONS).slice(0, 8)
  if (city.value && !top.some((c) => c.slug === city.value!.slug)) top.push(city.value)
  return top
})
const restCities = computed(() => cities.filter((c) => !visibleCities.value.some((v) => v.slug === c.slug)))
</script>

<template>
  <div>
    <nav aria-label="城市" class="mt-6 flex flex-wrap gap-2">
      <NuxtLink
        v-for="c in visibleCities"
        :key="c.slug"
        :to="{ path: `/pool/${c.slug}`, query: filterQuery }"
        :aria-current="c.slug === slug ? 'page' : undefined"
        class="inline-flex h-9 items-center rounded-full border px-4 text-label transition-colors"
        :class="c.slug === slug
          ? 'border-[#1E3240] bg-[#1E3240] text-white'
          : 'border-[#D7E1E8] bg-white text-[#1E3240] hover:border-[#7B91A1]'"
      >
        {{ c.cityName }} {{ c.total }}
      </NuxtLink>
      <template v-if="restCities.length">
        <NuxtLink
          v-for="c in restCities"
          v-show="showAllCities"
          :key="c.slug"
          :to="{ path: `/pool/${c.slug}`, query: filterQuery }"
          :aria-current="c.slug === slug ? 'page' : undefined"
          class="inline-flex h-9 items-center rounded-full border px-4 text-label transition-colors"
          :class="c.slug === slug
            ? 'border-[#1E3240] bg-[#1E3240] text-white'
            : 'border-[#D7E1E8] bg-white text-[#1E3240] hover:border-[#7B91A1]'"
        >
          {{ c.cityName }} {{ c.total }}
        </NuxtLink>
        <button
          type="button"
          class="inline-flex h-9 items-center gap-1 rounded-full border border-dashed border-[#D7E1E8] bg-transparent px-4 text-label text-[#566C7C]"
          :aria-expanded="showAllCities"
          @click="showAllCities = !showAllCities"
        >
          {{ showAllCities ? '收合城市' : `顯示全部 ${cities.length} 個城市` }}
          <ChevronIcon :open="showAllCities" />
        </button>
      </template>
    </nav>

    <div class="mt-4 flex flex-wrap items-center gap-2">
      <div role="radiogroup" aria-label="景點餐廳種類" class="flex rounded-full border border-[#D7E1E8] bg-white p-1">
        <button
          v-for="k in ([['all', '全部'], ['spot', '景點'], ['meal', '正餐'], ['snack', '點心咖啡']] as const)"
          :key="k[0]"
          type="button"
          role="radio"
          :aria-checked="kind === k[0]"
          class="h-8 rounded-full px-4 text-label transition-colors"
          :class="kind === k[0] ? 'bg-[#4A6B5D] text-white' : 'text-[#566C7C]'"
          @click="kind = k[0]"
        >
          {{ k[1] }}
        </button>
      </div>
      <label class="sr-only" for="pool-search">搜尋景點餐廳</label>
      <input
        id="pool-search"
        v-model="query"
        type="search"
        aria-label="搜尋景點餐廳"
        placeholder="搜名稱、車站、料理、關鍵字"
        class="h-10 min-w-44 flex-1 rounded-full border border-[#D7E1E8] bg-white px-4 text-body text-[#1E3240]"
      >
      <div role="radiogroup" aria-label="排序方式" class="flex items-center gap-1 rounded-full border border-[#D7E1E8] bg-white p-1">
        <span class="pl-3 text-label text-[#8FA4B3]">排序</span>
        <button
          type="button"
          role="radio"
          :aria-checked="newestFirst"
          class="h-8 rounded-full px-3 text-label transition-colors"
          :class="newestFirst ? 'bg-[#4A6B5D] text-white' : 'text-[#566C7C]'"
          @click="newestFirst = true"
        >
          最新查證
        </button>
        <button
          type="button"
          role="radio"
          :aria-checked="!newestFirst"
          class="h-8 rounded-full px-3 text-label transition-colors"
          :class="!newestFirst ? 'bg-[#4A6B5D] text-white' : 'text-[#566C7C]'"
          @click="newestFirst = false"
        >
          預設順序
        </button>
      </div>
    </div>

    <p v-if="city" class="mt-5 text-label text-[#566C7C]">
      <span class="font-medium text-[#1E3240]">{{ city.cityName }} {{ city.total }} 個</span>
      ・正餐 {{ city.restaurants }}・點心咖啡 {{ city.snacks }}
      <template v-if="rows.length !== city.total">
        <span class="ml-2 font-medium text-[#1E3240]">篩出 {{ rows.length }} 個</span>
      </template>
    </p>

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
