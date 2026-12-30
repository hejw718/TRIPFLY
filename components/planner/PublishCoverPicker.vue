<script setup lang="ts">
import { computed } from 'vue'
import {
  recommendCoverOptionsForTrip,
  type ItineraryCoverOption
} from '~/utils/itineraryCover'
import type { PublicItinerary } from '~/types/travel'

type CoverTripPreview = Pick<PublicItinerary, 'slug' | 'cityId'> &
  Partial<Pick<PublicItinerary, 'title' | 'cityName' | 'customDestination' | 'country' | 'days' | 'startDate' | 'visitedDate'>>

const props = defineProps<{
  modelValue: string
  tripPreview: CoverTripPreview
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const options = computed<ItineraryCoverOption[]>(() =>
  recommendCoverOptionsForTrip(props.tripPreview)
)

const activeUrl = computed(() => props.modelValue || options.value[0]?.url || '')
const activeOption = computed(
  () => options.value.find((o) => o.url === activeUrl.value) || options.value[0]
)
</script>

<template>
  <div class="rounded-2xl border border-[#DDD3C4] bg-[#FAF8F3] p-3 space-y-2.5">
    <div class="flex items-center gap-3">
      <div class="relative h-16 w-[104px] shrink-0 overflow-hidden rounded-xl border-[1.5px] border-[#3D2C24] bg-[#F2EFE9]">
        <img
          v-if="activeUrl"
          :src="activeUrl"
          :alt="activeOption?.label || '行程封面'"
          class="h-full w-full object-cover"
        >
      </div>
      <div class="min-w-0 flex-1">
        <p class="text-label font-semibold text-[#3D2C24]">行程靈感封面</p>
        <p class="truncate text-desc font-medium text-[#4A6B5D]">
          {{ activeOption?.label || '預設封面' }}
        </p>
        <p class="text-mini text-[#736862]">已依行程自動配好，點下方縮圖可換</p>
      </div>
    </div>

    <div
      class="flex gap-2 overflow-x-auto pb-1 -mx-0.5 px-0.5"
      role="radiogroup"
      aria-label="選擇行程靈感封面"
    >
      <button
        v-for="opt in options"
        :key="opt.url"
        type="button"
        role="radio"
        :aria-checked="activeUrl === opt.url"
        :title="opt.label"
        class="group relative shrink-0 w-24 rounded-xl border-[1.5px] overflow-hidden text-left transition-all"
        :class="activeUrl === opt.url
          ? 'border-[#4A6B5D] ring-2 ring-[#DCEFE0] bg-white'
          : 'border-[#DDD3C4] bg-white hover:border-[#3D2C24]'"
        @click="emit('update:modelValue', opt.url)"
      >
        <div class="relative aspect-[16/10] w-full overflow-hidden bg-[#F2EFE9]">
          <img
            :src="opt.url"
            :alt="opt.label"
            class="h-full w-full object-cover"
            loading="lazy"
          >
          <span
            v-if="activeUrl === opt.url"
            class="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#4A6B5D] text-mini font-bold leading-none text-white"
            aria-hidden="true"
          >✓</span>
        </div>
        <p
          class="truncate px-1.5 py-1 text-mini font-medium"
          :class="activeUrl === opt.url ? 'text-[#4A6B5D]' : 'text-[#736862]'"
        >
          {{ opt.label }}
        </p>
      </button>
    </div>
  </div>
</template>
