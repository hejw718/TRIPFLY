<script setup lang="ts">
import { computed, watch } from 'vue'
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

const activeUrl = computed(() => {
  const valid = options.value.some((o) => o.url === props.modelValue)
  return valid ? props.modelValue : options.value[0]?.url || ''
})

const activeOption = computed(
  () => options.value.find((o) => o.url === activeUrl.value) || options.value[0]
)

// 若行程地區變動導致原本選的封面不在候選清單內，自動對齊為該地區預設第一張
watch(
  [options, () => props.modelValue],
  ([list, val]) => {
    if (list.length > 0 && val && !list.some((o) => o.url === val)) {
      emit('update:modelValue', list[0]!.url)
    }
  },
  { immediate: true }
)
</script>

<template>
  <div class="space-y-2">
    <div class="flex items-baseline justify-between gap-2">
      <span class="text-label font-semibold text-[#3D2C24]">封面圖片</span>
      <span class="truncate text-mini text-[#4A6B5D] font-medium">
        {{ activeOption?.label || '預設封面' }}
      </span>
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
        class="group relative shrink-0 w-28 rounded-xl border-[1.5px] overflow-hidden text-left transition-all"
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
          {{ opt.label.replace(/^[^・]+・/, '') }}
        </p>
      </button>
    </div>
  </div>
</template>
