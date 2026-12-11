<script setup lang="ts">
import {
  itineraryFilterOptions,
  type ItineraryDaysFilter,
  type ItineraryFilters,
  type ItinerarySourceFilter
} from '~/utils/itineraryFilters'
import type { PublicItinerary } from '~/types/travel'

const props = defineProps<{
  itineraries: PublicItinerary[]
  filters: ItineraryFilters
}>()

const emit = defineEmits<{
  'update:filters': [filters: ItineraryFilters]
}>()

const options = computed(() => itineraryFilterOptions(props.itineraries, props.filters))

function select(patch: Partial<ItineraryFilters>) {
  emit('update:filters', { ...props.filters, ...patch })
}

// 數量為 0 的選項按下去一定是空清單，直接停用；
// 已選中的選項即使數量變 0 也保持可按，讓使用者能切回去。
function isDisabled(count: number, selected: boolean): boolean {
  return count === 0 && !selected
}

// 桌機緊湊（約 34px 高）、手機保留 42px 觸控高度；文字不截斷、數量照顯示
const chipClass =
  'inline-flex min-h-[42px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-3 py-1.5 text-[13px] leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[34px] sm:px-2.5 sm:py-1 sm:text-xs'
const selectedClass = 'border-[#1E3240] bg-[#1E3240] font-medium text-white'
const unselectedClass =
  'border-[#C9D6E0] bg-[#E6EEF3] text-[#3C5464] hover:border-[#7B91A1] hover:bg-[#DCE8F0]'
</script>

<template>
  <div class="min-w-0 space-y-1">
    <div class="flex min-w-0 flex-wrap items-center gap-1">
      <span class="w-9 shrink-0 text-[11px] font-medium text-[#5D7485]">來源</span>
      <div class="flex min-w-0 flex-wrap gap-1" role="radiogroup" aria-label="來源篩選">
        <button
          v-for="opt in options.source"
          :key="`src-${opt.id}`"
          type="button"
          :class="[chipClass, filters.source === opt.id ? selectedClass : unselectedClass]"
          :aria-pressed="filters.source === opt.id"
          :disabled="isDisabled(opt.count, filters.source === opt.id)"
          @click="select({ source: opt.id as ItinerarySourceFilter })"
        >
          {{ opt.label }}
          <span :class="filters.source === opt.id ? 'text-white/70' : 'text-[#7B91A1]'">
            ({{ opt.count }})
          </span>
        </button>
      </div>
    </div>

    <div class="flex min-w-0 flex-wrap items-center gap-1">
      <span class="w-9 shrink-0 text-[11px] font-medium text-[#5D7485]">地區</span>
      <div class="flex min-w-0 flex-wrap gap-1" role="radiogroup" aria-label="地區篩選">
        <button
          v-for="opt in options.region"
          :key="`region-${opt.id}`"
          type="button"
          :class="[chipClass, filters.region === opt.id ? selectedClass : unselectedClass]"
          :aria-pressed="filters.region === opt.id"
          :disabled="isDisabled(opt.count, filters.region === opt.id)"
          @click="select({ region: opt.id })"
        >
          {{ opt.label }}
          <span :class="filters.region === opt.id ? 'text-white/70' : 'text-[#7B91A1]'">
            ({{ opt.count }})
          </span>
        </button>
      </div>
    </div>

    <div class="flex min-w-0 flex-wrap items-center gap-1">
      <span class="w-9 shrink-0 text-[11px] font-medium text-[#5D7485]">天數</span>
      <div class="flex min-w-0 flex-wrap gap-1" role="radiogroup" aria-label="天數篩選">
        <button
          v-for="opt in options.days"
          :key="`days-${opt.id}`"
          type="button"
          :class="[chipClass, filters.days === opt.id ? selectedClass : unselectedClass]"
          :aria-pressed="filters.days === opt.id"
          :disabled="isDisabled(opt.count, filters.days === opt.id)"
          @click="select({ days: opt.id as ItineraryDaysFilter })"
        >
          {{ opt.label }}
          <span :class="filters.days === opt.id ? 'text-white/70' : 'text-[#7B91A1]'">
            ({{ opt.count }})
          </span>
        </button>
      </div>
    </div>
  </div>
</template>
