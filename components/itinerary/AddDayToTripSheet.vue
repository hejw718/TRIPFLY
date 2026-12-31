<script setup lang="ts">
import CloseIcon from "~/components/ui/CloseIcon.vue";
// 攻略頁「把這天加到我的行程」：選一份自己的行程（同目的地排前面），
// 到規劃器裡再選放第幾天、取代或接在後面；也可以只用這天開新行程。
import { computed, ref, watch } from "vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import { listMyTrips, type MyTripSummary } from "~/utils/myTrips";
import { routeMatchesTrip } from "~/utils/routeDayInsert";
import type { PublicItinerary } from "~/types/travel";

const props = defineProps<{
  open: boolean;
  itinerary: PublicItinerary;
  dayNumber: number;
}>();
const emit = defineEmits<{
  close: [];
  pickTrip: [tripId: string];
  newTrip: [];
}>();

const trips = ref<MyTripSummary[]>([]);
const customDestOf = ref<Record<string, string | undefined>>({});
watch(
  () => props.open,
  (open) => {
    if (!open) return;
    trips.value = listMyTrips();
    // listMyTrips 沒帶自訂目的地原文，比對時從本機草稿補
    const map: Record<string, string | undefined> = {};
    for (const t of trips.value) {
      try {
        const raw = localStorage.getItem(`tripfly_planner_v2_${t.id}`);
        map[t.id] = raw ? (JSON.parse(raw)?.customDestination as string | undefined) : undefined;
      } catch {
        map[t.id] = undefined;
      }
    }
    customDestOf.value = map;
  },
  { immediate: true },
);

const day = computed(() => props.itinerary.days.find((d) => d.dayNumber === props.dayNumber));
const grouped = computed(() => {
  const same: MyTripSummary[] = [];
  const other: MyTripSummary[] = [];
  for (const t of trips.value) {
    const match = routeMatchesTrip(
      { cityId: props.itinerary.cityId, customDestination: props.itinerary.customDestination },
      { cityId: t.cityId, customDestination: customDestOf.value[t.id] },
    );
    (match ? same : other).push(t);
  }
  return { same, other };
});
const showOther = ref(false);
watch(() => props.open, () => (showOther.value = false));
</script>

<template>
<BottomSheet :open="open" label="把這天加到我的行程" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg" @close="emit('close')">
  <div class="space-y-4" data-scroll-lock-allow data-testid="add-day-sheet">
    <div class="flex items-start justify-between gap-3">
      <div>
        <h3 class="text-card font-bold text-[#3D2C24]">把 DAY {{ String(dayNumber).padStart(2, "0") }} 加到我的行程</h3>
        <p class="text-desc mt-0.5 break-words text-[#736862]">{{ day?.title }}・{{ day?.stops.length || 0 }} 站</p>
        <p class="text-desc mt-1 text-[#736862]">選一份行程，下一步再選放第幾天、取代或接在後面。</p>
      </div>
      <button type="button" aria-label="關閉" class="btn-icon-md btn-close" @click="emit('close')"><CloseIcon :size="18" /></button>
    </div>

    <div v-if="grouped.same.length" class="space-y-2">
      <p class="text-label font-semibold text-[#3D2C24]">{{ itinerary.cityName }} 的行程</p>
      <button
        v-for="t in grouped.same"
        :key="t.id"
        type="button"
        data-testid="add-day-trip"
        class="flex w-full items-center justify-between gap-3 rounded-xl border-[1.5px] border-[#DDD3C4] bg-white px-4 py-3 text-left transition-colors hover:border-[#3D2C24]"
        @click="emit('pickTrip', t.id)"
      >
        <span class="min-w-0">
          <span class="text-body block truncate font-semibold text-[#3D2C24]">{{ t.title }}</span>
          <span class="text-mini block text-[#736862]">{{ t.daysCount }} 天・{{ t.stopsCount }} 站<template v-if="t.startDate">・{{ t.startDate }} 出發</template></span>
        </span>
        <span class="text-desc shrink-0 font-semibold text-[#4A6B5D]">選這份 →</span>
      </button>
    </div>
    <p v-else class="text-desc rounded-xl bg-[#FAF8F3] px-3 py-2.5 text-[#736862]">
      這台裝置上還沒有{{ itinerary.cityName }}的行程，可以直接用這天開一份新的。
    </p>

    <div v-if="grouped.other.length">
      <button type="button" data-testid="add-day-other-toggle" class="text-desc text-[#736862] underline-offset-2 hover:underline" @click="showOther = !showOther">
        {{ showOther ? "收起" : `其他目的地的行程（${grouped.other.length}）` }}
      </button>
      <div v-if="showOther" class="mt-2 space-y-2">
        <button
          v-for="t in grouped.other"
          :key="t.id"
          type="button"
          data-testid="add-day-trip-other"
          class="flex w-full items-center justify-between gap-3 rounded-xl border-[1.5px] border-dashed border-[#DDD3C4] bg-white px-4 py-3 text-left transition-colors hover:border-[#3D2C24]"
          @click="emit('pickTrip', t.id)"
        >
          <span class="min-w-0">
            <span class="text-body block truncate font-semibold text-[#3D2C24]">{{ t.title }}</span>
            <span class="text-desc block text-[#B84A27]">目的地是{{ t.destination }}，跟這條路線不同</span>
          </span>
          <span class="text-desc shrink-0 text-[#736862]">還是加 →</span>
        </button>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2 border-t border-[#EDE6DA] pt-3">
      <button type="button" class="btn-line h-10 px-4 text-label" @click="emit('close')">取消</button>
      <span class="flex-1"></span>
      <button type="button" data-testid="add-day-new-trip" class="btn-ink doodle-press h-10 px-5 text-label" @click="emit('newTrip')">
        只用這天開新行程
      </button>
    </div>
  </div>
</BottomSheet>
</template>
