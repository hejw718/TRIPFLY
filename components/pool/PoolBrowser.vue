<script setup lang="ts">
import { ref } from 'vue'
import ChevronIcon from '~/components/ui/ChevronIcon.vue'
import PoolAddToTripSheet from '~/components/pool/PoolAddToTripSheet.vue'
import {
  allPoolPlaces,
  filterPool,
  isPoolRestaurant,
  isPoolSnack,
  parsePoolKind,
  poolAreaLabel,
  poolCities,
  stayLabel,
  type PoolKind
} from '~/utils/poolBrowse'
import { buildPlaceMapLink } from '~/utils/placeMapLink'

const props = defineProps<{ slug: string }>()

// 「加進我的行程」：行程清單在 localStorage，所以選完行程才導過去，
// 由規劃器的 ?addPlace= 決定放哪天、插哪個位置（跟口袋清單同一套邏輯）。
const addingPlace = ref<{ id: string; name: string; cityId: string } | null>(null)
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

// 城市 chip 依站數排序，預設只露前 8 大（目前城市不在裡面就補進來），其餘收在「顯示全部」後
const showAllCities = ref(false)
const visibleCities = computed(() => {
  const top = cities.slice(0, 8)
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
      <div role="radiogroup" aria-label="站點種類" class="flex rounded-full border border-[#D7E1E8] bg-white p-1">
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
      <label class="sr-only" for="pool-search">搜尋站點</label>
      <input
        id="pool-search"
        v-model="query"
        type="search"
        aria-label="搜尋站點"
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
          池子順序
        </button>
      </div>
    </div>

    <p v-if="city" class="mt-5 text-label text-[#566C7C]">
      {{ city.country }}・{{ city.cityName }}共 {{ city.total }} 站（正餐 {{ city.restaurants }} 家、點心咖啡 {{ city.snacks }} 家）；目前顯示 {{ rows.length }} 站
    </p>

    <div v-if="rows.length" class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
      <article
        v-for="p in rows"
        :key="p.id"
        class="rounded-[20px] border border-[#D7E1E8] bg-white p-5"
      >
        <div class="flex items-start justify-between gap-3">
          <h2 class="text-card font-bold text-[#1E3240]">{{ p.name }}</h2>
          <span
            class="shrink-0 rounded-full px-3 py-1 text-mini"
            :class="isPoolRestaurant(p)
              ? 'bg-[#FDF0E6] text-[#9A5B1E]'
              : isPoolSnack(p)
                ? 'bg-[#FFF4E0] text-[#8A6A1E]'
                : 'bg-[#EAF2EE] text-[#4A6B5D]'"
          >
            {{ p.category }}
          </span>
        </div>
        <p v-if="p.localName" class="mt-1 text-mini text-[#8FA4B3]">{{ p.localName }}</p>
        <!-- 近郊：東京池裡有鎌倉、富士、橫濱的站，要跑出市區排一整天 -->
        <p v-if="poolAreaLabel(p)" class="mt-1 inline-flex rounded-full bg-[#EEF1F7] px-2.5 py-0.5 text-mini text-[#4A5B7A]">
          近郊・{{ poolAreaLabel(p) }}
        </p>
        <p class="mt-2 text-desc text-[#33475B]">{{ p.summary }}</p>
        <p v-if="p.tips" class="mt-2 text-desc text-[#4A6B5D]">{{ p.tips }}</p>
        <dl class="mt-3 space-y-1 text-label text-[#566C7C]">
          <div v-if="stayLabel(p.stayMinutes)" class="flex gap-2">
            <dt class="shrink-0 font-medium">停留</dt>
            <dd>約 {{ stayLabel(p.stayMinutes) }}</dd>
          </div>
          <div v-if="p.estimatedCostTwd > 0" class="flex gap-2">
            <dt class="shrink-0 font-medium">花費</dt>
            <dd>約 NT$ {{ p.estimatedCostTwd.toLocaleString('zh-TW') }}</dd>
          </div>
          <div class="flex gap-2"><dt class="shrink-0 font-medium">營業</dt><dd>{{ p.openHours }}</dd></div>
          <div v-if="p.nearestStation" class="flex gap-2"><dt class="shrink-0 font-medium">車站</dt><dd>{{ p.nearestStation }}</dd></div>
          <div v-if="p.checkedAt" class="flex gap-2">
            <dt class="shrink-0 font-medium">查證</dt>
            <dd>{{ p.checkedAt }}</dd>
          </div>
        </dl>
        <div class="mt-3 flex flex-wrap items-center gap-1.5">
          <span
            v-for="t in p.tags"
            :key="t"
            class="rounded-full bg-[#F4F7F9] px-2.5 py-0.5 text-mini text-[#566C7C]"
          >{{ t }}</span>
          <span class="ml-auto flex items-center gap-3">
            <a
              v-if="buildPlaceMapLink(p)"
              :href="buildPlaceMapLink(p)!.url"
              target="_blank"
              rel="noopener noreferrer"
              class="text-label font-medium text-[#4A6B5D] underline-offset-2 hover:underline"
            >在地圖開啟 ↗</a>
            <button
              type="button"
              class="h-9 shrink-0 rounded-full border border-[#4A6B5D] px-4 text-label font-medium text-[#4A6B5D] transition-colors hover:bg-[#4A6B5D] hover:text-white"
              @click="addingPlace = { id: p.id, name: p.name, cityId: String(p.cityId || '') }"
            >
              加進我的行程
            </button>
          </span>
        </div>
      </article>
    </div>
    <p v-else class="mt-10 text-center text-desc text-[#8FA4B3]">這個城市沒有符合的站，換個關鍵字試試。</p>

    <PoolAddToTripSheet
      :open="Boolean(addingPlace)"
      :place-name="addingPlace?.name || ''"
      :place-city-id="addingPlace?.cityId || ''"
      @close="addingPlace = null"
      @pick="pickTripForPlace"
    />
  </div>
</template>
