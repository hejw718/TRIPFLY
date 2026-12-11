<script setup lang="ts">
import ItineraryCard from '~/components/itinerary/ItineraryCard.vue'
import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import { itinerarySortTime } from '~/utils/publishDate'
import type { PublicItinerary } from '~/types/travel'

const runtimeConfig = useRuntimeConfig()
const siteUrl = String(
  runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev'
).replace(/\/+$/, '')

useSeoMeta({
  title: '行程攻略｜日韓自由行順路路線與旅人分享 — 旅跡 TripFly',
  description:
    '全部公開行程攻略：站方精選與旅人公開分享的釜山、首爾、京阪神、東京、沖繩、四國順路路線，依公開日期最新排序，可依地區與天數篩選，一鍵複製到自己的行程修改。',
  ogTitle: '行程攻略 — 旅跡 TripFly',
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

const activeFilter = ref<'all' | 'community' | '韓國' | '日本'>('all')
const activeDaysFilter = ref<'all' | 1 | 3 | 4 | 5>('all')

const filteredItineraries = computed(() => {
  let list = allItineraries.value || PUBLIC_ITINERARIES
  if (activeFilter.value === 'community') {
    list = list.filter((item) => item.isCommunity)
  } else if (activeFilter.value !== 'all') {
    list = list.filter((item) => item.country === activeFilter.value)
  }
  if (activeDaysFilter.value !== 'all') {
    list = list.filter((item) => item.daysCount === activeDaysFilter.value)
  }
  // 依公開日期新到舊（無公開日的用更新日），同日保持原順序
  return list
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        itinerarySortTime(b.item) - itinerarySortTime(a.item) || a.index - b.index
    )
    .map(({ item }) => item)
})

const communityCount = computed(
  () => (allItineraries.value || []).filter((item) => item.isCommunity).length
)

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
    <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
      <div class="space-y-1">
        <p class="text-xs text-[#4A6B5D] font-medium">
          真實走過・可直接複製
        </p>
        <h1 class="text-2xl sm:text-[28px] text-[#1E3240]">
          行程攻略
        </h1>
        <p class="text-xs sm:text-[13px] text-[#5D7485] leading-relaxed">
          全部 {{ filteredItineraries.length }} 份公開行程，最新公開的排最前面。
        </p>
      </div>

      <div class="flex flex-col sm:items-end gap-2">
        <div class="segmented segmented-sm" role="radiogroup" aria-label="地區篩選">
          <button
            v-for="tab in (['all', 'community', '韓國', '日本'] as const)"
            :key="tab"
            type="button"
            class="segmented-item"
            :aria-pressed="activeFilter === tab"
            @click="activeFilter = tab"
          >
            {{
              tab === 'all'
                ? '全部地區'
                : tab === 'community'
                  ? `旅人分享 (${communityCount})`
                  : tab
            }}
          </button>
        </div>
        <div class="flex items-center gap-1.5 text-[11px] flex-wrap">
          <span class="text-[#7B91A1] mr-1">天數：</span>
          <div class="segmented segmented-sm" role="radiogroup" aria-label="天數篩選">
            <button
              v-for="dOpt in ([
                { id: 'all', label: '不限' },
                { id: 1, label: '1日快閃' },
                { id: 3, label: '3天' },
                { id: 4, label: '4天' },
                { id: 5, label: '5天' }
              ] as const)"
              :key="`day-f-${dOpt.id}`"
              type="button"
              class="segmented-item"
              :aria-pressed="activeDaysFilter === dOpt.id"
              @click="activeDaysFilter = dOpt.id"
            >
              {{ dOpt.label }}
            </button>
          </div>
        </div>
      </div>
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
    <p v-else class="py-16 text-center text-sm text-[#5D7485]">
      目前沒有符合這個篩選的行程，換個地區或天數看看。
    </p>
  </section>
</template>
