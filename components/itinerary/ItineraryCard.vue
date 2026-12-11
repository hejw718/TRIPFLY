<script setup lang="ts">
import { getPlaceById } from '~/data/places'
import { getCityCover } from '~/utils/cityCover'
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
      const place = getPlaceById(stop.placeId)
      if (place && !names.includes(place.name)) {
        names.push(place.name.replace(/（.*?）/g, ''))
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
    class="card card-interactive group rounded-2xl bg-white border border-[#D7E1E8] p-3 flex flex-col justify-between gap-4 hover:border-[#7B91A1] transition-colors"
  >
    <div class="space-y-3.5">
      <div class="aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#E6EEF3]">
        <img
          :src="getCityCover(trip.cityId)"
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

        <div v-if="trip.isCommunity" class="flex flex-wrap gap-1.5">
          <span class="badge badge-success badge-pill badge-sm">
            旅人分享 · {{ trip.authorName || '匿名旅人' }}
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

    <div class="px-1.5 pt-3 border-t border-[#EDF2F6] flex items-end justify-between gap-2 text-xs">
      <div class="space-y-0.5 min-w-0">
        <p class="font-mono-num text-[#1E3240] truncate">
          {{ trip.totalBudgetTwd.split('（')[0] }}
        </p>
        <p class="text-[10px] text-[#7B91A1] truncate">
          含當地交通餐飲門票・不含機酒 · {{ publishDate ? `${publishDate} 公開` : trip.updatedAt }}
        </p>
      </div>
      <span class="shrink-0 text-[#1E3240] group-hover:text-[#4A6B5D] transition-colors">
        查看動線 →
      </span>
    </div>
  </NuxtLink>
</template>
