<script setup lang="ts">
import { CITY_GUIDES } from '~/data/guides'
import { CITY_ILLUSTRATIONS } from '~/data/cityIllustrations'

const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')

useSeoMeta({
  title: '機場與交通票券懶人包',
  description: '直直走 SmoothWay 機場與交通票券懶人包：釜山、首爾、京阪神、東京、沖繩、四國機場到市區交通與交通票券比較。',
  ogTitle: '機場與交通票券懶人包 — 直直走 SmoothWay',
  ogDescription: '釜山、首爾、京阪神、東京、沖繩、四國機場到市區交通與交通票券比較。',
  ogUrl: `${siteUrl}/guides`,
  ogType: 'website'
})

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/guides` }]
})

</script>

<template>
  <div class="max-w-5xl mx-auto px-5 sm:px-8 py-12">
    <p class="text-xs text-[#4A6B5D] font-medium">交通與票券整理</p>
    <h1 class="mt-1 text-2xl sm:text-3xl font-bold text-[#3D2C24]">機場與交通票券懶人包</h1>
    <p class="mt-3 max-w-2xl text-sm leading-relaxed text-[#736862]">
      釜山、首爾、京阪神、東京、沖繩、四國六篇，機場進市區怎麼搭、票券買哪張，一次看懂。
    </p>

    <div class="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
      <NuxtLink
        v-for="guide in CITY_GUIDES"
        :key="guide.citySlug"
        :to="`/guides/${guide.citySlug}`"
        class="card card-interactive group rounded-2xl bg-white border border-[#DDD3C4] p-6 hover:border-[#93877C] transition-colors flex flex-col justify-between gap-5"
      >
        <div class="flex items-start justify-between gap-4">
          <div class="space-y-2 min-w-0">
            <span class="badge badge-pill">{{ guide.country }} · {{ guide.cityName }}</span>
            <h2 class="text-base sm:text-lg text-[#3D2C24] group-hover:text-[#4A6B5D] leading-[1.5] transition-colors">
              {{ guide.seoTitle }}
            </h2>
            <p class="text-xs text-[#736862] leading-[1.8]">{{ guide.intro }}</p>
          </div>
          <!-- 城市 Q 版地標圖（data/cityIllustrations.ts；還沒有圖的城市不放） -->
          <img v-if="CITY_ILLUSTRATIONS[guide.cityId]" :src="CITY_ILLUSTRATIONS[guide.cityId]" alt="" width="420" height="315" loading="lazy" decoding="async" class="block w-24 shrink-0 object-contain sm:w-32" />
        </div>
        <span class="text-xs text-[#4A6B5D] pt-2 border-t border-dashed border-[#DDD3C4]">查看機場交通與票券比較 →</span>
      </NuxtLink>
    </div>
  </div>
</template>
