<script setup lang="ts">
import PoolBrowser from '~/components/pool/PoolBrowser.vue'
import PoolCitySwitcher from '~/components/pool/PoolCitySwitcher.vue'
import { allPoolPlaces, poolCities } from '~/utils/poolBrowse'
import { getOgCoverImage } from '~/utils/cityCover'
import { POOL_CITY_ILLUSTRATIONS } from '~/data/cityIllustrations'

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
  ogImage: POOL_CITY_ILLUSTRATIONS[slug] ? `${siteUrl}${POOL_CITY_ILLUSTRATIONS[slug]}` : getOgCoverImage(city.cityName, slug),
  twitterImage: POOL_CITY_ILLUSTRATIONS[slug] ? `${siteUrl}${POOL_CITY_ILLUSTRATIONS[slug]}` : getOgCoverImage(city.cityName, slug)
})

useHead(() => {
  const qs = new URLSearchParams()
  if (import.meta.client) {
    for (const [k, v] of Object.entries(route.query)) {
      const val = Array.isArray(v) ? v[0] : v
      if (typeof val === 'string' && val) qs.set(k, val)
    }
  }
  const canonicalHref = qs.toString() ? `${pageUrl}?${qs.toString()}` : pageUrl
  return {
    link: [{ rel: 'canonical', href: canonicalHref }],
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
  }
})
</script>

<template>
  <div class="mx-auto max-w-5xl px-5 py-4 sm:px-8 sm:py-8">
    <p class="text-label text-[#A89C90]">
      <NuxtLink to="/" class="hover:underline">首頁</NuxtLink>
      <span aria-hidden="true"> / </span>
      <NuxtLink to="/pool" class="hover:underline">景點餐廳</NuxtLink>
      <span aria-hidden="true"> / </span>
      <PoolCitySwitcher :slug="slug" :city-name="city.cityName" />
    </p>
    <!-- 標題與「幾個地點・怎麼排」同一列：數量與排序是這份清單的狀態，不是另一段說明。
         城市切換在麵包屑裡（它是位置不是篩選），所以大標只講這頁是什麼。 -->
    <PoolBrowser :slug="slug" :title="`${city.cityName}景點餐廳清單`" />
  </div>
</template>
