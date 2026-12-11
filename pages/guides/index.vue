<script setup lang="ts">
import { CITY_GUIDES } from '~/data/guides'
import CityEditorialIllustration from '~/components/visual/CityEditorialIllustration.vue'
import type { CityId } from '~/types/travel'

const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')

useSeoMeta({
  title: '機場與交通票券懶人包',
  description: '走順路 SmoothWay 機場與交通票券懶人包：釜山、京阪神機場到市區交通與交通票券比較；其他城市懶人包整理中，不會連到錯誤城市。',
  ogTitle: '機場與交通票券懶人包 — 走順路 SmoothWay',
  ogDescription: '釜山、京阪神機場到市區交通與交通票券比較，整理中城市不會連到錯誤城市。',
  ogUrl: `${siteUrl}/guides`,
  ogType: 'website'
})

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/guides` }]
})

const comingSoon: Array<{ cityId: CityId; label: string; note: string }> = [
  { cityId: 'seoul', label: '首爾', note: '仁川機場 AREX、機場巴士與 T-money 整理中' },
  { cityId: 'tokyo', label: '東京', note: '成田／羽田進市區與地鐵券整理中' },
  { cityId: 'okinawa', label: '沖繩', note: '那霸機場、單軌電車與自駕取車整理中' },
  { cityId: 'shikoku', label: '四國', note: '高松機場、JR 四國與路面電車整理中' }
]
</script>

<template>
  <div class="max-w-5xl mx-auto px-5 sm:px-8 py-12">
    <p class="text-xs text-[#4A6B5D] font-medium">交通與票券整理</p>
    <h1 class="mt-1 text-2xl sm:text-3xl font-bold text-[#1E3240]">機場與交通票券懶人包</h1>
    <p class="mt-3 max-w-2xl text-sm leading-relaxed text-[#5D7485]">
      目前已完成釜山與京阪神兩篇。其他城市還在整理，先標示清楚，不會把你連到別的城市。
    </p>

    <div class="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
      <NuxtLink
        v-for="guide in CITY_GUIDES"
        :key="guide.citySlug"
        :to="`/guides/${guide.citySlug}`"
        class="card card-interactive group rounded-2xl bg-white border border-[#D7E1E8] p-6 hover:border-[#7B91A1] transition-colors flex flex-col justify-between gap-5"
      >
        <div class="flex items-start justify-between gap-4">
          <div class="space-y-2 min-w-0">
            <span class="badge badge-pill">{{ guide.country }} · {{ guide.cityName }}</span>
            <h2 class="text-base sm:text-lg text-[#1E3240] group-hover:text-[#4A6B5D] leading-[1.5] transition-colors">
              {{ guide.seoTitle }}
            </h2>
            <p class="text-xs text-[#5D7485] leading-[1.8]">{{ guide.intro }}</p>
          </div>
          <div class="hidden sm:block shrink-0 w-24 aspect-[16/10] rounded-xl overflow-hidden border border-[#D7E1E8]">
            <CityEditorialIllustration :city-id="guide.cityId" variant="mini" />
          </div>
        </div>
        <span class="text-xs text-[#4A6B5D] pt-2 border-t border-dashed border-[#D7E1E8]">查看比較表與時間試算 →</span>
      </NuxtLink>

      <div
        v-for="item in comingSoon"
        :key="item.cityId"
        class="rounded-2xl bg-white/70 border border-dashed border-[#C9D6DF] p-6 flex flex-col justify-between gap-5"
        aria-disabled="true"
      >
        <div class="space-y-2">
          <span class="badge badge-pill">{{ item.label }} · 整理中</span>
          <h2 class="text-base sm:text-lg text-[#5D7485]">{{ item.label }}機場與交通票券懶人包</h2>
          <p class="text-xs text-[#7B91A1] leading-[1.8]">{{ item.note }}，完成後會出現在這裡。</p>
        </div>
        <span class="text-xs text-[#8FA4B3] pt-2 border-t border-dashed border-[#D7E1E8]">尚未發布</span>
      </div>
    </div>
  </div>
</template>
