<script setup lang="ts">
import {
  itineraryFilterOptions,
  type ItineraryDaysFilter,
  type ItineraryKindFilter,
  type ItineraryFilters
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
  region: visible(options.value.region, props.filters.region),
  days: visible(options.value.days, props.filters.days),
  kind: visible(options.value.kind, props.filters.kind)
}))
// 類型只有「全部」可選時（目前條件下沒有一日遊／Pass 路線）整組不顯示
const showKind = computed(() => visibleOptions.value.kind.length > 1)

// 地區＋天數＋類型＝一排可橫捲的小 chip（36px .btn-h-sm）。
const chipClass =
  'btn-h-sm shrink-0 border px-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D] focus-visible:ring-offset-1'
const selectedClass = 'border-[#4A6B5D]/60 bg-[#E3ECE6] font-medium text-[#385347]'
const unselectedClass =
  'border-[#D7E1E8] bg-white text-[#5D7485] hover:border-[#7B91A1] hover:text-[#1E3240]'
</script>

<template>
  <div class="min-w-0 space-y-3">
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
      <template v-if="showKind">
        <span aria-hidden="true" class="mx-1 h-5 w-px shrink-0 bg-[#D7E1E8]" />
        <div class="flex shrink-0 items-center gap-1.5" role="radiogroup" aria-label="類型篩選">
          <button
            v-for="opt in visibleOptions.kind"
            :key="`kind-${opt.id}`"
            type="button"
            :class="[chipClass, filters.kind === opt.id ? selectedClass : unselectedClass]"
            :aria-pressed="filters.kind === opt.id"
            @click="select({ kind: opt.id as ItineraryKindFilter })"
          >
            {{ opt.label }}
          </button>
        </div>
      </template>
    </div>
  </div>
</template>
