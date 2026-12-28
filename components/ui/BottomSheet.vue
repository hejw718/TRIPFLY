<script setup lang="ts">
// 全站共用 Bottom Sheet：遮罩、鎖背景捲動、關閉方式都包在這裡。
// 開新彈窗一律用這個元件，不要再手刻 fixed inset-0，
// 才不會漏接捲動鎖定（調整今日選單曾因此背景可滑）。
import { onBeforeUnmount, watch } from "vue";
import { lockBodyScroll, unlockBodyScroll } from "~/composables/useBodyScrollLock";
import { useVisualViewport } from "~/composables/useVisualViewport";
const vv = useVisualViewport();

const props = defineProps<{
  open: boolean;
  label: string;
  panelClass?: string;
  panelId?: string;
}>();
const emit = defineEmits<{ (e: "close"): void }>();

watch(
  () => props.open,
  (open) => {
    if (open) lockBodyScroll();
    else unlockBodyScroll();
  },
);
onBeforeUnmount(() => {
  if (props.open) unlockBodyScroll();
});
</script>

<template>
  <!-- Teleport 到 body：頁面轉場的 transform 會讓 fixed 以轉場容器為基準，sheet 會錯位 -->
  <Teleport to="body">
  <div
    v-if="open"
    class="fixed inset-x-0 top-0 z-[70] flex h-full touch-none items-end justify-center bg-[#233034]/45 backdrop-blur-[2px] sm:items-center sm:p-4"
    :style="vv.height.value ? { height: `${vv.height.value}px`, transform: `translateY(${vv.offsetTop.value}px)` } : undefined"
    @click.self="emit('close')"
  >
    <div
      :id="panelId"
      role="dialog"
      aria-modal="true"
      :aria-label="label"
      class="flex max-h-[92%] w-full flex-col overscroll-contain rounded-t-3xl bg-white shadow-xl sm:max-h-[88dvh] sm:rounded-3xl"
      :class="panelClass"
      style="padding-bottom: calc(24px + env(safe-area-inset-bottom))"
    >
      <div class="flex shrink-0 justify-center pt-2.5 pb-1" aria-hidden="true">
        <span class="h-1.5 w-10 rounded-full bg-[#DDD3C4]"></span>
      </div>
      <slot />
    </div>
  </div>
  </Teleport>
</template>
