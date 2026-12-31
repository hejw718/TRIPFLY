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
    <!-- 規劃器第 1 步（有 nightsHint）跟其他區一樣用 12px 區塊標題；建立問答一題一畫面，維持大標 -->
    <legend :class="nightsHint ? 'text-mini font-semibold text-[#736862]' : 'text-card font-bold text-[#3D2C24]'">再去一個城市</legend>
    <p class="text-desc mt-0.5 text-[#736862]">
      <template v-if="chosen">{{ cityName }}進、{{ chosen.name }}出，中間搭{{ chosen.transfer }}</template>
      <template v-else>一趟玩兩個城市：{{ cityName }}入境，另一個城市回國</template>
    </p>

    <!-- 單選用跟目的地一樣的方塊，兩格對齊目的地的四欄格線 -->
    <div class="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="radiogroup" aria-label="再去一個城市">
      <button
        type="button"
        role="radio"
        class="text-desc h-11 rounded-xl border px-3 transition-colors"
        :class="!chosen ? 'border-[#4A6B5D] bg-[#DCEFE0] font-bold text-[#3D2C24]' : 'border-[#E3DACB] bg-[#FAF8F3] text-[#736862]'"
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
        :class="secondCity === p.cityId ? 'border-[#4A6B5D] bg-[#DCEFE0] font-bold text-[#3D2C24]' : 'border-[#E3DACB] bg-[#FAF8F3] text-[#736862]'"
        :aria-checked="secondCity === p.cityId"
        :data-testid="`second-city-${p.cityId}`"
        @click="emit('select', p.cityId)"
      >
        ＋ {{ p.name }}
      </button>
    </div>

    <p v-if="chosen && nightsHint" class="text-desc mt-2 text-[#736862]">{{ nightsHint }}</p>
    <div v-if="rows.length" class="mt-3 divide-y divide-[#EDE6DA] rounded-xl border border-[#DDD3C4] bg-white px-3">
      <div
        v-for="row in rows"
        :key="row.key"
        class="flex min-h-12 items-center justify-between gap-3"
        :data-testid="`nights-${row.key}`"
      >
        <span class="text-body font-medium text-[#3D2C24]">{{ row.name }}</span>
        <span class="flex items-center gap-1">
          <button
            type="button"
            class="text-section flex h-11 w-11 items-center justify-center rounded-full text-[#4A6B5D] disabled:text-[#CFC3B1]"
            :aria-label="`${row.name}少住一晚`"
            :disabled="row.nights <= 1"
            @click="emit('adjust', row.delta === 1 ? -1 : 1)"
          >
            −
          </button>
          <span class="text-body w-12 text-center font-semibold text-[#3D2C24]">{{ row.nights }} 晚</span>
          <button
            type="button"
            class="text-section flex h-11 w-11 items-center justify-center rounded-full text-[#4A6B5D] disabled:text-[#CFC3B1]"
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
