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
  kind: visible(options.value.kind, props.filters.kind),
  scene: visible(options.value.scene, props.filters.scene ?? 'all')
}))
// 情境標籤再點一次＝取消
function toggleScene(id: ItineraryFilters['scene']) {
  select({ scene: (props.filters.scene ?? 'all') === id ? 'all' : id })
}
// 類型只有「全部」可選時（目前條件下沒有一日遊／Pass 路線）整組不顯示
const showKind = computed(() => visibleOptions.value.kind.length > 1)

</script>

<template>
  <!-- 收進暖米文創篩選卡：穩住頁首份量，與 /pool 搜尋條及下方卡片同一家族 -->
  <div class="rounded-[20px] border-[1.5px] border-[#3D2C24] bg-[#F6F1E7] p-3.5 shadow-[0_3px_0_#3D2C24] sm:p-4">
    <!-- 快速情境：單排可橫滑，跟下拉選單一起篩（AND） -->
    <div v-if="visibleOptions.scene.length" class="-mx-1 mb-3 flex flex-nowrap gap-2 overflow-x-auto px-1 pb-0.5 no-scrollbar sm:mx-0 sm:px-0" role="group" aria-label="快速情境">
      <button
        v-for="opt in visibleOptions.scene"
        :key="`scene-${opt.id}`"
        type="button"
        :aria-pressed="filters.scene === opt.id"
        class="scene-chip chip-filter"
        :class="filters.scene === opt.id ? 'chip-filter-active' : ''"
        @click="toggleScene(opt.id)"
      >
        {{ opt.label }}
        <span class="font-mono-num text-mini" :class="filters.scene === opt.id ? 'text-[#4A6B5D]' : 'text-[#736862]'">{{ opt.count }}</span>
      </button>
    </div>
    <div class="flex flex-wrap items-center gap-2.5">
      <label class="flex items-center gap-1.5 text-label font-medium text-[#5C4A3E]">
        地區
        <select
          :value="filters.region"
          aria-label="地區篩選"
          class="h-9 rounded-full border-[1.5px] border-[#3D2C24]/35 bg-white px-3 text-desc text-[#3D2C24] focus-visible:border-[#3D2C24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]"
          @change="select({ region: ($event.target as HTMLSelectElement).value })"
        >
          <option v-for="opt in visibleOptions.region" :key="`region-${opt.id}`" :value="opt.id">{{ opt.label }}</option>
        </select>
      </label>
      <label class="flex items-center gap-1.5 text-label font-medium text-[#5C4A3E]">
        天數
        <select
          :value="filters.days"
          aria-label="天數篩選"
          class="h-9 rounded-full border-[1.5px] border-[#3D2C24]/35 bg-white px-3 text-desc text-[#3D2C24] focus-visible:border-[#3D2C24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]"
          @change="select({ days: ($event.target as HTMLSelectElement).value as ItineraryDaysFilter })"
        >
          <option v-for="opt in visibleOptions.days" :key="`days-${opt.id}`" :value="opt.id">{{ opt.label }}</option>
        </select>
      </label>
      <label v-if="showKind" class="flex items-center gap-1.5 text-label font-medium text-[#5C4A3E]">
        類型
        <select
          :value="filters.kind"
          aria-label="類型篩選"
          class="h-9 rounded-full border-[1.5px] border-[#3D2C24]/35 bg-white px-3 text-desc text-[#3D2C24] focus-visible:border-[#3D2C24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]"
          @change="select({ kind: ($event.target as HTMLSelectElement).value as ItineraryKindFilter })"
        >
          <option v-for="opt in visibleOptions.kind" :key="`kind-${opt.id}`" :value="opt.id">{{ opt.label }}</option>
        </select>
      </label>
    </div>
  </div>
</template>

<style scoped>
.scene-chip { transition: background-color 160ms ease-out, border-color 160ms ease-out, transform 160ms ease-out; }
.scene-chip:active { transform: scale(0.96); }
@media (prefers-reduced-motion: reduce) { .scene-chip { transition: none; } .scene-chip:active { transform: none; } }
</style>
