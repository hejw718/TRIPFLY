<script setup lang="ts">
import { computed, ref } from 'vue'
import { allPoolPlaces, poolCities, resolvePoolSlug } from '~/utils/poolBrowse'
import { DEFAULT_OG_IMAGE, getDestinationCover } from '~/utils/cityCover'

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
  ogImage: DEFAULT_OG_IMAGE,
  twitterImage: DEFAULT_OG_IMAGE
})
useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/pool` }]
})

// 國家膠囊依實際資料算，不寫死：池子目前沒有台灣，寫死會出現一個永遠 0 的分頁
const FLAGS: Record<string, string> = { 日本: '🇯🇵', 韓國: '🇰🇷', 台灣: '🇹🇼', 紐西蘭: '🇳🇿' }
const flagOf = (country: string) => FLAGS[country] || '🌏'

const cityQuery = ref('')
const country = ref('all')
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
  const q = cityQuery.value.trim().toLowerCase()
  return cities.filter((c) => {
    if (country.value !== 'all' && c.country !== country.value) return false
    if (!q) return true
    return `${c.cityName} ${c.slug} ${c.country}`.toLowerCase().includes(q)
  })
})
</script>

<template>
  <div class="mx-auto max-w-5xl px-5 py-10 sm:px-8">
    <p class="text-label text-[#8FA4B3]">
      <NuxtLink to="/" class="hover:underline">首頁</NuxtLink>
      <span aria-hidden="true"> / </span>
      <span>景點餐廳清單</span>
    </p>
    <h1 class="mt-2 text-page font-bold text-[#1E3240]">景點餐廳清單</h1>

    <!-- 規模先講清楚：點進某個城市前要知道這裡有多少東西 -->
    <ul class="mt-3 flex flex-wrap gap-2">
      <li class="rounded-full border border-[#D7E1E8] bg-white px-3.5 py-1.5 text-label text-[#1E3240]">
        <span class="font-mono-num font-medium">{{ cities.length }}</span> 個城市
      </li>
      <li class="rounded-full border border-[#D7E1E8] bg-white px-3.5 py-1.5 text-label text-[#1E3240]">
        <span class="font-mono-num font-medium">{{ total }}</span> 個景點餐廳
      </li>
      <li class="rounded-full border border-[#D7E1E8] bg-white px-3.5 py-1.5 text-label text-[#566C7C]">
        營業時間定期查證
      </li>
    </ul>
    <p class="mt-2.5 text-desc text-[#566C7C]">
      想去的先挑！選城市看推薦景點與美食，看到喜歡的直接加進行程。
    </p>

    <label class="sr-only" for="pool-city-search">搜尋城市</label>
    <input
      id="pool-city-search"
      v-model="cityQuery"
      type="search"
      placeholder="搜尋城市（如：東京、北海道、首爾…）"
      class="mt-5 h-11 w-full rounded-full border border-[#D7E1E8] bg-white px-5 text-body text-[#1E3240]"
    >

    <div
      role="radiogroup"
      aria-label="國家"
      class="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
    >
      <button
        v-for="c in countryChips"
        :key="c.id"
        type="button"
        role="radio"
        :aria-checked="country === c.id"
        class="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-label transition-colors"
        :class="country === c.id
          ? 'border-[#4A6B5D] bg-[#4A6B5D] text-white'
          : 'border-[#D7E1E8] bg-white text-[#1E3240] hover:border-[#7B91A1]'"
        @click="country = c.id"
      >
        <span v-if="c.flag" aria-hidden="true">{{ c.flag }}</span>
        {{ c.label }}
        <span class="font-mono-num" :class="country === c.id ? 'text-white/75' : 'text-[#8FA4B3]'">{{ c.count }}</span>
      </button>
    </div>

    <div v-if="visibleCities.length" class="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
      <NuxtLink
        v-for="c in visibleCities"
        :key="c.slug"
        :to="`/pool/${c.slug}`"
        class="group overflow-hidden rounded-[20px] border border-[#D7E1E8] bg-white transition-colors hover:border-[#7B91A1]"
      >
        <!-- 城市封面實景照（跟首頁、攻略列表同一套 cityCover）；沒有對應封面的城市走品牌色佔位 -->
        <div class="relative h-36 w-full overflow-hidden bg-[#EEF1F7]">
          <img
            :src="getDestinationCover(c.cityName, c.cityId as never)"
            :alt="`${c.cityName}封面`"
            loading="lazy"
            class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          >
          <span class="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-mini text-[#1E3240] shadow-sm">
            <span aria-hidden="true">{{ flagOf(c.country) }}</span>{{ c.country }}
          </span>
        </div>
        <div class="flex items-center gap-3 px-4 py-3.5">
          <div class="min-w-0 flex-1">
            <p class="text-card font-bold text-[#1E3240]">{{ c.cityName }}</p>
            <p class="mt-0.5 text-label text-[#566C7C]">
              <span class="font-mono-num">{{ c.total }}</span> 個地點
            </p>
            <p class="mt-1 text-label text-[#566C7C]">
              🍽 正餐 <span class="font-mono-num">{{ c.restaurants }}</span>
              ・☕ 點心 <span class="font-mono-num">{{ c.snacks }}</span>
            </p>
          </div>
          <span aria-hidden="true" class="shrink-0 text-[#8FA4B3] transition-colors group-hover:text-[#1E3240]">›</span>
        </div>
      </NuxtLink>
    </div>
    <p v-else class="mt-10 text-center text-desc text-[#8FA4B3]">沒有符合的城市，換個關鍵字試試。</p>
  </div>
</template>
