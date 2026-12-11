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

// 數量為 0 的選項直接不顯示（按下去一定是空清單，留著只是干擾）；
// 唯一例外：已選中的選項即使數量變 0 也保留，讓使用者能切回去。
function visible<T extends { id: string | number; count: number }>(opts: T[], selectedId: string | number): T[] {
  return opts.filter((opt) => opt.count > 0 || opt.id === selectedId)
}
const visibleOptions = computed(() => ({
  source: visible(options.value.source, props.filters.source),
  region: visible(options.value.region, props.filters.region),
  days: visible(options.value.days, props.filters.days)
}))

// 來源＝安靜的底線頁籤；地區＋天數＝一排可橫捲的小 chip（36px .btn-h-sm）。
// 不顯示數量（畫面太吵），數量只用來隱藏 0 的選項；選中用柔和品牌綠，不用深色大藥丸。
const tabClass =
  'inline-flex h-9 shrink-0 items-center border-b-2 px-0.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D] focus-visible:ring-offset-1'
const tabSelectedClass = 'border-[#4A6B5D] font-semibold text-[#1E3240]'
const tabUnselectedClass =
  'border-transparent text-[#7B91A1] hover:border-[#C5D8CC] hover:text-[#3C5464]'
const chipClass =
  'btn-h-sm shrink-0 border px-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D] focus-visible:ring-offset-1'
const selectedClass = 'border-[#4A6B5D]/60 bg-[#E3ECE6] font-medium text-[#385347]'
const unselectedClass =
  'border-[#D7E1E8] bg-white text-[#5D7485] hover:border-[#7B91A1] hover:text-[#1E3240]'
</script>

<template>
  <div class="min-w-0 space-y-3">
    <!-- 來源：底線頁籤 -->
    <div
      class="flex min-w-0 items-center gap-5 border-b border-[#E6EEF3]"
      role="radiogroup"
      aria-label="來源篩選"
    >
      <button
        v-for="opt in visibleOptions.source"
        :key="`src-${opt.id}`"
        type="button"
        :class="[tabClass, filters.source === opt.id ? tabSelectedClass : tabUnselectedClass]"
        :aria-pressed="filters.source === opt.id"
        @click="select({ source: opt.id as ItinerarySourceFilter })"
      >
        {{ opt.label }}
      </button>
    </div>

    <!-- 地區＋天數：一排橫捲小 chip，中間細線分隔 -->
    <div class="-mx-5 flex min-w-0 items-center gap-1.5 overflow-x-auto px-5 pb-0.5 no-scrollbar sm:mx-0 sm:px-0">
      <div class="flex shrink-0 items-center gap-1.5" role="radiogroup" aria-label="地區篩選">
        <button
          v-for="opt in visibleOptions.region"
          :key="`region-${opt.id}`"
          type="button"
          :class="[chipClass, filters.region === opt.id ? selectedClass : unselectedClass]"
          :aria-pressed="filters.region === opt.id"
          @click="select({ region: opt.id })"
        >
          {{ opt.label }}
        </button>
      </div>
      <span aria-hidden="true" class="mx-1 h-5 w-px shrink-0 bg-[#D7E1E8]" />
      <div class="flex shrink-0 items-center gap-1.5" role="radiogroup" aria-label="天數篩選">
        <button
          v-for="opt in visibleOptions.days"
          :key="`days-${opt.id}`"
          type="button"
          :class="[chipClass, filters.days === opt.id ? selectedClass : unselectedClass]"
          :aria-pressed="filters.days === opt.id"
          @click="select({ days: opt.id as ItineraryDaysFilter })"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>
  </div>
</template>
