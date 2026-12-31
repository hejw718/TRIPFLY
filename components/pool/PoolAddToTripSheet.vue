<script setup lang="ts">
import CloseIcon from "~/components/ui/CloseIcon.vue";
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
      <div class="flex shrink-0 items-start justify-between gap-3">
        <div>
          <h2 class="text-card font-bold text-[#3D2C24]">加進我的行程</h2>
          <p class="mt-0.5 text-desc text-[#736862]">把「{{ placeName }}」加到哪一份？</p>
        </div>
        <button type="button" aria-label="關閉" class="btn-icon-md btn-close" @click="emit('close')"><CloseIcon :size="18" /></button>
      </div>

      <p v-if="loaded && !sorted.length" class="text-desc rounded-xl bg-[#FAF8F3] px-4 py-3 text-[#736862]">
        這台裝置上還沒有行程。先建一份，再回來把想去的加進來。
      </p>

      <div v-else class="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain" data-scroll-lock-allow>
        <button
          v-for="t in sorted"
          :key="t.id"
          type="button"
          class="flex w-full items-center justify-between gap-3 rounded-xl border-[1.5px] border-[#DDD3C4] bg-white px-4 py-3 text-left transition-colors hover:border-[#3D2C24]"
          @click="emit('pick', t.id)"
        >
          <span class="min-w-0">
            <span class="block truncate text-body font-semibold text-[#3D2C24]">{{ t.title }}</span>
            <span class="text-mini text-[#736862]">
              {{ t.destination }}・{{ t.daysCount }} 天・{{ t.stopsCount }} 站
              <template v-if="t.startDate">・{{ t.startDate }}</template>
            </span>
          </span>
          <span
            v-if="!sameCity(t)"
            class="shrink-0 rounded-full border border-[#3D2C24]/30 bg-[#F5E6C4] px-2.5 py-0.5 text-mini font-semibold text-[#3D2C24]"
          >
            不同城市
          </span>
          <span v-else class="text-desc shrink-0 font-semibold text-[#4A6B5D]">選這份 →</span>
        </button>
      </div>

      <NuxtLink
        to="/"
        @click="trackEvent('trip_create_start', { entry: 'pool_new_trip' })"
        class="btn-line h-11 w-full text-label"
      >
        ＋ 建一份新行程
      </NuxtLink>
    </div>
  </BottomSheet>
</template>
