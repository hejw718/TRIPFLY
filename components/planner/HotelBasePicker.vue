<script setup lang="ts">
import { computed } from "vue";
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import {
  baseAirportOptions,
  baseStaySegments,
  hotelSwitchLabels,
  regionIndexOfAirport,
  type BaseStay,
  type MultiBaseCity,
} from "~/data/multiBaseCities";

// 新建行程「進出機場與住宿」（2026-12-27 靖雯定版視覺）：
// 預設只有兩張卡（都住主據點／中途換飯店），選了換飯店才長出想過夜的地方、
// 每個地方住幾晚、和「排出來會是」的預覽。地點後面不放數字；
// 附近景點少的地方在預覽列先講那天會排得比較鬆。
const props = defineProps<{
  city: MultiBaseCity;
  days: number;
  arrivalCode: string;
  departureCode: string;
  choice: "single" | "switch";
  stays: BaseStay[];
  sightCounts: Record<number, number>;
  /** 已填下榻飯店：生成會整趟住那間，換飯店選項先停用並講清楚 */
  hotelFilled?: boolean;
}>();
const emit = defineEmits<{
  "update:arrivalCode": [code: string];
  "update:departureCode": [code: string];
  choose: [choice: "single" | "switch"];
  updateStays: [stays: BaseStay[]];
}>();

const airports = computed(() => baseAirportOptions(props.city));
const flight = computed(() => ({ outboundToCode: props.arrivalCode, returnFromCode: props.departureCode }));
const labels = computed(() => hotelSwitchLabels(props.city, props.days, flight.value));
const inRegion = computed(() => regionIndexOfAirport(props.city, props.arrivalCode));
const outRegion = computed(() => regionIndexOfAirport(props.city, props.departureCode));
const sameAirport = computed(() => inRegion.value === outRegion.value);
const mainLabel = computed(() => props.city.regions[inRegion.value].label);

const chipRegions = computed(() =>
  props.city.regions
    .map((region, index) => ({ region, index }))
    .filter(({ index }) => index !== inRegion.value && index !== outRegion.value)
);
const stayRows = computed(() =>
  props.stays.map((stay) => ({
    ...stay,
    label: props.city.regions[stay.region]?.label ?? "",
    isOutRegion: !sameAirport.value && stay.region === outRegion.value,
  }))
);
const totalStayNights = computed(() => props.stays.reduce((sum, s) => sum + s.nights, 0));
const stayBudget = computed(() => Math.max(1, props.days - 1 - (sameAirport.value ? 2 : 1)));
const budgetFull = computed(() => totalStayNights.value >= stayBudget.value);

const segments = computed(() => baseStaySegments(props.city, props.days, flight.value, props.stays));
const preview = computed(() =>
  segments.value.map((s) => `${props.city.regions[s.region].label} ${s.nights}晚`).join(" → ")
);
const thinStays = computed(() =>
  props.stays.filter((s) => (props.sightCounts[s.region] ?? 99) < 5)
);

