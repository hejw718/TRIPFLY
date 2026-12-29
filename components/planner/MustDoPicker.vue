<script setup lang="ts">
import { computed } from "vue";
import {
  mustDoCapacityHint,
  mustDoFullDayRoom,
  mustDoFullDays,
  mustDoLocked,
  type MustDoOption,
} from "~/data/mustDoOptions";

// 新建行程「這趟最想做的事」：分「整天」「半天」兩組，一行高的勾選卡（名稱＋右側圓勾）。
// 遠的（樂園、近郊一日遊）要有完整天才能選：名額只在整天組標題寫一次，用完就淡掉鎖住
const props = defineProps<{
  options: MustDoOption[];
  selectedIds: string[];
  days: number;
  cityName: string;
  /** 只排當地：每天都是完整天 */
  localRoute?: boolean;
  /** 兩城市行程：換城市那天不算完整天 */
  multiCity?: boolean;
  /** 合併區塊內使用：標題由外層統一給，這裡不重複 */
  embedded?: boolean;
}>();
defineEmits<{ toggle: [id: string] }>();

const fullOptions = computed(() => props.options.filter((o) => o.kind !== "halfDay"));
const halfOptions = computed(() => props.options.filter((o) => o.kind === "halfDay"));
const fullDays = computed(() => mustDoFullDays(props.options, props.selectedIds));
const room = computed(() => mustDoFullDayRoom(props.days, props.localRoute, props.multiCity));
const hint = computed(() => mustDoCapacityHint(props.days, fullDays.value, room.value, props.multiCity));
const isLocked = (opt: MustDoOption) => mustDoLocked(opt, props.selectedIds, fullDays.value, room.value);
const isOn = (opt: MustDoOption) => props.selectedIds.includes(opt.id);
const fullNote = computed(() => {
  if (hint.value?.over) return hint.value.text;
  if (room.value === 0) return `${props.days} 天沒有完整天，加天數才能選`;
  if (fullDays.value >= room.value) return "名額用完，加天數才能再選";
  return "";
});
</script>

<template>
  <fieldset v-if="options.length" class="min-w-0" data-testid="must-do-picker">
    <legend v-if="!embedded" class="text-card font-bold text-[#3D2C24]">{{ cityName }}這趟最想做的事</legend>
    <p v-if="!embedded" class="text-desc mt-0.5 text-[#736862]">勾了優先排進去，其他天自動排</p>

    <template v-for="group in [{ key: 'full', title: '整天', sub: '樂園・近郊一日遊', items: fullOptions }, { key: 'half', title: '半天', sub: '市區景點', items: halfOptions }]" :key="group.key">
      <div v-if="group.items.length" class="mt-4">
        <div class="flex items-baseline justify-between gap-2">
          <p class="text-label font-semibold text-[#3D2C24]">
            {{ group.title }}<span class="text-mini ml-1.5 font-normal text-[#736862]">{{ group.sub }}</span>
          </p>
          <span
            v-if="group.key === 'full'"
            class="text-mini shrink-0 rounded-full px-2 py-0.5 font-mono-num font-medium"
            :class="hint?.over ? 'bg-[#FDF6F3] text-[#B84A27]' : 'bg-[#F2EDE4] text-[#736862]'"
            data-testid="must-do-quota"
          >已選 {{ fullDays }}／{{ room }} 天</span>
        </div>
        <div
          class="mt-2 grid grid-cols-2 gap-2"
          :class="embedded ? '' : 'sm:grid-cols-3'"
        >
          <label
            v-for="opt in group.items"
            :key="opt.id"
            class="flex h-12 items-center justify-between gap-2 rounded-xl border px-3 transition-colors focus-within:ring-2 focus-within:ring-[#4A6B5D]/50"
            :class="isOn(opt)
              ? 'cursor-pointer border-[#4A6B5D] bg-[#DCEFE0]'
              : isLocked(opt)
                ? 'cursor-not-allowed border-[#EDE6DA] bg-[#FAF8F3] text-[#A9B8C3]'
                : 'cursor-pointer border-[#DDD3C4] bg-white hover:border-[#9DB8A8]'"
            :data-testid="`must-do-${opt.id}`"
          >
            <input
              type="checkbox"
              class="sr-only"
              :checked="isOn(opt)"
              :disabled="isLocked(opt)"
              @change="$emit('toggle', opt.id)"
            />
            <span class="text-body min-w-0 truncate font-medium" :class="isLocked(opt) ? '' : 'text-[#3D2C24]'">{{ opt.label }}</span>
            <span
              aria-hidden="true"
              class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-mini leading-none"
              :class="isOn(opt) ? 'border-[#4A6B5D] bg-[#4A6B5D] text-white' : 'border-[#CFC3B1] bg-white text-transparent'"
            >✓</span>
          </label>
        </div>
        <p
          v-if="group.key === 'full' && fullNote"
          class="text-desc mt-1.5"
          :class="hint?.over ? 'font-medium text-[#B84A27]' : 'text-[#736862]'"
          role="status"
          data-testid="must-do-hint"
        >{{ fullNote }}</p>
      </div>
    </template>
  </fieldset>
</template>
