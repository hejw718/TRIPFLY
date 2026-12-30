<script setup lang="ts">
import BottomSheet from "~/components/ui/BottomSheet.vue";
import PlaceAutocomplete from "~/components/place/PlaceAutocomplete.vue";
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import { buildHotelSearchUrl } from "~/config/affiliates";
import type { CityId, Place } from "~/types/travel";

const { trackEvent } = useAnalytics();

const props = defineProps<{
  open: boolean;
  cityId: CityId;
  cityLabel: string;
  customCity?: string;
  applyAllDays: boolean;
  /** 行程出發日（YYYY-MM-DD），有值時自動帶入訂房網查房日期 */
  startDate?: string;
  /** 總天數，推算退房日（天數 - 1 晚） */
  daysCount?: number;
}>();
defineEmits<{
  close: [];
  "select-hotel": [place: Place];
  "update:applyAllDays": [value: boolean];
  "remove-placeholder": [];
}>();

const stayDates = computed(() => {
  if (!props.startDate || !/^\d{4}-\d{2}-\d{2}$/.test(props.startDate)) return undefined;
  const nights = Math.max(1, (props.daysCount || 2) - 1);
  const start = new Date(`${props.startDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return undefined;
  const end = new Date(start.getTime() + nights * 86400000);
  const checkOut = end.toISOString().slice(0, 10);
  const shortIn = `${start.getUTCMonth() + 1}/${start.getUTCDate()}`;
  const shortOut = `${end.getUTCMonth() + 1}/${end.getUTCDate()}`;
  return { checkIn: props.startDate, checkOut, label: `${shortIn}–${shortOut}（${nights} 晚）` };
});

const searchCity = computed(() => (props.customCity || props.cityLabel || "").trim());
const hotelCompareLinks = computed(() => {
  if (!searchCity.value) return [];
  const dates = stayDates.value ? { checkIn: stayDates.value.checkIn, checkOut: stayDates.value.checkOut } : undefined;
  return (["Trip.com", "Agoda", "Booking"] as const).map((provider) => ({
    provider,
    url: buildHotelSearchUrl(provider, `${searchCity.value}市中心`, searchCity.value, `planner_placeholder_${props.cityId}`, dates),
  }));
});
</script>

<template>
<BottomSheet  :open="open" label="填入你的飯店" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg" @close="$emit('close')">
  <div class="space-y-3" data-scroll-lock-allow>
    <div>
      <h3 class="text-card font-bold text-[#3D2C24]">填入你的飯店</h3>
      <p class="text-desc mt-0.5 text-[#736862]">現在暫以市中心車站估算出發點，填入飯店後路線與交通時間會自動重算。</p>
    </div>
    <PlaceAutocomplete
      :city-id="cityId"
      :city-label="cityLabel"
      :custom-city="customCity"
      :placeholder="`搜尋${cityLabel}飯店或貼上 Google Maps 連結...`"
      @select="(p) => $emit('select-hotel', p)"
    />
    <label class="text-label flex items-center gap-2 text-[#3D2C24]">
      <input :checked="applyAllDays" @change="$emit('update:applyAllDays', ($event.target as HTMLInputElement).checked)" type="checkbox" class="h-4 w-4 accent-[#4A6B5D]" />
      套用到全部天數
    </label>

    <!-- 還沒訂房？自動帶入這趟日期與城市一鍵查空房 -->
    <div v-if="hotelCompareLinks.length" class="rounded-xl bg-[#F6F1E7] px-3.5 py-3 space-y-2">
      <div class="flex flex-wrap items-baseline justify-between gap-1">
        <p class="text-label font-bold text-[#3D2C24]">還沒訂房？直接查{{ searchCity }}空房</p>
        <span v-if="stayDates" class="font-mono-num text-mini font-semibold text-[#4A6B5D]">{{ stayDates.label }}</span>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <a
          :href="hotelCompareLinks[0]!.url"
          target="_blank"
          rel="noopener noreferrer sponsored"
          class="inline-flex h-8 items-center gap-1 rounded-full bg-[#233034] px-3.5 text-mini font-bold text-[#FAF8F3] hover:opacity-90"
          @click="trackEvent('click_affiliate', { offer_id: `placeholder_hotel_${cityId}`, provider: 'Trip.com', source_page: `planner:${cityId}` })"
        >
          Trip.com 查空房 <ExternalIcon />
        </a>
        <a
          v-for="link in hotelCompareLinks.slice(1)"
          :key="link.provider"
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer sponsored"
          class="inline-flex h-8 items-center gap-1 rounded-full border border-[#DDD3C4] bg-white px-3 text-mini font-medium text-[#54473F] hover:border-[#3D2C24]"
          @click="trackEvent('click_affiliate', { offer_id: `placeholder_hotel_${cityId}`, provider: link.provider, source_page: `planner:${cityId}` })"
        >
          {{ link.provider }} <ExternalIcon />
        </a>
      </div>
    </div>

    <div class="flex flex-wrap gap-2 border-t border-[#EDE6DA] pt-3">
      <button type="button" class="text-desc rounded-full border border-[#DDD3C4] px-3 py-1.5 text-[#736862]" @click="$emit('close')">先用車站出發就好</button>
      <button type="button" class="text-desc rounded-full border border-[#DDD3C4] px-3 py-1.5 text-[#736862]" @click="$emit('remove-placeholder')">這天不需要起終點</button>
    </div>
  </div>
</BottomSheet>
</template>
