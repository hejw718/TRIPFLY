<script setup lang="ts">
import { computed } from "vue";

// 新建行程與規劃器第 1 步共用「再去一個城市」（data/cityCombos.ts）：只列陸路接得上的城市，第一城進、第二城出；
// 選了以後兩城各住幾晚先自動分，使用者可以加減（總晚數不變，一邊多一晚另一邊就少一晚）
const props = defineProps<{
  cityName: string;
  partners: Array<{ cityId: string; name: string; transfer: string }>;
  secondCity: string | null;
  firstNights?: number;
  secondNights?: number;
  /** 不在這裡分晚數時顯示的說明（規劃器第 1 步：晚數照第 2 步的住宿） */
  nightsHint?: string;
}>();
const emit = defineEmits<{
  select: [cityId: string | null];
  adjust: [delta: -1 | 1];
}>();

const chosen = computed(() => props.partners.find((p) => p.cityId === props.secondCity) || null);
const rows = computed(() =>
  chosen.value && !props.nightsHint
    ? [
        { key: "first", name: props.cityName, nights: props.firstNights ?? 0, delta: 1 as const },
        { key: "second", name: chosen.value.name, nights: props.secondNights ?? 0, delta: -1 as const },
      ]
    : [],
);
</script>

<template>
  <fieldset v-if="partners.length" class="min-w-0" data-testid="second-city-picker">
    <legend class="text-card font-bold text-[#1E3240]">再去一個城市</legend>
    <p class="text-desc mt-0.5 text-[#566C7C]">
      <template v-if="chosen">{{ cityName }}進、{{ chosen.name }}出，中間搭{{ chosen.transfer }}</template>
      <template v-else>{{ cityName }}進、另一個城市出，中間搭車換城市</template>
    </p>

    <!-- 單選用跟目的地一樣的方塊，兩格對齊目的地的四欄格線 -->
    <div class="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="radiogroup" aria-label="再去一個城市">
      <button
        type="button"
        role="radio"
        class="text-desc h-11 rounded-xl border px-3 transition-colors"
        :class="!chosen ? 'border-[#4A6B5D] bg-[#E3ECE6] font-bold text-[#1E3240]' : 'border-[#DCE5EC] bg-[#F4F7F9] text-[#566C7C]'"
        :aria-checked="!chosen"
        data-testid="second-city-none"
        @click="emit('select', null)"
      >
        只去{{ cityName }}
      </button>
      <button
        v-for="p in partners"
        :key="p.cityId"
        type="button"
        role="radio"
        class="text-desc h-11 rounded-xl border px-3 transition-colors"
        :class="secondCity === p.cityId ? 'border-[#4A6B5D] bg-[#E3ECE6] font-bold text-[#1E3240]' : 'border-[#DCE5EC] bg-[#F4F7F9] text-[#566C7C]'"
        :aria-checked="secondCity === p.cityId"
        :data-testid="`second-city-${p.cityId}`"
        @click="emit('select', p.cityId)"
      >
        ＋{{ p.name }}
      </button>
    </div>

    <p v-if="chosen && nightsHint" class="text-desc mt-2 text-[#566C7C]">{{ nightsHint }}</p>
    <div v-if="rows.length" class="mt-3 divide-y divide-[#E6EEF3] rounded-xl border border-[#D7E1E8] bg-white px-3">
      <div
        v-for="row in rows"
        :key="row.key"
        class="flex min-h-12 items-center justify-between gap-3"
        :data-testid="`nights-${row.key}`"
      >
        <span class="text-body font-medium text-[#1E3240]">{{ row.name }}</span>
        <span class="flex items-center gap-1">
          <button
            type="button"
            class="text-section flex h-11 w-11 items-center justify-center rounded-full text-[#4A6B5D] disabled:text-[#C9D6DF]"
            :aria-label="`${row.name}少住一晚`"
            :disabled="row.nights <= 1"
            @click="emit('adjust', row.delta === 1 ? -1 : 1)"
          >
            −
          </button>
          <span class="text-body w-12 text-center font-semibold text-[#1E3240]">{{ row.nights }} 晚</span>
          <button
            type="button"
            class="text-section flex h-11 w-11 items-center justify-center rounded-full text-[#4A6B5D] disabled:text-[#C9D6DF]"
            :aria-label="`${row.name}多住一晚`"
            :disabled="(row.key === 'first' ? secondNights ?? 0 : firstNights ?? 0) <= 1"
            @click="emit('adjust', row.delta)"
          >
            ＋
          </button>
        </span>
      </div>
    </div>
  </fieldset>
</template>
