<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { matchesSearch } from '~/utils/searchText'
import { allPoolPlaces, poolCities, resolvePoolSlug } from '~/utils/poolBrowse'
import { getDestinationCover } from '~/utils/cityCover'
import { POOL_CITY_ILLUSTRATIONS } from '~/data/cityIllustrations'
import { buildAsciiSearchQuery, decodeCountryQuery, encodeCountryQuery, readSearchQuery } from '~/utils/asciiQuery'

const route = useRoute()
const places = allPoolPlaces()
const cities = poolCities(places)
const total = places.length

// 舊網址 /pool?city=橫濱（或 tokyo）轉到 /pool/yokohama，篩選參數帶過去
if (typeof route.query.city === 'string') {
  const slug = resolvePoolSlug(places, route.query.city)
  if (slug) {
    const { city: _city, ...rest } = route.query
    await navigateTo({ path: `/pool/${slug}`, query: rest }, { redirectCode: 301 })
  }
}

const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')

useSeoMeta({
  title: '景點餐廳清單',
  description: `直直走 ${cities.length} 個城市、${total} 個景點餐廳：想去的先挑，附簡介、營業時間與查證日期，看到喜歡的直接加進你的行程。`,
  ogTitle: '景點餐廳清單 — 直直走 SmoothWay',
  ogDescription: `${cities.length} 個城市、${total} 個景點餐廳，想去的先挑。`,
  ogUrl: `${siteUrl}/pool`,
  ogType: 'website',
  ogImage: `${siteUrl}/illustrations/pool/og-pool.jpg`,
  twitterImage: `${siteUrl}/illustrations/pool/og-pool.jpg`
})
useHead(() => {
  const qs = new URLSearchParams()
  if (import.meta.client) {
    for (const [k, v] of Object.entries(route.query)) {
      const val = Array.isArray(v) ? v[0] : v
      if (typeof val === 'string' && val) qs.set(k, val)
    }
  }
  const canonicalHref = qs.toString() ? `${siteUrl}/pool?${qs.toString()}` : `${siteUrl}/pool`
  return {
    link: [{ rel: 'canonical', href: canonicalHref }]
  }
})

// 國家膠囊依實際資料算，不寫死：池子目前沒有台灣，寫死會出現一個永遠 0 的分頁
const FLAGS: Record<string, string> = { 日本: '🇯🇵', 韓國: '🇰🇷', 台灣: '🇹🇼', 紐西蘭: '🇳🇿' }
const flagOf = (country: string) => FLAGS[country] || '🌏'

const router = useRouter()
const cityQuery = ref(readSearchQuery(route.query))
const country = ref(decodeCountryQuery(route.query.country))
watch([cityQuery, country], ([qRaw, c]) => {
  const encodedCountry = encodeCountryQuery(c)
  const next: Record<string, string> = {
    ...buildAsciiSearchQuery(qRaw),
    ...(encodedCountry ? { country: encodedCountry } : {})
  }
  const curQ = typeof route.query.q === 'string' ? route.query.q : undefined
  const curSq = typeof route.query.sq === 'string' ? route.query.sq : undefined
  const curC = typeof route.query.country === 'string' ? route.query.country : undefined
  if (curQ !== next.q || curSq !== next.sq || curC !== next.country) {
    void router.replace({ query: next })
  }
})
watch(
  () => route.query,
  (q) => {
    const nextQuery = readSearchQuery(q)
    if (nextQuery !== cityQuery.value.trim()) cityQuery.value = nextQuery
    country.value = decodeCountryQuery(q.country)
  }
)
const countryChips = computed(() => {
  const counts = new Map<string, number>()
  for (const c of cities) counts.set(c.country, (counts.get(c.country) || 0) + 1)
  return [
    { id: 'all', label: '全部', flag: '', count: cities.length },
    ...[...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ id: name, label: name, flag: flagOf(name), count }))
  ]
})
const visibleCities = computed(() => {
  const q = cityQuery.value.trim()
  return cities.filter((c) => {
    if (country.value !== 'all' && c.country !== country.value) return false
    if (!q) return true
    return matchesSearch(`${c.cityName} ${c.slug} ${c.country}`, q)
  })
})
</script>

