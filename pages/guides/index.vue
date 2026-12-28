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
    <p class="text-label font-semibold text-[#4A6B5D]">交通與票券整理</p>
    <h1 class="mt-1 text-page font-bold text-[#3D2C24]">機場與交通票券懶人包</h1>
    <p class="mt-3 max-w-2xl text-desc leading-relaxed text-[#736862]">
      釜山、首爾、京阪神、東京、沖繩、四國六篇，機場進市區怎麼搭、票券買哪張，一次看懂。
    </p>

    <div class="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
      <NuxtLink
        v-for="guide in CITY_GUIDES"
        :key="guide.citySlug"
        :to="`/guides/${guide.citySlug}`"
        class="doodle-card doodle-press group p-6 flex flex-col justify-between gap-5"
      >
        <div class="flex items-start justify-between gap-4">
          <div class="space-y-2 min-w-0">
            <span class="inline-block rounded-full border-[1.5px] border-[#3D2C24] bg-[#F5E6C4] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]">{{ guide.country }} · {{ guide.cityName }}</span>
            <h2 class="itinerary-card-title group-hover:text-[#4A6B5D] transition-colors">
              {{ guide.seoTitle }}
            </h2>
            <p class="text-desc text-[#736862] leading-relaxed">{{ guide.intro }}</p>
          </div>
          <!-- 城市 Q 版地標圖（data/cityIllustrations.ts；還沒有圖的城市不放） -->
          <img v-if="CITY_ILLUSTRATIONS[guide.cityId]" :src="CITY_ILLUSTRATIONS[guide.cityId]" alt="" width="420" height="315" loading="lazy" decoding="async" class="block w-24 shrink-0 object-contain sm:w-32" />
        </div>
        <span class="text-label font-bold text-[#4A6B5D] pt-3 border-t border-dashed border-[#D9CFC0]">查看機場交通與票券比較 →</span>
      </NuxtLink>
    </div>
  </div>
</template>
