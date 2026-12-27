<script setup lang="ts">
// 站點總覽「加進我的行程」：選要加到哪一份行程。
// 行程清單只在這台裝置的 localStorage（listMyTrips 與 /my-trips 同一份掃描），
// 所以整個面板是 client-only，SSR 階段不渲染任何行程。
import { computed, ref, watch } from "vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import { listMyTrips, type MyTripSummary } from "~/utils/myTrips";

const props = defineProps<{
  open: boolean;
  /** 要加入的站點（名稱只用來寫標題） */
  placeName: string;
  /** 站點所屬城市：同城市的行程排前面，跨城市的仍然可選（但標出來） */
  placeCityId: string;
}>();
const emit = defineEmits<{ (e: "close"): void; (e: "pick", tripId: string): void }>();
const { trackEvent } = useAnalytics();

const trips = ref<MyTripSummary[]>([]);
const loaded = ref(false);

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    trips.value = listMyTrips();
    loaded.value = true;
  },
  { immediate: true },
);

/** 多城市行程的 cityId 是組合代號（tokyo-kansai），用 includes 才認得出單城的站 */
function sameCity(trip: MyTripSummary): boolean {
  const a = String(trip.cityId || "");
  const b = String(props.placeCityId || "");
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

const sorted = computed(() =>
  [...trips.value].sort((a, b) => Number(sameCity(b)) - Number(sameCity(a))),
);
</script>

<template>
  <BottomSheet
    :open="open"
    :label="`把「${placeName}」加進哪一份行程`"
    panel-class="max-w-lg"
    @close="emit('close')"
  >
    <div class="flex min-h-0 flex-1 flex-col gap-3 px-5 pt-1">
      <div class="shrink-0">
        <h2 class="text-card font-bold text-[#1E3240]">加進我的行程</h2>
        <p class="mt-0.5 text-desc text-[#566C7C]">把「{{ placeName }}」加到哪一份？</p>
      </div>

      <p v-if="loaded && !sorted.length" class="text-desc rounded-2xl bg-[#F4F7F9] px-4 py-3 text-[#566C7C]">
        這台裝置上還沒有行程。先建一份，再回來把想去的加進來。
      </p>

      <div v-else class="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain" data-scroll-lock-allow>
        <button
          v-for="t in sorted"
          :key="t.id"
          type="button"
          class="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#D7E1E8] bg-white px-4 py-3 text-left transition-colors hover:border-[#1E3240]"
          @click="emit('pick', t.id)"
        >
          <span class="min-w-0">
            <span class="block truncate text-body font-medium text-[#1E3240]">{{ t.title }}</span>
            <span class="text-mini text-[#566C7C]">
              {{ t.destination }}・{{ t.daysCount }} 天・{{ t.stopsCount }} 站
              <template v-if="t.startDate">・{{ t.startDate }}</template>
            </span>
          </span>
          <span
            v-if="!sameCity(t)"
            class="shrink-0 rounded-full bg-[#FFF4E0] px-2.5 py-0.5 text-mini text-[#8A6A1E]"
          >
            不同城市
          </span>
        </button>
      </div>

      <NuxtLink
        to="/"
        @click="trackEvent('trip_create_start', { entry: 'pool_new_trip' })"
        class="flex h-11 w-full shrink-0 items-center justify-center rounded-full border border-dashed border-[#C9D6DF] text-label text-[#566C7C] transition-colors hover:border-[#1E3240] hover:text-[#1E3240]"
      >
        建一份新行程
      </NuxtLink>
    </div>
  </BottomSheet>
</template>
