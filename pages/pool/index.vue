<script setup lang="ts">
import { allPoolPlaces, poolCities, resolvePoolSlug } from '~/utils/poolBrowse'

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
  title: '景點與餐廳池',
  description: `直直走 ${cities.length} 個城市、${total} 個景點與餐廳站點：名稱、簡介、營業時間與查證日期，自動排行程就是從這裡挑站。`,
  ogTitle: '景點與餐廳池 — 直直走 SmoothWay',
  ogDescription: `${cities.length} 個城市、${total} 個站點，自動排行程從這裡挑站。`,
  ogUrl: `${siteUrl}/pool`,
  ogType: 'website'
})
useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/pool` }]
})
</script>

<template>
  <div class="mx-auto max-w-5xl px-5 py-10 sm:px-8">
    <h1 class="text-page font-bold text-[#1E3240]">景點與餐廳池</h1>
    <p class="mt-2 text-desc text-[#566C7C]">
      自動排行程從這裡挑站。{{ cities.length }} 個城市、共 {{ total }} 站，選城市看補了哪些、簡介怎麼寫，營業時間附查證日期。
    </p>

    <div class="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      <NuxtLink
        v-for="c in cities"
        :key="c.slug"
        :to="`/pool/${c.slug}`"
        class="rounded-[20px] border border-[#D7E1E8] bg-white p-4 transition-colors hover:border-[#7B91A1]"
      >
        <span class="text-card font-bold text-[#1E3240]">{{ c.cityName }}</span>
        <span class="mt-1 block text-label text-[#566C7C]">
          {{ c.country }}・{{ c.total }} 站・正餐 {{ c.restaurants }}・點心 {{ c.snacks }}
        </span>
      </NuxtLink>
    </div>
  </div>
</template>
