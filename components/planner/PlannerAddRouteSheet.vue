<script setup lang="ts">
// 從攻略加一天進來：選放第幾天、取代那天或接在後面，或新增一天放到最後
import { computed, ref, watch } from "vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import AppIcon from "~/components/ui/AppIcon.vue";
import type { RouteDay, RouteInsertMode } from "~/utils/routeDayInsert";

const props = defineProps<{
  open: boolean;
  route: RouteDay | null;
  /** 每天目前的景點數（不含住宿），用來提示會不會蓋掉東西 */
  dayStopCounts: number[];
  dayLabels: string[];
  defaultTarget: { mode: RouteInsertMode; dayIndex?: number };
  destinationMismatch: boolean;
}>();
const emit = defineEmits<{
  close: [];
  confirm: [target: { mode: RouteInsertMode; dayIndex?: number }];
}>();

// 選項：每天一個（取代／接在後面二選一）＋新增一天
const choice = ref<string>("new-end");
const dayMode = ref<"replace" | "append">("append");
watch(
  () => props.open,
  (open) => {
    if (!open) return;
    const t = props.defaultTarget;
    choice.value = t.mode === "new-end" || t.dayIndex === undefined ? "new-end" : String(t.dayIndex);
    // 有景點的天預設接在後面，不會不小心蓋掉；要取代自己選
    dayMode.value = "append";
  },
  { immediate: true },
);
const pickedIndex = computed(() => (choice.value === "new-end" ? undefined : Number(choice.value)));
// 選到空的天，取代跟接在後面一樣，直接用取代（會順便帶路線標題）
const pickedHasStops = computed(() => pickedIndex.value !== undefined && (props.dayStopCounts[pickedIndex.value] || 0) > 0);
const effectiveMode = computed<RouteInsertMode>(() =>
  pickedIndex.value === undefined ? "new-end" : pickedHasStops.value ? dayMode.value : "replace",
);
const summary = computed(() => {
  const n = props.route?.stops.length || 0;
  if (pickedIndex.value === undefined) return `新增 D${props.dayLabels.length + 1}，放入 ${n} 站`;
  const label = props.dayLabels[pickedIndex.value];
  if (!pickedHasStops.value) return `放進 ${label}（目前沒有景點）`;
  return effectiveMode.value === "replace"
    ? `${label} 原本的 ${props.dayStopCounts[pickedIndex.value]} 個景點會換掉（住宿站保留，可復原）`
    : `接在 ${label} 最後一個景點後面，共 ${props.dayStopCounts[pickedIndex.value] + n} 站`;
});
</script>

<template>
<BottomSheet :open="open && !!route" label="加入攻略的一天" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg" @close="emit('close')">
  <div v-if="route" class="space-y-4" data-scroll-lock-allow data-testid="add-route-sheet">
    <div>
      <h3 class="text-card font-bold text-[#3D2C24]">加入：{{ route.title }}</h3>
      <p class="text-desc mt-0.5 break-words text-[#736862]">來自「{{ route.sourceTitle }}」DAY {{ String(route.dayNumber).padStart(2, "0") }}・{{ route.stops.length }} 站</p>
      <p class="text-desc mt-1 break-words text-[#736862]">{{ route.places.map((p) => p.name).join(" → ") }}</p>
    </div>

    <p v-if="destinationMismatch" role="status" class="text-desc rounded-xl bg-[#FFF6E5] px-3 py-2 text-[#8A5A00]">
      <AppIcon name="warning" :size="14" /> 這條路線的目的地跟這份行程不同，確認一下是不是選錯行程。
    </p>

    <div class="space-y-1.5">
      <span class="text-label block font-medium text-[#3D2C24]">放到哪一天</span>
      <div class="flex flex-wrap gap-1.5" role="radiogroup" aria-label="放到哪一天">
        <button
          v-for="(label, i) in dayLabels"
          :key="i"
          type="button"
          role="radio"
          :aria-checked="choice === String(i)"
          :data-testid="`add-route-day-${i}`"
          class="text-desc rounded-full border px-3 py-1.5 transition-colors"
          :class="choice === String(i)
            ? 'border-[#4A6B5D] bg-[#DCEFE0] text-[#385347] font-semibold'
            : 'border-[#DDD3C4] text-[#736862] hover:border-[#4A6B5D]'"
          @click="choice = String(i)"
        >
          {{ label }}<span class="ml-1 text-[#736862]">{{ dayStopCounts[i] ? `${dayStopCounts[i]} 站` : "空" }}</span>
        </button>
        <button
          type="button"
          role="radio"
          :aria-checked="choice === 'new-end'"
          data-testid="add-route-day-new"
          class="text-desc rounded-full border border-dashed px-3 py-1.5 transition-colors"
          :class="choice === 'new-end'
            ? 'border-[#4A6B5D] bg-[#DCEFE0] text-[#385347] font-semibold'
            : 'border-[#CFC3B1] text-[#736862] hover:border-[#4A6B5D]'"
          @click="choice = 'new-end'"
        >
          ＋ 新增一天
        </button>
      </div>
    </div>

    <div v-if="pickedHasStops" class="space-y-1.5">
      <span class="text-label block font-medium text-[#3D2C24]">這天已經有景點</span>
      <div class="flex flex-wrap gap-1.5" role="radiogroup" aria-label="取代或接在後面">
        <button
          v-for="opt in ([['append', '接在後面'], ['replace', '取代這天']] as const)"
          :key="opt[0]"
          type="button"
          role="radio"
          :data-testid="`add-route-mode-${opt[0]}`"
          :aria-checked="dayMode === opt[0]"
          class="text-desc rounded-full border px-3 py-1.5 transition-colors"
          :class="dayMode === opt[0]
            ? 'border-[#4A6B5D] bg-[#DCEFE0] text-[#385347] font-semibold'
            : 'border-[#DDD3C4] text-[#736862] hover:border-[#4A6B5D]'"
          @click="dayMode = opt[0]"
        >
          {{ opt[1] }}
        </button>
      </div>
    </div>

    <p class="text-desc text-[#385347]" data-testid="add-route-summary">{{ summary }}</p>

    <div class="flex flex-wrap items-center gap-2 border-t border-[#EDE6DA] pt-3">
      <span class="flex-1"></span>
      <button type="button" class="btn btn-pill font-medium btn-sm btn-h-sm" @click="emit('close')">取消</button>
      <button
        type="button"
        data-testid="add-route-confirm"
        class="btn btn-brand btn-pill font-medium btn-sm btn-h-sm"
        @click="emit('confirm', { mode: effectiveMode, dayIndex: pickedIndex })"
      >
        加入行程
      </button>
    </div>
  </div>
</BottomSheet>
</template>
