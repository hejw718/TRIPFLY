<script setup lang="ts">
// 第 3 步「排順序」：整天縮成一列一站，七八站一次看得到全部。
// 搬的時候只動暫存順序，按「完成」才一次套用，取消免費。
import { computed, ref, watch } from "vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import CloseIcon from "~/components/ui/CloseIcon.vue";

const props = defineProps<{
  open: boolean;
  stops: Array<{ id: string; name: string; timeLabel?: string }>;
}>();

const emit = defineEmits<{
  close: [];
  apply: [order: number[]];
}>();

type Row = { id: string; name: string; timeLabel?: string; origIndex: number };
const draft = ref<Row[]>([]);
const dragFrom = ref<number | null>(null);
const dragOver = ref<number | null>(null);

watch(
  () => [props.open, props.stops] as const,
  () => {
    if (props.open) {
      draft.value = props.stops.map((s, i) => ({ ...s, origIndex: i }));
      dragFrom.value = null;
      dragOver.value = null;
    }
  },
  { immediate: true, deep: true },
);

const movable = (i: number) => i >= 0 && i < draft.value.length;
const changed = computed(
  () =>
    draft.value.length === props.stops.length &&
    draft.value.some((s, i) => s.origIndex !== i),
);

function move(i: number, dir: -1 | 1) {
  const to = i + dir;
  if (!movable(i) || !movable(to)) return;
  const list = draft.value;
  [list[i], list[to]] = [list[to], list[i]];
}

function onDrop(to: number) {
  const from = dragFrom.value;
  dragFrom.value = null;
  dragOver.value = null;
  if (from === null || from === to || !movable(from) || !movable(to)) return;
  const list = draft.value;
  const [moved] = list.splice(from, 1);
  list.splice(to, 0, moved);
}

function done() {
  if (changed.value) emit("apply", draft.value.map((s) => s.origIndex));
  emit("close");
}
</script>

<template>
  <BottomSheet
    :open="open"
    label="排順序"
    panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg"
    @close="$emit('close')"
  >
    <div data-scroll-lock-allow>
      <div class="flex items-center justify-between">
        <p class="text-card font-bold text-[#3D2C24]">排順序</p>
        <button
          type="button"
          class="btn-icon-md btn-close"
          aria-label="關閉"
          @click="$emit('close')"
        >
          <CloseIcon :size="18" />
        </button>
      </div>
      <p class="text-desc mt-1 text-[#736862]">
        拖曳或用 ↑↓ 調整。按「完成」才重算時間。
      </p>

      <ul data-testid="reorder-list" class="mt-3 space-y-1.5">
        <li
          v-for="(s, i) in draft"
          :key="s.origIndex"
          :draggable="movable(i)"
          class="flex items-center gap-2 rounded-xl border bg-[#FFFDF8] px-2.5 py-2 transition-colors"
          :class="[
            movable(i) ? 'cursor-grab active:cursor-grabbing' : 'opacity-60',
            dragOver === i && dragFrom !== null && dragFrom !== i
              ? 'border-[#4A6B5D] bg-[#DCEFE0]'
              : 'border-[#E8E0D2]',
          ]"
          @dragstart="dragFrom = i"
          @dragover.prevent="dragOver = i"
          @drop.prevent="onDrop(i)"
          @dragend="
            dragFrom = null;
            dragOver = null;
          "
        >
          <span class="text-mini shrink-0 leading-none text-[#A89C90]" aria-hidden="true">⠿</span>
          <span class="text-mini font-mono-num w-5 shrink-0 font-semibold text-[#4A6B5D]">{{ String(i + 1).padStart(2, "0") }}</span>
          <span class="text-body min-w-0 flex-1 truncate font-medium text-[#3D2C24]">{{ s.name }}</span>
          <span v-if="s.timeLabel" class="text-mini font-mono-num shrink-0 text-[#9A8F86]">{{ s.timeLabel }}</span>
          <span class="flex shrink-0 gap-1">
            <button
              type="button"
              class="btn-icon-sm text-[#736862] disabled:opacity-25"
              :disabled="!movable(i) || !movable(i - 1)"
              aria-label="上移"
              @click="move(i, -1)"
            >
              ↑
            </button>
            <button
              type="button"
              class="btn-icon-sm text-[#736862] disabled:opacity-25"
              :disabled="!movable(i) || i >= draft.length - 1"
              aria-label="下移"
              @click="move(i, 1)"
            >
              ↓
            </button>
          </span>
        </li>
      </ul>

      <div class="mt-4 flex gap-2">
        <button
          type="button"
          class="text-body flex-1 rounded-xl border border-[#E8E0D2] py-3 font-medium text-[#736862]"
          @click="$emit('close')"
        >
          取消
        </button>
        <button
          type="button"
          class="text-body flex-1 rounded-xl bg-[#3D2C24] py-3 font-semibold text-white"
          @click="done"
        >
          {{ changed ? "完成" : "沒有改動" }}
        </button>
      </div>
    </div>
  </BottomSheet>
</template>