<template>
  <div class="mx-auto max-w-5xl px-5 py-8 sm:px-8">
    <!-- 頁首比照 /guides：去背薩摩耶小一點直接站米白底，虛線連到腳邊 -->
    <div class="flex items-end justify-between gap-4">
      <div class="min-w-0 pb-3">
        <h1 class="text-page font-bold text-[#3D2C24]">景點餐廳清單</h1>
        <p class="mt-1.5 text-body text-[#736862]">
          <span class="font-mono-num">{{ cities.length }}</span> 個城市・<span class="font-mono-num">{{ total }}</span> 個景點餐廳
        </p>
        <p class="mt-1.5 text-body text-[#736862]">想吃的先挑，看到喜歡的直接加進你的行程，路線會自動排順。</p>
        <p class="mt-2 text-label font-bold text-[#4A6B5D]">先挑吃的，再排行程。</p>
      </div>
      <img
        src="/illustrations/pool/samoyed-eat.webp"
        alt=""
        width="480"
        height="640"
        aria-hidden="true"
        class="w-24 shrink-0 sm:w-32 lg:w-36"
      >
    </div>
    <div aria-hidden="true" class="border-t-2 border-dotted border-[#5E806C]/60" />

    <!-- 搜尋＋國家篩選同一顆文創膠囊（與 /itinerary 篩選卡同套炭褐細框＋硬陰影） -->
    <div class="mt-4 flex h-12 items-center rounded-full border-[1.5px] border-[#3D2C24] bg-white pl-4 pr-2 shadow-[0_3px_0_#3D2C24]">
      <svg aria-hidden="true" class="h-[18px] w-[18px] shrink-0 text-[#A89C90]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
      </svg>
      <label class="sr-only" for="pool-city-search">搜尋城市</label>
      <input
        id="pool-city-search"
        v-model="cityQuery"
        type="search"
        placeholder="搜尋城市名稱、地區"
        class="min-w-0 flex-1 bg-transparent px-2.5 text-body text-[#3D2C24] outline-none placeholder:text-[#A89C90]"
      >
      <span aria-hidden="true" class="h-6 w-px shrink-0 bg-[#EDE6DA]" />
      <label class="sr-only" for="pool-country">國家</label>
      <span class="relative shrink-0">
        <select
          id="pool-country"
          v-model="country"
          class="cursor-pointer appearance-none bg-transparent py-2 pl-3 pr-7 text-body text-[#3D2C24] outline-none"
        >
          <option value="all">國家</option>
          <option v-for="c in countryChips.slice(1)" :key="c.id" :value="c.id">{{ c.label }}</option>
        </select>
        <svg aria-hidden="true" class="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#736862]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </span>
    </div>

    <div v-if="visibleCities.length" class="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5">
      <NuxtLink
        v-for="c in visibleCities"
        :key="c.slug"
        :to="`/pool/${c.slug}`"
        class="doodle-press group block overflow-hidden rounded-[20px] border-[1.5px] border-[#3D2C24] bg-[#FAF8F3] shadow-[0_4px_0_#3D2C24]"
      >
        <span class="block overflow-hidden">
          <img
            :src="POOL_CITY_ILLUSTRATIONS[c.slug] || getDestinationCover(c.cityName, c.cityId as never)"
            :alt="`${c.cityName}插畫`"
            width="960"
            height="540"
            loading="lazy"
            class="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          >
        </span>
        <span class="flex items-baseline justify-between gap-2 px-3.5 py-2.5">
          <span class="min-w-0">
            <span class="text-card block truncate font-bold leading-tight text-[#3D2C24]">{{ c.cityName }}</span>
            <span class="text-label mt-0.5 block text-[#736862]"><span class="font-mono-num">{{ c.total }}</span> 個地點</span>
          </span>
          <span class="text-label shrink-0 font-bold text-[#4A6B5D]">看清單 →</span>
        </span>
      </NuxtLink>
    </div>
    <p v-else class="mt-10 text-center text-desc text-[#A89C90]">沒有符合的城市，換個關鍵字試試。</p>
  </div>
</template>
