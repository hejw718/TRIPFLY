<script setup lang="ts">
import { CITY_GUIDES } from '~/data/guides'
import { GUIDE_COVER_ILLUSTRATIONS } from '~/data/cityIllustrations'

const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')

useSeoMeta({
  title: '機場與交通票券懶人包',
  description: '直直走 SmoothWay 機場與交通票券懶人包：釜山、首爾、京阪神、東京、沖繩、四國機場到市區交通與交通票券比較。',
  ogTitle: '機場與交通票券懶人包 — 直直走 SmoothWay',
  ogDescription: '釜山、首爾、京阪神、東京、沖繩、四國機場到市區交通與交通票券比較。',
  ogUrl: `${siteUrl}/guides`,
  ogType: 'website',
  ogImage: `${siteUrl}/illustrations/guides/og-guides.jpg`,
  twitterImage: `${siteUrl}/illustrations/guides/og-guides.jpg`
})

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/guides` }]
})

</script>

<template>
  <div class="mx-auto max-w-5xl px-5 py-8 sm:px-8">
    <!-- 頁首：標題左、去背薩摩耶右（小一號、直接站在頁面底色上，不裝框），虛線連到她腳下 -->
    <div class="flex items-end justify-between gap-4">
      <div class="min-w-0 pb-3">
        <h1 class="text-page font-bold text-[#3D2C24]">機場與交通票券懶人包</h1>
        <p class="mt-1.5 text-body text-[#736862]">
          釜山、首爾、京阪神、東京、沖繩、四國六篇，機場進市區怎麼搭、票券買哪張，一次看懂。
        </p>
        <p class="mt-2 text-label font-bold text-[#4A6B5D]">先選住哪區，再選搭法。</p>
      </div>
      <img
        src="/illustrations/guides/samoyed-transit.webp"
        alt=""
        width="569"
        height="640"
        decoding="async"
        class="w-24 shrink-0 sm:w-36 lg:w-40"
      />
    </div>
    <div class="border-t-2 border-dotted border-[#5E806C]/60" aria-hidden="true" />

    <div class="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <NuxtLink
        v-for="guide in CITY_GUIDES"
        :key="guide.citySlug"
        :to="`/guides/${guide.citySlug}`"
        class="doodle-card doodle-press group flex flex-col overflow-hidden"
      >
        <!-- 上半：無主角滿版全景（地標＋交通工具）＋左上城市膠囊 -->
        <div class="relative aspect-[16/10] overflow-hidden border-b-[1.5px] border-[#3D2C24] bg-[#F6F1E7]">
          <img
            v-if="GUIDE_COVER_ILLUSTRATIONS[guide.cityId]"
            :src="GUIDE_COVER_ILLUSTRATIONS[guide.cityId]"
            alt=""
            width="960"
            height="540"
            loading="lazy"
            decoding="async"
            class="block h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <span class="absolute left-3 top-3 z-10 rounded-full border-[1.5px] border-[#3D2C24] bg-[#F5E6C4] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]">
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
