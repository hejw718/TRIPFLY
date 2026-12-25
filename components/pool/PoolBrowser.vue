<script setup lang="ts">
import { ref } from 'vue'
import BottomSheet from '~/components/ui/BottomSheet.vue'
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
// 預設用清單本身的順序。依查證日期排是給在意資料新舊的人看的，不是旅人第一眼要的
const newestFirst = ref(route.query.sort === 'checked')

const filterQuery = computed(() => ({
  ...(kind.value !== 'all' ? { kind: kind.value } : {}),
  ...(query.value.trim() ? { q: query.value.trim() } : {}),
  ...(newestFirst.value ? { sort: 'checked' } : {})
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
    newestFirst.value = q.sort === 'checked'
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

// 換城市是導覽不是篩選：麵包屑與大標已經講了現在在哪，所以收成一顆按鈕，
// 21 個城市放抽屜裡挑，頁面不會被推下去。以前攤成 8 個 chip ＋「顯示全部」
// 佔掉四分之一屏，第一張卡片被擠到摺線以下。
const showCities = ref(false)
</script>

<template>
  <div>
    <!-- 搜尋放第一順位：上百個的城市只有搜尋撐得住 -->
    <label class="sr-only" for="pool-search">搜尋景點餐廳</label>
    <input
      id="pool-search"
      v-model="query"
      type="search"
      aria-label="搜尋景點餐廳"
      placeholder="搜名稱、車站、料理、關鍵字"
      class="mt-6 h-11 w-full rounded-full border border-[#D7E1E8] bg-white px-5 text-body text-[#1E3240]"
    >

    <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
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
      <button
        type="button"
        class="inline-flex h-9 items-center gap-1 rounded-full border border-[#D7E1E8] bg-white px-4 text-label text-[#566C7C] transition-colors hover:border-[#7B91A1]"
        :aria-expanded="showCities"
        aria-controls="pool-city-list"
        @click="showCities = !showCities"
      >
        換城市
        <ChevronIcon :open="showCities" />
      </button>
    </div>

    <div v-if="city" class="mt-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <p class="text-label text-[#566C7C]">
        <span class="font-medium text-[#1E3240]">{{ city.cityName }} {{ city.total }} 個</span>
        ・正餐 {{ city.restaurants }}・點心咖啡 {{ city.snacks }}
        <template v-if="rows.length !== city.total">
          <span class="ml-2 font-medium text-[#1E3240]">篩出 {{ rows.length }} 個</span>
        </template>
      </p>
      <!-- 查證日期是給在意資料新舊的人看的，降成一個小開關，不佔一組膠囊 -->
      <button
        type="button"
        :aria-pressed="newestFirst"
        class="text-label underline-offset-2 transition-colors hover:underline"
        :class="newestFirst ? 'font-medium text-[#4A6B5D]' : 'text-[#8FA4B3]'"
        @click="newestFirst = !newestFirst"
      >
        {{ newestFirst ? '✓ 依查證日期排序' : '依查證日期排序' }}
      </button>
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

    <BottomSheet :open="showCities" label="換一個城市" panel-class="max-w-lg" @close="showCities = false">
      <div class="flex min-h-0 flex-1 flex-col gap-3 px-5 pt-1">
        <div class="shrink-0">
          <h2 class="text-card font-bold text-[#1E3240]">換一個城市</h2>
          <p class="mt-0.5 text-desc text-[#566C7C]">數字是那個城市收錄的景點餐廳數。</p>
        </div>
        <nav
          aria-label="城市"
          class="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1"
          data-scroll-lock-allow
        >
          <ul class="grid grid-cols-2 gap-2">
            <li v-for="c in cities" :key="c.slug">
              <NuxtLink
                :to="{ path: `/pool/${c.slug}`, query: filterQuery }"
                :aria-current="c.slug === slug ? 'page' : undefined"
                class="flex h-11 items-center justify-between gap-2 rounded-2xl border px-4 text-label transition-colors"
                :class="c.slug === slug
                  ? 'border-[#1E3240] bg-[#1E3240] text-white'
                  : 'border-[#D7E1E8] bg-white text-[#1E3240] hover:border-[#7B91A1]'"
                @click="showCities = false"
              >
                <span class="truncate">{{ c.cityName }}</span>
                <span class="font-mono-num shrink-0" :class="c.slug === slug ? 'text-white/70' : 'text-[#8FA4B3]'">
                  {{ c.total }}
                </span>
              </NuxtLink>
            </li>
          </ul>
        </nav>
      </div>
    </BottomSheet>

    <PoolAddToTripSheet
      :open="Boolean(addingPlace)"
      :place-name="addingPlace?.name || ''"
      :place-city-id="addingPlace?.cityId || ''"
      @close="addingPlace = null"
      @pick="pickTripForPlace"
    />
  </div>
</template>
