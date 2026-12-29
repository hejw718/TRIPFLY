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
  <div class="mx-auto max-w-5xl px-5 py-8 sm:px-8">
    <h1 class="text-page font-bold text-[#3D2C24]">機場與交通票券懶人包</h1>
    <p class="mt-1.5 text-body text-[#736862]">
      釜山、首爾、京阪神、東京、沖繩、四國六篇，機場進市區怎麼搭、票券買哪張，一次看懂。
    </p>

    <div class="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <NuxtLink
        v-for="guide in CITY_GUIDES"
        :key="guide.citySlug"
        :to="`/guides/${guide.citySlug}`"
        class="doodle-card doodle-press group flex flex-col overflow-hidden"
      >
        <!-- 上半：暖米底置中 Q 版城市地標插畫＋右上城市膠囊（左右對稱、呼應首頁與行程攻略卡結構） -->
        <div class="relative flex aspect-[16/10] items-center justify-center border-b-[1.5px] border-[#3D2C24] bg-[#F6F1E7] px-6 py-4">
          <img
            v-if="CITY_ILLUSTRATIONS[guide.cityId]"
            :src="CITY_ILLUSTRATIONS[guide.cityId]"
            alt=""
            width="420"
            height="315"
            loading="lazy"
            decoding="async"
            class="h-full w-auto max-w-[180px] object-contain transition-transform duration-300 group-hover:scale-105"
          />
          <span class="absolute left-3 top-3 rounded-full border-[1.5px] border-[#3D2C24] bg-[#F5E6C4] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]">
            {{ guide.country }} · {{ guide.cityName }}
          </span>
        </div>

        <!-- 下半：全寬標題、精簡 2 行摘要與底部連結 -->
        <div class="flex flex-1 flex-col p-4">
          <h2 class="itinerary-card-title line-clamp-2 min-h-[2.8em] transition-colors group-hover:text-[#4A6B5D]">
            {{ guide.seoTitle }}
          </h2>
          <p class="mt-1.5 mb-4 line-clamp-2 text-desc leading-relaxed text-[#736862]">
            {{ guide.intro }}
          </p>
          <span class="mt-auto border-t border-dashed border-[#D9CFC0] pt-3 text-label font-bold text-[#4A6B5D]">
            查看交通與票券比較 →
          </span>
        </div>
      </NuxtLink>
    </div>
  </div>
</template>
