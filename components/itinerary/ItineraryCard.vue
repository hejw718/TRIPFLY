<script setup lang="ts">
import { getPlaceById } from '~/data/places'
import { getItineraryCover } from '~/utils/itineraryCover'
import { formatPublishDate } from '~/utils/publishDate'
import type { PublicItinerary } from '~/types/travel'

const props = defineProps<{
  trip: PublicItinerary
  index?: number
}>()

const publishDate = computed(() => formatPublishDate(props.trip))

const routePreview = computed(() => {
  const names: string[] = []
  for (const day of props.trip.days) {
    for (const stop of day.stops) {
      const name =
        stop.name ||
        props.trip.customPlaces?.find((place) => place.id === stop.placeId)?.name ||
        getPlaceById(stop.placeId)?.name
      if (name && !names.includes(name)) {
        names.push(name.replace(/（.*?）/g, ''))
      }
      if (names.length >= 4) return names
    }
  }
  return names
})
</script>

<template>
  <NuxtLink
    :to="`/itinerary/${trip.slug}`"
    class="card card-interactive group w-full min-w-0 max-w-full rounded-2xl bg-white border border-[#D7E1E8] p-3 flex flex-col justify-between gap-4 hover:border-[#7B91A1] transition-colors"
  >
    <div class="space-y-3.5">
      <div class="aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#E6EEF3]">
        <img
          :src="getItineraryCover(trip)"
          :alt="trip.title"
          class="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
          loading="lazy"
        >
      </div>

      <div class="px-1.5 space-y-2">
        <div class="flex items-center justify-between gap-2 text-[11px]">
          <span class="text-[#7B91A1]">
            {{ trip.country }} · {{ trip.cityName }}
          </span>
          <span class="font-mono-num text-[#5D7485]">
            <template v-if="index !== undefined">NO.{{ String(index + 1).padStart(2, '0') }} · </template>{{ trip.daysCount }} 天
          </span>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <span v-if="trip.isCommunity" class="badge badge-success badge-pill badge-sm">
            旅人分享 · {{ trip.authorName || '匿名旅人' }}
          </span>
          <span v-else aria-hidden="true" />
          <span class="ml-auto whitespace-nowrap text-[11px] text-[#7B91A1]">
            {{ publishDate ? `${publishDate} 公開` : `更新於 ${trip.updatedAt}` }}
          </span>
        </div>

        <h3 class="text-[15.5px] text-[#1E3240] group-hover:text-[#4A6B5D] leading-[1.5] transition-colors line-clamp-2">
          {{ trip.title }}
        </h3>

        <p class="text-[11.5px] text-[#5D7485] line-clamp-2 leading-relaxed">
          {{ routePreview.join(' → ') }}
        </p>
      </div>
    </div>

    <div class="px-1.5 pt-3 border-t border-[#EDF2F6] flex flex-wrap items-end justify-between gap-x-4 gap-y-2 text-xs">
      <div v-if="trip.totalBudgetTwd" class="space-y-0.5 min-w-0">
        <p class="font-mono-num text-[#1E3240] whitespace-nowrap">
          {{ trip.totalBudgetTwd.split('（')[0] }}
        </p>
        <p class="text-[10px] text-[#7B91A1]">
          含當地交通餐飲門票・不含機酒
        </p>
      </div>
      <p v-else class="text-[11px] text-[#7B91A1]">預算未公開</p>
      <span class="ml-auto shrink-0 whitespace-nowrap text-[#1E3240] group-hover:text-[#4A6B5D] transition-colors">
        查看動線 →
      </span>
    </div>
  </NuxtLink>
</template>
