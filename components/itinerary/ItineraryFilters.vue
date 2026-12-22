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

</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <label class="flex items-center gap-1.5 text-sm text-[#5D7485]">
      地區
      <select
        :value="filters.region"
        aria-label="地區篩選"
        class="btn-h-sm border border-[#D7E1E8] bg-white px-2 text-[#1E3240] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]"
        @change="select({ region: ($event.target as HTMLSelectElement).value })"
      >
        <option v-for="opt in visibleOptions.region" :key="`region-${opt.id}`" :value="opt.id">{{ opt.label }}</option>
      </select>
    </label>
    <label class="flex items-center gap-1.5 text-sm text-[#5D7485]">
      天數
      <select
        :value="filters.days"
        aria-label="天數篩選"
        class="btn-h-sm border border-[#D7E1E8] bg-white px-2 text-[#1E3240] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]"
        @change="select({ days: ($event.target as HTMLSelectElement).value as ItineraryDaysFilter })"
      >
        <option v-for="opt in visibleOptions.days" :key="`days-${opt.id}`" :value="opt.id">{{ opt.label }}</option>
      </select>
    </label>
    <label v-if="showKind" class="flex items-center gap-1.5 text-sm text-[#5D7485]">
      類型
      <select
        :value="filters.kind"
        aria-label="類型篩選"
        class="btn-h-sm border border-[#D7E1E8] bg-white px-2 text-[#1E3240] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]"
        @change="select({ kind: ($event.target as HTMLSelectElement).value as ItineraryKindFilter })"
      >
        <option v-for="opt in visibleOptions.kind" :key="`kind-${opt.id}`" :value="opt.id">{{ opt.label }}</option>
      </select>
    </label>
  </div>
</template>
    </div>
  </div>
</template>
