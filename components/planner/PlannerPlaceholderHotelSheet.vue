<script setup lang="ts">
import BottomSheet from "~/components/ui/BottomSheet.vue";
import PlaceAutocomplete from "~/components/place/PlaceAutocomplete.vue";
import type { CityId, Place } from "~/types/travel";

defineProps<{
  open: boolean;
  cityId: CityId;
  cityLabel: string;
  customCity?: string;
  applyAllDays: boolean;
}>();
defineEmits<{
  close: [];
  "select-hotel": [place: Place];
  "update:applyAllDays": [value: boolean];
  "remove-placeholder": [];
}>();
</script>

<template>
<BottomSheet  :open="open" label="填入你的飯店" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg" @close="$emit('close')">
  <div class="space-y-3" data-scroll-lock-allow>
    <div>
      <h3 class="text-card font-bold text-[#1E3240]">填入你的飯店</h3>
      <p class="text-desc mt-0.5 text-[#566C7C]">現在暫以市中心車站估算出發點，填入飯店後路線與交通時間會自動重算。</p>
    </div>
    <PlaceAutocomplete
      :city-id="cityId"
      :city-label="cityLabel"
      :custom-city="customCity"
      :placeholder="`搜尋${cityLabel}飯店或貼上 Google Maps 連結...`"
      @select="(p) => $emit('select-hotel', p)"
    />
    <label class="text-label flex items-center gap-2 text-[#1E3240]">
      <input :checked="applyAllDays" @change="$emit('update:applyAllDays', ($event.target as HTMLInputElement).checked)" type="checkbox" class="h-4 w-4 accent-[#4A6B5D]" />
      套用到全部天數
    </label>
    <div class="flex flex-wrap gap-2 border-t border-[#E6EEF3] pt-3">
      <button type="button" class="text-desc rounded-full border border-[#D7E1E8] px-3 py-1.5 text-[#566C7C]" @click="$emit('close')">先用車站出發就好</button>
      <button type="button" class="text-desc rounded-full border border-[#D7E1E8] px-3 py-1.5 text-[#566C7C]" @click="$emit('remove-placeholder')">這天不需要起終點</button>
    </div>
  </div>
</BottomSheet>
</template>
