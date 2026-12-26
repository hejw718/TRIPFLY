<script setup lang="ts">
import { computed } from "vue";
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import { baseAirportOptions, hotelSwitchLabels, type MultiBaseCity } from "~/data/multiBaseCities";

// 新建行程「進出機場＋住宿安排」（北海道、四國這種要換住宿的地方，5 天以上才出現）：
// 進出同一個機場預設住一個地方、不同機場預設沿路換；使用者點了就照使用者的
const props = defineProps<{
  city: MultiBaseCity;
  days: number;
  arrivalCode: string;
  departureCode: string;
  /** 目前生效的安排（auto 已換算成 single／switch） */
  choice: "single" | "switch";
  /** 第二據點可選的晚數（已扣掉「最後一晚要回主據點」） */
  nightsOptions: number[];
  /** 目前生效的第二據點晚數 */
  nights: number;
}>();
defineEmits<{
  "update:arrivalCode": [code: string];
  "update:departureCode": [code: string];
  choose: [choice: "single" | "switch"];
  chooseNights: [nights: number];
}>();

const airports = computed(() => baseAirportOptions(props.city));
const labels = computed(() =>
  hotelSwitchLabels(props.city, props.days, { outboundToCode: props.arrivalCode, returnFromCode: props.departureCode }),
);
const options = computed(() => [
  { key: "single" as const, title: labels.value.single, desc: labels.value.singleDesc },
  { key: "switch" as const, title: labels.value.switch, desc: labels.value.switchDesc },
]);
</script>

<template>
  <fieldset class="min-w-0" data-testid="hotel-base-picker">
    <legend class="text-card font-bold text-[#1E3240]">進出機場與住宿</legend>
    <p class="text-desc mt-0.5 text-[#566C7C]">同一個機場進出就住一個地方；不同機場就沿路換住宿</p>

    <div class="mt-3 grid grid-cols-2 gap-2">
      <label class="block">
        <span class="text-label mb-1 block text-[#566C7C]">抵達機場</span>
        <span class="relative block">
          <select
            class="text-body input input-sm w-full appearance-none pr-8"
            :value="arrivalCode"
            data-testid="arrival-airport"
            @change="$emit('update:arrivalCode', ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="a in airports" :key="a.code" :value="a.code">{{ a.label }}</option>
          </select>
          <ChevronIcon class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#566C7C]" />
        </span>
      </label>
      <label class="block">
        <span class="text-label mb-1 block text-[#566C7C]">回程機場</span>
        <span class="relative block">
          <select
            class="text-body input input-sm w-full appearance-none pr-8"
            :value="departureCode"
            data-testid="departure-airport"
            @change="$emit('update:departureCode', ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="a in airports" :key="a.code" :value="a.code">{{ a.label }}</option>
          </select>
          <ChevronIcon class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#566C7C]" />
        </span>
      </label>
    </div>

    <p class="text-label mt-4 font-semibold text-[#1E3240]">住宿安排</p>
    <div class="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="住宿安排">
      <label
        v-for="opt in options"
        :key="opt.key"
        class="flex min-h-14 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors focus-within:ring-2 focus-within:ring-[#4A6B5D]/50"
        :class="choice === opt.key ? 'border-[#4A6B5D] bg-[#E3ECE6]' : 'border-[#D7E1E8] bg-white hover:border-[#9DB8A8]'"
        :data-testid="`hotel-base-${opt.key}`"
      >
        <input
          type="radio"
          name="hotel-base-choice"
          class="sr-only"
          :checked="choice === opt.key"
          @change="$emit('choose', opt.key)"
        />
        <span class="min-w-0">
          <span class="text-body block font-medium text-[#1E3240]">{{ opt.title }}</span>
          <span class="text-mini block text-[#566C7C]">
            {{ opt.desc }}<template v-if="labels.autoChoice === opt.key">・建議</template>
          </span>
        </span>
        <span
          aria-hidden="true"
          class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-mini leading-none"
          :class="choice === opt.key ? 'border-[#4A6B5D] bg-[#4A6B5D] text-white' : 'border-[#C9D6DF] bg-white text-transparent'"
        >✓</span>
      </label>
    </div>

    <!-- 住幾晚：選了換宿才問。晚數寫死在城市設定時，「京都兩天一夜」這種很常見的
         走法表達不出來，只能整段照表住滿 -->
    <div v-if="props.choice === 'switch' && props.nightsOptions.length > 1" class="mt-3">
      <p class="text-label font-semibold text-[#1E3240]">
        在{{ props.city.regions[1].label }}住幾晚
      </p>
      <div class="mt-2 flex flex-wrap gap-1.5" role="radiogroup" :aria-label="`在${props.city.regions[1].label}住幾晚`">
        <label
          v-for="n in props.nightsOptions"
          :key="n"
          class="cursor-pointer rounded-full border px-3.5 py-2 text-label transition-colors focus-within:ring-2 focus-within:ring-[#4A6B5D]/50"
          :class="props.nights === n
            ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#1E3240]'
            : 'border-[#D7E1E8] bg-white text-[#566C7C] hover:border-[#9DB8A8]'"
          :data-testid="`second-nights-${n}`"
        >
          <input
            type="radio"
            name="second-base-nights"
            class="sr-only"
            :checked="props.nights === n"
            @change="$emit('chooseNights', n)"
          />
          {{ n }} 晚<template v-if="n === 1">（{{ props.city.regions[1].label }}兩天一夜）</template>
        </label>
      </div>
    </div>
  </fieldset>
</template>
