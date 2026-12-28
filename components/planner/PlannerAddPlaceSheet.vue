<script setup lang="ts">
import BottomSheet from "~/components/ui/BottomSheet.vue";
import PlaceAutocomplete from "~/components/place/PlaceAutocomplete.vue";
import type { CityId, Place } from "~/types/travel";

export type InlineInsertKind = "spot" | "breakfast" | "lunch" | "dinner" | "hotel";

defineProps<{
  open: boolean;
  insertIdx: number;
  dayPlacesCount: number;
  kind: InlineInsertKind;
  cityId: CityId;
  cityLabel: string;
  /** 自訂目的地（例如「希臘」）：有填時搜尋與推薦都以它為準，不用 cityId 的內建城市 */
  customCity?: string;
  nearPlace?: Place;
  excludeIds: string[];
  extraPlaces: Place[];
}>();
defineEmits<{
  close: [];
  "update:kind": [kind: InlineInsertKind];
  select: [place: Place, isCustom: boolean];
  "add-meal-placeholder": [];
}>();
</script>

<template>
<BottomSheet  :open="open" label="新增地點" panel-class="flex h-[88dvh] flex-col overflow-hidden sm:h-[min(88dvh,46rem)] sm:max-w-lg" @close="$emit('close')">
    <div class="flex shrink-0 items-center justify-between px-5 py-4">
      <h3 class="text-card font-bold text-[#3D2C24]">加景點{{ insertIdx > 0 && insertIdx < dayPlacesCount ? `（第 ${insertIdx} 站之後）` : '' }}</h3>
      <button type="button" aria-label="關閉" class="btn-h-sm btn-icon-sm rounded-full border border-[#DDD3C4] text-[#736862]" @click="$emit('close')">×</button>
    </div>
    <div class="flex min-h-0 flex-1 flex-col gap-4 px-5 pb-6">
      <div class="flex shrink-0 flex-wrap gap-2">
        <button v-for="opt in [{key:'spot',label:'景點'},{key:'breakfast',label:'早餐'},{key:'lunch',label:'午餐'},{key:'dinner',label:'晚餐'},{key:'hotel',label:'住宿'}] as const" :key="opt.key" type="button"
          class="text-desc rounded-full border px-3.5 py-2 transition-colors"
          :class="kind === opt.key ? 'border-[#4A6B5D] bg-[#DCEFE0] font-semibold text-[#385347]' : 'border-[#DDD3C4] bg-white text-[#736862]'"
          @click="$emit('update:kind', opt.key)">{{ opt.label }}</button>
      </div>
      <PlaceAutocomplete
        fill
        :city-id="cityId"
        :city-label="cityLabel"
        :custom-city="customCity"
        :near-lat="nearPlace?.lat"
        :near-lng="nearPlace?.lng"
        :near-label="nearPlace?.name"
        :exclude-ids="excludeIds"
        :extra-places="extraPlaces"
        :kind="kind"
        :placeholder="`搜尋${cityLabel}${kind === 'hotel' ? '住宿' : kind === 'spot' ? '景點' : '餐廳'}…`"
        @select="(pl, isCustom) => $emit('select', pl, isCustom)"
      />
      <button v-if="kind !== 'spot' && kind !== 'hotel'" type="button" class="text-desc shrink-0 self-start text-[#736862] underline underline-offset-4" @click="$emit('add-meal-placeholder')">還沒決定餐廳？先放空位</button>
    </div>
</BottomSheet>
</template>
