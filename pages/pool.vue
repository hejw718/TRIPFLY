<script setup lang="ts">
import { PLACES } from '~/data/places'
import { getRecommendedPoolPlaces } from '~/data/recommendedPlaces'
import { filterPool, isPoolRestaurant, poolCities, type PoolKind } from '~/utils/poolBrowse'

// 內建城市池＋推薦池（名古屋、橫濱、福岡等自訂目的地池），id 重複以內建為準
const builtinIds = new Set(PLACES.map((p) => p.id))
const ALL_PLACES = [...PLACES, ...getRecommendedPoolPlaces().filter((p) => !builtinIds.has(p.id))]

const route = useRoute()
const router = useRouter()
const cities = poolCities(ALL_PLACES)

const cityId = ref(
  cities.some((c) => c.cityId === route.query.city) ? String(route.query.city) : cities[0]?.cityId || ''
)
const kind = ref<PoolKind>('all')
const query = ref('')
const newestFirst = ref(true)

const city = computed(() => cities.find((c) => c.cityId === cityId.value))
const rows = computed(() =>
  filterPool(ALL_PLACES, { cityId: cityId.value, kind: kind.value, query: query.value, newestFirst: newestFirst.value })
)

watch(cityId, (id) => router.replace({ query: { ...route.query, city: id } }))

useSeoMeta({
  title: '景點與餐廳池',
  description: '直直走各城市景點與餐廳池：名稱、簡介、營業時間與查證日期，自動排行程就是從這裡挑站。'
})
</script>

<template>
  <div class="max-w-5xl mx-auto px-5 sm:px-8 py-10">
    <h1 class="text-page font-bold text-[#1E3240]">景點與餐廳池</h1>
    <p class="mt-2 text-desc text-[#566C7C]">
      自動排行程從這裡挑站。選城市看補了哪些、簡介怎麼寫，營業時間附查證日期。
    </p>

    <div class="mt-6 flex flex-wrap gap-2">
      <button
        v-for="c in cities"
        :key="c.cityId"
        type="button"
        class="rounded-full px-4 h-9 text-label border transition-colors"
        :class="c.cityId === cityId
          ? 'bg-[#1E3240] text-white border-[#1E3240]'
          : 'bg-white text-[#1E3240] border-[#D7E1E8] hover:border-[#7B91A1]'"
        @click="cityId = c.cityId"
      >
        {{ c.cityName }} {{ c.total }}
      </button>
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-2">
      <div class="flex rounded-full border border-[#D7E1E8] bg-white p-1">
        <button
          v-for="k in ([['all', '全部'], ['spot', '景點'], ['restaurant', '餐廳']] as const)"
          :key="k[0]"
          type="button"
          class="rounded-full px-4 h-8 text-label transition-colors"
          :class="kind === k[0] ? 'bg-[#4A6B5D] text-white' : 'text-[#566C7C]'"
          @click="kind = k[0]"
        >
          {{ k[1] }}
        </button>
      </div>
      <input
        v-model="query"
        type="search"
        placeholder="搜名稱、料理、關鍵字"
        class="flex-1 min-w-44 h-10 rounded-full border border-[#D7E1E8] bg-white px-4 text-body text-[#1E3240]"
      >
      <button
        type="button"
        class="rounded-full px-4 h-10 text-label border border-[#D7E1E8] bg-white text-[#566C7C]"
        @click="newestFirst = !newestFirst"
      >
        {{ newestFirst ? '最新查證在前' : '池子順序' }}
      </button>
    </div>

    <p v-if="city" class="mt-5 text-label text-[#566C7C]">
      {{ city.country }}・{{ city.cityName }}共 {{ city.total }} 站，其中餐廳 {{ city.restaurants }} 家；目前顯示 {{ rows.length }} 站
    </p>

    <div v-if="rows.length" class="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
      <article
        v-for="p in rows"
        :key="p.id"
        class="rounded-[20px] bg-white border border-[#D7E1E8] p-5"
      >
        <div class="flex items-start justify-between gap-3">
          <h2 class="text-card font-bold text-[#1E3240]">{{ p.name }}</h2>
          <span
            class="shrink-0 rounded-full px-3 py-1 text-mini"
            :class="isPoolRestaurant(p) ? 'bg-[#FDF0E6] text-[#9A5B1E]' : 'bg-[#EAF2EE] text-[#4A6B5D]'"
          >
            {{ p.category }}
          </span>
        </div>
        <p v-if="p.localName" class="mt-1 text-mini text-[#8FA4B3]">{{ p.localName }}</p>
        <p class="mt-2 text-desc text-[#33475B]">{{ p.summary }}</p>
        <p v-if="p.tips" class="mt-2 text-desc text-[#4A6B5D]">{{ p.tips }}</p>
        <dl class="mt-3 space-y-1 text-label text-[#566C7C]">
          <div class="flex gap-2"><dt class="shrink-0 font-medium">營業</dt><dd>{{ p.openHours }}</dd></div>
          <div v-if="p.nearestStation" class="flex gap-2"><dt class="shrink-0 font-medium">車站</dt><dd>{{ p.nearestStation }}</dd></div>
          <div class="flex gap-2">
            <dt class="shrink-0 font-medium">查證</dt>
            <dd>{{ p.checkedAt || '尚未標日期' }}</dd>
          </div>
        </dl>
        <div v-if="p.tags.length" class="mt-3 flex flex-wrap gap-1.5">
          <span
            v-for="t in p.tags"
            :key="t"
            class="rounded-full bg-[#F4F7F9] px-2.5 py-0.5 text-mini text-[#566C7C]"
          >{{ t }}</span>
        </div>
      </article>
    </div>
    <p v-else class="mt-10 text-center text-desc text-[#8FA4B3]">這個城市沒有符合的站，換個關鍵字試試。</p>
  </div>
</template>
