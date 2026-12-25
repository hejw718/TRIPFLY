<script setup lang="ts">
import PoolBrowser from '~/components/pool/PoolBrowser.vue'
import PoolCitySwitcher from '~/components/pool/PoolCitySwitcher.vue'
import { allPoolPlaces, poolCities } from '~/utils/poolBrowse'
import { getOgCoverImage } from '~/utils/cityCover'

const route = useRoute()
const slug = String(route.params.city || '')
const places = allPoolPlaces()
const city = poolCities(places).find((c) => c.slug === slug)

if (!city) {
  throw createError({ statusCode: 404, statusMessage: '找不到這個城市的景點餐廳清單' })
}

const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')
const pageUrl = `${siteUrl}/pool/${slug}`
const cityPlaces = places.filter((p) => p.poolSlug === slug)

useSeoMeta({
  title: `${city.cityName}景點餐廳清單`,
  description: `${city.cityName} ${city.total} 個景點與餐廳（正餐 ${city.restaurants} 家、點心咖啡 ${city.snacks} 家），附簡介、營業時間與最近車站，${city.checked} 個標了查證日期。想去的先挑，看到喜歡的直接加進你的行程。`,
  ogTitle: `${city.cityName}景點餐廳清單 — 直直走 SmoothWay`,
  ogDescription: `${city.cityName} ${city.total} 個景點餐廳，想去的先挑，附營業時間與查證日期。`,
  ogUrl: pageUrl,
  ogType: 'website',
  ogImage: getOgCoverImage(city.cityName, slug),
  twitterImage: getOgCoverImage(city.cityName, slug)
})

useHead({
  link: [{ rel: 'canonical', href: pageUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: `${city.cityName}景點餐廳清單`,
        url: pageUrl,
        numberOfItems: cityPlaces.length,
        itemListElement: cityPlaces.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: {
            '@type': 'Place',
            name: p.name,
            description: p.summary,
            geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lng },
            ...(p.localAddress ? { address: p.localAddress } : {}),
            ...(p.tags.length ? { keywords: p.tags.join(', ') } : {})
          }
        }))
      })
    },
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首頁', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: '景點餐廳清單', item: `${siteUrl}/pool` },
          { '@type': 'ListItem', position: 3, name: city.cityName, item: pageUrl }
        ]
      })
    }
  ]
})
</script>

<template>
  <div class="mx-auto max-w-5xl px-5 py-10 sm:px-8">
    <p class="text-label text-[#8FA4B3]">
      <NuxtLink to="/" class="hover:underline">首頁</NuxtLink>
      <span aria-hidden="true"> / </span>
      <NuxtLink to="/pool" class="hover:underline">景點餐廳清單</NuxtLink>
      <span aria-hidden="true"> / </span>
      <span>{{ city.cityName }}</span>
    </p>
    <h1 class="mt-2 flex flex-wrap items-center gap-x-1 text-page font-bold text-[#1E3240]">
      <PoolCitySwitcher :slug="slug" :city-name="city.cityName" />
      <span>景點餐廳清單</span>
    </h1>
    <p class="mt-2 text-desc text-[#566C7C]">
      想去的先挑，看到喜歡的直接加進你的行程。{{ city.cityName }}共 {{ city.total }} 個，營業時間附查證日期。
    </p>
    <PoolBrowser :slug="slug" />
  </div>
</template>
