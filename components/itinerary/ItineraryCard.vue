<script setup lang="ts">
import { getPlaceById } from '~/data/places'
import { coverPlaceholder } from '~/utils/cityCover'
import { getItineraryCover } from '~/utils/itineraryCover'
import { isDayTripItinerary } from '~/utils/tripKind'
import { formatPublishDate } from '~/utils/publishDate'
import { partyLabelForItinerary } from '~/utils/partyLabel'
import type { PublicItinerary } from '~/types/travel'

const props = withDefaults(defineProps<{
  trip: PublicItinerary
  index?: number
  /** 首頁用精簡版：資訊列與完整版一致（作者／天數／價格），只少日期與預算說明 */
  compact?: boolean
}>(), { compact: false })

const publishDate = computed(() => formatPublishDate(props.trip))
const coverSrc = ref(getItineraryCover(props.trip))
// 讀不到就依序退：後台自訂封面 → 預設封面 → 文字佔位圖
function onCoverError() {
  const defaultCover = getItineraryCover({ ...props.trip, coverImageUrl: undefined })
  const placeholder = coverPlaceholder(props.trip.customDestination || props.trip.cityName)
  if (coverSrc.value !== defaultCover && coverSrc.value !== placeholder) coverSrc.value = defaultCover
  else if (coverSrc.value !== placeholder) coverSrc.value = placeholder
}
// SSR 輸出的圖在 hydration 前就載入失敗時 @error 不會觸發，掛載後補檢查一次
const coverImg = ref<HTMLImageElement | null>(null)
onMounted(() => {
  const img = coverImg.value
  if (img && img.complete && img.naturalWidth === 0) onCoverError()
})
const partyLabel = computed(() => partyLabelForItinerary(props.trip))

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
          ref="coverImg"
          :src="coverSrc" @error="onCoverError"
          :alt="trip.title"
          class="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
          loading="lazy"
        >
      </div>

      <div class="px-1.5 space-y-2">
        <div class="flex items-center justify-between gap-2 text-[11px]">
          <span v-if="!compact" class="text-[#7B91A1]">
            {{ trip.country }} · {{ trip.cityName }}
          </span>
          <span class="font-mono-num text-[#5D7485]">
            <template v-if="!compact && index !== undefined">NO.{{ String(index + 1).padStart(2, '0') }} · </template>{{ trip.daysCount }} 天<template v-if="partyLabel"> · {{ partyLabel }}</template>
          </span>
        </div>

        <div class="flex min-h-[24px] flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <span class="flex min-w-0 flex-wrap items-center gap-1.5">
            <span class="badge badge-success badge-pill badge-sm">
              {{ trip.authorName || '直直走' }}
            </span>
            <span v-if="trip.routeKind === 'pass'" class="badge badge-info badge-pill badge-sm">Pass 路線</span>
            <span v-else-if="isDayTripItinerary(trip)" class="badge badge-info badge-pill badge-sm">一日遊</span>
          </span>
          <span v-if="!compact" class="ml-auto whitespace-nowrap text-[11px] text-[#7B91A1]">
            {{ publishDate ? `${publishDate} 公開` : `更新於 ${trip.updatedAt}` }}
          </span>
        </div>

        <h3 class="itinerary-card-title break-words min-h-[2.6em]">
          {{ trip.title }}
        </h3>

        <p class="min-h-[2.8em] text-[11.5px] text-[#5D7485] break-words leading-relaxed">
          {{ compact ? `從 ${routePreview[0]} 開始` : routePreview.join(' → ') }}
        </p>
      </div>
    </div>

    <div class="px-1.5 pt-3 border-t border-[#EDF2F6] flex flex-wrap items-end justify-between gap-x-4 gap-y-2 text-xs">
      <div v-if="trip.totalBudgetTwd" class="space-y-0.5 min-w-0">
        <p class="font-mono-num text-[#1E3240] whitespace-nowrap">
          {{ trip.totalBudgetTwd.split('（')[0] }}
        </p>
        <p v-if="!compact" class="text-[10px] text-[#7B91A1]">
          {{ trip.routeKind === 'pass' ? 'Pass 卡價・交通餐費另計' : '含當地交通餐飲門票・不含機酒' }}
        </p>
      </div>
      <!-- Pass 路線的花費就是 Pass 卡價，不靠發布者公開預算 -->
      <p v-else-if="trip.routeKind === 'pass'" class="text-mini text-[#385347]" data-testid="pass-price-note">Pass 卡價・交通餐費另計</p>
      <p v-else class="text-[11px] text-[#7B91A1]">預算未公開</p>
      <span class="ml-auto shrink-0 whitespace-nowrap text-[#1E3240] group-hover:text-[#4A6B5D] transition-colors">
        查看動線 →
      </span>
    </div>
  </NuxtLink>
</template>