function toggleRegion(index: number) {
  const existing = props.stays.find((s) => s.region === index);
  if (existing) {
    emit("updateStays", props.stays.filter((s) => s.region !== index));
    return;
  }
  if (budgetFull.value) return;
  const outStay = props.stays.filter((s) => !sameAirport.value && s.region === outRegion.value);
  const mid = props.stays.filter((s) => sameAirport.value || s.region !== outRegion.value);
  emit("updateStays", [...mid, { region: index, nights: 1 }, ...outStay]);
}
function setNights(region: number, nights: number) {
  emit("updateStays", props.stays.map((s) => (s.region === region ? { ...s, nights } : s)));
}
function moveStay(region: number, delta: -1 | 1) {
  const mid = props.stays.filter((s) => sameAirport.value || s.region !== outRegion.value);
  const tail = props.stays.filter((s) => !sameAirport.value && s.region === outRegion.value);
  const at = mid.findIndex((s) => s.region === region);
  const to = at + delta;
  if (at < 0 || to < 0 || to >= mid.length) return;
  [mid[at], mid[to]] = [mid[to], mid[at]];
  emit("updateStays", [...mid, ...tail]);
}
function removeStay(region: number) {
  emit("updateStays", props.stays.filter((s) => s.region !== region));
}
function maxNightsFor(stay: BaseStay) {
  return stay.nights + Math.max(0, stayBudget.value - totalStayNights.value);
}
const isChecked = (index: number) => props.stays.some((s) => s.region === index);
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
        class="flex min-h-[60px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors focus-within:ring-2 focus-within:ring-[#4A6B5D]/50"
        :class="choice === 'single' ? 'border-[#4A6B5D] bg-[#E3ECE6]' : 'border-[#D7E1E8] bg-white hover:border-[#9DB8A8]'"
        data-testid="hotel-base-single"
      >
        <input type="radio" name="hotel-base-choice" class="sr-only" :checked="choice === 'single'" @change="$emit('choose', 'single')" />
        <span class="min-w-0">
          <span class="text-body block font-medium text-[#1E3240]">{{ labels.single }}</span>
        </span>
        <span
          aria-hidden="true"
          class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-mini leading-none"
          :class="choice === 'single' ? 'border-[#4A6B5D] bg-[#4A6B5D] text-white' : 'border-[#C9D6DF] bg-white text-transparent'"
        >✓</span>
      </label>
      <label
        class="flex min-h-[60px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors focus-within:ring-2 focus-within:ring-[#4A6B5D]/50"
        :class="[
          choice === 'switch' && !hotelFilled ? 'border-[#4A6B5D] bg-[#E3ECE6]' : 'border-[#D7E1E8] bg-white hover:border-[#9DB8A8]',
          hotelFilled ? 'cursor-not-allowed opacity-45' : '',
        ]"
        data-testid="hotel-base-switch"
      >
        <input type="radio" name="hotel-base-choice" class="sr-only" :checked="choice === 'switch' && !hotelFilled" :disabled="hotelFilled" @change="$emit('choose', 'switch')" />
        <span class="min-w-0">
          <span class="text-body block font-medium text-[#1E3240]">{{ labels.switch }}</span>
        </span>
        <span
          aria-hidden="true"
          class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-mini leading-none"
          :class="choice === 'switch' ? 'border-[#4A6B5D] bg-[#4A6B5D] text-white' : 'border-[#C9D6DF] bg-white text-transparent'"
        >✓</span>
      </label>
    </div>

    <p v-if="hotelFilled" class="text-desc mt-2 text-[#566C7C]">
      你已填下榻飯店，這趟會整趟住那間。想中途換飯店，先到下面「班機與住宿」把飯店清除。
    </p>
    <div v-if="choice === 'switch' && !hotelFilled">
      <div class="mt-3.5 h-px bg-[#E6EDF1]" />
      <p class="text-label mt-3.5 font-semibold text-[#1E3240]">
        {{ sameAirport ? "想過夜的地方" : "中途還想住哪裡" }}
      </p>
      <div class="mt-2 flex flex-wrap gap-1.5">
        <button
          v-for="{ region, index } in chipRegions"
          :key="region.key"
          type="button"
          class="flex h-[34px] items-center rounded-full border px-3.5 text-label transition-colors"
          :class="isChecked(index)
            ? 'border-[#1E3240] bg-[#1E3240] text-white'
            : budgetFull
              ? 'border-[#D7E1E8] bg-white text-[#566C7C] opacity-45'
              : 'border-[#D7E1E8] bg-white text-[#566C7C] hover:border-[#9DB8A8]'"
          :aria-pressed="isChecked(index)"
          :data-testid="`base-chip-${region.key}`"
          @click="toggleRegion(index)"
        >
          {{ region.label }}
        </button>
      </div>
      <p v-if="!sameAirport" class="text-mini mt-2 text-[#8FA4B3]">
        {{ mainLabel }}、{{ city.regions[outRegion].label }}是進出的地方，不列在這裡
      </p>

      <div class="mt-3 flex flex-col gap-2">
        <div v-for="(row, rowIdx) in stayRows" :key="row.region" class="flex items-center gap-2">
          <span class="text-body min-w-0 flex-1 text-[#1E3240]">
            {{ row.label }}
            <span v-if="row.isOutRegion" class="text-mini text-[#8FA4B3]">回程機場</span>
          </span>
          <div class="flex items-center gap-1" :aria-label="`${row.label}住幾晚`">
            <button
              type="button"
              class="flex h-[30px] w-[30px] items-center justify-center rounded-full border border-[#D7E1E8] bg-white text-body text-[#566C7C] transition-colors disabled:opacity-35"
              :disabled="row.nights <= 1"
              :aria-label="`${row.label}少住一晚`"
              :data-testid="`base-nights-minus-${city.regions[row.region].key}`"
              @click="setNights(row.region, row.nights - 1)"
            >
              −
            </button>
            <span class="min-w-[44px] text-center text-label font-semibold tabular-nums text-[#1E3240]">{{ row.nights }} 晚</span>
            <button
              type="button"
              class="flex h-[30px] w-[30px] items-center justify-center rounded-full border border-[#D7E1E8] bg-white text-body text-[#566C7C] transition-colors disabled:opacity-35"
              :disabled="row.nights >= maxNightsFor(row)"
              :aria-label="`${row.label}多住一晚`"
              :data-testid="`base-nights-plus-${city.regions[row.region].key}`"
              @click="setNights(row.region, row.nights + 1)"
            >
              ＋
            </button>
          </div>
          <span v-if="stayRows.length > 1 && !row.isOutRegion" class="flex shrink-0 flex-col">
            <button
              type="button"
              class="flex h-[15px] w-[22px] items-center justify-center text-mini text-[#8FA4B3] disabled:opacity-25"
              :disabled="rowIdx === 0"
              :aria-label="`${row.label}往前排`"
              :data-testid="`base-move-up-${city.regions[row.region].key}`"
              @click="moveStay(row.region, -1)"
            >▲</button>
            <button
              type="button"
              class="flex h-[15px] w-[22px] items-center justify-center text-mini text-[#8FA4B3] disabled:opacity-25"
              :disabled="rowIdx >= stayRows.filter((r) => !r.isOutRegion).length - 1"
              :aria-label="`${row.label}往後排`"
              :data-testid="`base-move-down-${city.regions[row.region].key}`"
              @click="moveStay(row.region, 1)"
            >▼</button>
          </span>
          <button
            type="button"
            class="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full text-[#8FA4B3]"
            :class="row.isOutRegion ? 'opacity-25' : 'hover:text-[#566C7C]'"
            :disabled="row.isOutRegion"
            :aria-label="`移除${row.label}`"
            @click="removeStay(row.region)"
          >
            ✕
          </button>
        </div>
      </div>

      <div class="mt-3 rounded-[14px] border border-[#DCE6E0] bg-[#F2F6F4] px-3.5 py-3">
        <p class="text-mini tracking-wide text-[#6B8578]">排出來會是</p>
        <p class="text-body mt-1 font-medium leading-relaxed text-[#1E3240]">{{ preview }}</p>
        <p
          v-for="thin in thinStays"
          :key="thin.region"
          class="text-desc mt-2 flex gap-1.5 border-t border-[#DCE6E0] pt-2 text-[#8A6D3B]"
        >
          <span aria-hidden="true">⚠</span>
          <span>{{ city.regions[thin.region].label }}附近景點不多，那天會排得比較鬆 —— 泡湯、吃旅館的飯剛好</span>
        </p>
      </div>
      <p v-if="sameAirport && !budgetFull" class="text-mini mt-2 leading-relaxed text-[#8FA4B3]">
        頭尾各留 1 晚住{{ mainLabel }}，回程當天不用扛行李移動
      </p>
      <p v-if="budgetFull" class="text-mini mt-2 leading-relaxed text-[#8FA4B3]">
        {{ days - 1 }} 晚裡{{ sameAirport ? `頭尾要留 2 晚住${mainLabel}，` : "" }}剩下 {{ stayBudget }} 晚已經排完。想再加一個地方，先把上面調少一晚
      </p>
    </div>
  </fieldset>
</template>
