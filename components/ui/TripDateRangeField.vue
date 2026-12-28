<script setup lang="ts">
// 出發日期｜回程日期：直接選幾號到幾號，天數自動算（建立新行程表單、規劃器第 1 步共用）
import { computed } from "vue";
import { TRIP_DAYS_MAX, daysForRange, daysNightsLabel, returnDateFor } from "~/utils/tripDateRange";

const props = defineProps<{ startDate: string; days: number; disabled?: boolean; idPrefix?: string }>();
const emit = defineEmits<{ "update:startDate": [value: string]; "update:days": [value: number] }>();

const returnDate = computed(() => (props.startDate ? returnDateFor(props.startDate, props.days) : ""));
const maxReturn = computed(() => (props.startDate ? returnDateFor(props.startDate, TRIP_DAYS_MAX) : ""));
const id = (k: string) => `${props.idPrefix || "trip"}-${k}`;

function onStart(ev: Event) {
  const v = (ev.target as HTMLInputElement).value;
  if (v) emit("update:startDate", v); // 改出發日：天數不變，回程日跟著移
}
function onReturn(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const days = daysForRange(props.startDate, input.value);
  if (days) emit("update:days", days);
  // 選了比出發早的日期（或清空）就回到原本的回程日；要確認才刪天數時也先回原值，state 改了再跟著更新
  input.value = returnDate.value;
}
</script>

<template>
  <div>
    <div class="grid grid-cols-2 items-center divide-x divide-[#EDE6DA] rounded-xl border border-[#DDD3C4] bg-white">
      <div class="px-3 py-2 sm:px-5 sm:py-2.5">
        <label :for="id('start')" class="text-label block text-[#736862]">出發日期</label>
        <input
          :id="id('start')"
          :value="startDate"
          type="date"
          :disabled="disabled"
          class="text-body mt-0.5 h-9 w-full cursor-pointer bg-transparent font-mono-num text-[#3D2C24] focus:outline-none"
          @change="onStart"
        />
      </div>
      <div class="px-3 py-2 sm:px-5 sm:py-2.5">
        <label :for="id('return')" class="text-label block text-[#736862]">回程日期</label>
        <input
          :id="id('return')"
          :value="returnDate"
          type="date"
          :min="startDate"
          :max="maxReturn"
          :disabled="disabled"
          class="text-body mt-0.5 h-9 w-full cursor-pointer bg-transparent font-mono-num text-[#3D2C24] focus:outline-none"
          data-testid="trip-return-date"
          @change="onReturn"
        />
      </div>
    </div>
    <p class="text-desc mt-1.5 text-[#736862]" data-testid="trip-days-label">共 {{ daysNightsLabel(days) }}<span v-if="days >= TRIP_DAYS_MAX">（最多 {{ TRIP_DAYS_MAX }} 天）</span></p>
  </div>
</template>
