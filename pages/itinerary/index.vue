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
  title: '行程攻略｜日韓自由行順路路線與旅人分享',
  description:
    '全部公開行程攻略：站方精選與旅人公開分享的釜山、首爾、京阪神、東京、沖繩、四國順路路線，依公開日期最新排序，可依地區與天數篩選，一鍵複製到自己的行程修改。',
  ogTitle: '行程攻略 — 走順路 SmoothWay',
  ogDescription:
    '站方精選與旅人公開分享的日韓自由行順路攻略，最新公開排最前面，可直接複製修改。',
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
        name: '行程攻略',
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
  <section class="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
    <div class="mb-8 space-y-5">
      <div class="space-y-1">
        <p class="text-xs text-[#4A6B5D] font-medium">
          精選與旅人分享・可直接複製
        </p>
        <h1 class="text-2xl sm:text-[28px] text-[#1E3240]">
          行程攻略
        </h1>
        <p class="text-xs sm:text-[13px] text-[#5D7485] leading-relaxed">
          全部 {{ filteredItineraries.length }} 份公開行程，最新公開的排最前面。
        </p>
        <p class="text-xs text-[#5D7485]">
          機場交通、票券與購物優惠券整理在
          <NuxtLink to="/guides" class="text-[#4A6B5D] font-medium underline underline-offset-4 hover:text-[#1E3240]">城市攻略</NuxtLink>。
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
      <p class="text-sm text-[#5D7485]">
        目前沒有符合這個篩選組合的行程，換個來源、地區或天數看看。
      </p>
      <button
        v-if="hasActiveItineraryFilters(filters)"
        type="button"
        class="mt-4 inline-flex items-center rounded-full border border-[#1E3240] px-6 font-medium text-[#1E3240] transition-colors hover:bg-[#1E3240] hover:text-white btn-h-md"
        @click="clearFilters"
      >
        清除全部篩選
      </button>
    </div>
  </section>
</template>
