<script setup lang="ts">
// 破壞性操作（刪除／下架等）共用確認對話框：
// 白話說明刪的是什麼、取消／刪除兩顆按鈕、刪除為危險色。
// 開啟時先聚焦「取消」，避免誤按 Enter 直接刪掉；Esc 或點背景等同取消。
const props = withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    /** danger＝刪除類紅色；primary＝非破壞性確認（如遠距離站點）用品牌綠 */
    tone?: "danger" | "primary";
    /** 第三個選擇（例如「仍要修改」）；有給時三顆按鈕直排 */
    secondaryLabel?: string;
  }>(),
  { confirmLabel: "刪除", cancelLabel: "取消", tone: "danger" },
);

const emit = defineEmits<{
  (e: "confirm"): void;
  (e: "cancel"): void;
  (e: "secondary"): void;
}>();

const dialogRef = ref<HTMLElement | null>(null);
const cancelButtonRef = ref<HTMLButtonElement | null>(null);
let previouslyFocused: HTMLElement | null = null;

function onKeydown(event: KeyboardEvent) {
  if (!props.open) return;
  if (event.key === "Escape") {
    event.preventDefault();
    emit("cancel");
    return;
  }
  if (event.key === "Tab" && dialogRef.value) {
    const focusable = dialogRef.value.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  }
}

// 開啟時鎖背景捲動（與 Bottom Sheet 共用 refcount 鎖）：
// 從抽屜切換到確認窗時鎖不中斷，關閉後精準還原原本 scrollY，不閃、不噴回頁頂。
let scrollLocked = false;

watch(
  () => props.open,
  async (open) => {
    if (!import.meta.client) return;
    if (open) {
      previouslyFocused = document.activeElement as HTMLElement | null;
      document.addEventListener("keydown", onKeydown);
      if (!scrollLocked) {
        lockBodyScroll();
        scrollLocked = true;
      }
      await nextTick();
      cancelButtonRef.value?.focus({ preventScroll: true });
    } else {
      document.removeEventListener("keydown", onKeydown);
      if (scrollLocked) {
        unlockBodyScroll();
        scrollLocked = false;
      }
      // 原觸發元素可能已隨抽屜卸載，focus 已卸載節點會造成捲動跳動
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
      previouslyFocused = null;
    }
  },
);

onBeforeUnmount(() => {
  if (!import.meta.client) return;
  document.removeEventListener("keydown", onKeydown);
  if (scrollLocked) {
    unlockBodyScroll();
    scrollLocked = false;
  }
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[80] flex items-center justify-center bg-[#1E3240]/45 backdrop-blur-[2px] p-4"
      @click.self="emit('cancel')"
    >
      <div
        ref="dialogRef"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        class="w-full max-w-sm rounded-2xl bg-white border border-[#D7E1E8] shadow-xl overflow-hidden"
      >
        <div class="px-5 pt-5 pb-4 space-y-2">
          <h2
            id="confirm-dialog-title"
            class="font-editorial text-base font-bold text-[#1E3240]"
          >
            {{ title }}
          </h2>
          <p id="confirm-dialog-message" class="text-sm leading-relaxed text-[#5D7485]">
            {{ message }}
          </p>
        </div>
        <div class="flex gap-2 px-5 pb-5" :class="secondaryLabel ? 'flex-col-reverse' : ''">
          <button
            ref="cancelButtonRef"
            type="button"
            class="flex-1 rounded-full border border-[#C9D6DF] bg-white font-medium text-[#3C5464] transition-colors hover:border-[#1E3240] hover:text-[#1E3240] btn-h-md"
            @click="emit('cancel')"
          >
            {{ cancelLabel }}
          </button>
          <button
            v-if="secondaryLabel"
            type="button"
            class="flex-1 rounded-full border border-[#4A6B5D]/50 bg-white font-medium text-[#385347] transition-colors hover:border-[#4A6B5D] hover:bg-[#E3ECE6]/50 btn-h-md"
            @click="emit('secondary')"
          >
            {{ secondaryLabel }}
          </button>
          <button
            type="button"
            class="flex-1 rounded-full font-medium text-white transition-colors btn-h-md"
            :class="tone === 'primary' ? 'bg-[#4A6B5D] hover:bg-[#3E5C4F]' : 'bg-[#B84A27] hover:bg-[#9C3D20]'"
            @click="emit('confirm')"
          >
            {{ confirmLabel }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
