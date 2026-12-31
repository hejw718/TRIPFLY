<script setup lang="ts">
import ItineraryCard from '~/components/itinerary/ItineraryCard.vue'
import ItineraryFilters from '~/components/itinerary/ItineraryFilters.vue'
import {
  DEFAULT_ITINERARY_FILTERS,
  filterItineraries,
  hasActiveItineraryFilters,
  type ItineraryFilters as ItineraryFilterState
} from '~/utils/itineraryFilters'
import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import { itinerarySortTime } from '~/utils/publishDate'
import type { PublicItinerary } from '~/types/travel'

const runtimeConfig = useRuntimeConfig()
const siteUrl = String(
  runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev'
).replace(/\/+$/, '')

useSeoMeta({
  title: '行程靈感｜日韓自由行順路路線',
  description:
    '全部公開行程靈感：直直走小隊與旅人公開分享的釜山、首爾、京阪神、東京、沖繩、四國順路路線，依公開日期最新排序，可依地區與天數篩選，一鍵複製到自己的行程修改。',
  ogTitle: '行程靈感 — 直直走 SmoothWay',
  ogDescription:
    '編輯與旅人公開分享的日韓自由行順路攻略，最新公開排最前面，可直接複製修改。',
  ogUrl: `${siteUrl}/itinerary`,
  ogType: 'website'
})

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/itinerary` }]
})

// 全部公開行程（站方精選 ＋ 旅人公開分享），首頁只推薦最新六個，完整清單在這裡
const { data: allItineraries } = await useFetch<PublicItinerary[]>(
  '/api/itineraries',
  { default: () => PUBLIC_ITINERARIES }
)

const filters = ref<ItineraryFilterState>({ ...DEFAULT_ITINERARY_FILTERS })

const filteredItineraries = computed(() => {
  const list = filterItineraries(
    allItineraries.value || PUBLIC_ITINERARIES,
    filters.value
  )
  // 依公開日期新到舊（無公開日的用更新日），同日保持原順序
  return list
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        itinerarySortTime(b.item) - itinerarySortTime(a.item) || a.index - b.index
    )
    .map(({ item }) => item)
})

function clearFilters() {
  filters.value = { ...DEFAULT_ITINERARY_FILTERS }
}

useHead(() => ({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: '行程靈感',
        url: `${siteUrl}/itinerary`,
        numberOfItems: filteredItineraries.value.length,
        itemListElement: filteredItineraries.value.map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: item.title,
          url: `${siteUrl}/itinerary/${item.slug}`
        }))
      })
    }
  ]
}))
</script>

<template>
  <section class="mx-auto max-w-5xl px-5 py-8 sm:px-8">
    <div class="mb-6 space-y-4">
      <div>
        <h1 class="text-page font-bold text-[#3D2C24]">
          行程靈感
        </h1>
        <p class="mt-1.5 text-body text-[#736862]">
          <span class="font-mono-num">{{ filteredItineraries.length }}</span> 份可直接複製的公開行程・機場與票券整理在
          <NuxtLink to="/guides" class="font-semibold text-[#4A6B5D] underline underline-offset-4 hover:text-[#3D2C24]">交通票券</NuxtLink>
        </p>
      </div>

      <ItineraryFilters
        :itineraries="allItineraries || PUBLIC_ITINERARIES"
        :filters="filters"
        @update:filters="filters = $event"
      />
    </div>

    <div
      v-if="filteredItineraries.length"
      class="grid min-w-0 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
    >
      <ItineraryCard
        v-for="(trip, idx) in filteredItineraries"
        :key="trip.slug"
        :trip="trip"
        :index="idx"
        class="min-w-0"
      />
    </div>
    <div v-else class="py-16 text-center">
      <p class="text-desc text-[#736862]">
        目前沒有符合這個篩選組合的行程，換個地區或天數看看。
      </p>
      <button
        v-if="hasActiveItineraryFilters(filters)"
        type="button"
        class="mt-4 inline-flex items-center rounded-full border border-[#3D2C24] px-6 font-medium text-[#3D2C24] transition-colors hover:bg-[#233034] hover:text-white btn-h-md"
        @click="clearFilters"
      >
        清除全部篩選
      </button>
    </div>
  </section>
</template>
