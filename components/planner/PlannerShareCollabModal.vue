<script setup lang="ts">
import LoadingSpinner from "~/components/ui/LoadingSpinner.vue";
import { lockBodyScroll, unlockBodyScroll } from "~/composables/useBodyScrollLock";
const props = defineProps<{
  open: boolean;
  creating: boolean;
  tripGuideShareUrl: string;
  collabEditShareUrl: string;
  copiedLinkType: "" | "trip" | "collab";
  cloudStorageMode: string;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "copy", type: "trip" | "collab"): void;
  (e: "open-guide"): void;
  (e: "open-wish-pool"): void;
}>();

const dialogRef = ref<HTMLElement | null>(null);
const closeButtonRef = ref<HTMLButtonElement | null>(null);
let previouslyFocused: HTMLElement | null = null;

function onKeydown(event: KeyboardEvent) {
  if (!props.open) return;
  if (event.key === "Escape") {
    event.preventDefault();
    emit("close");
    return;
  }
  if (event.key === "Tab" && dialogRef.value) {
    const focusable = dialogRef.value.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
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

watch(
  () => props.open,
  async (open) => {
    if (!import.meta.client) return;
    if (open) {
      lockBodyScroll();
      previouslyFocused = document.activeElement as HTMLElement | null;
      document.addEventListener("keydown", onKeydown);
      await nextTick();
      closeButtonRef.value?.focus({ preventScroll: true });
    } else {
      unlockBodyScroll();
      document.removeEventListener("keydown", onKeydown);
      previouslyFocused?.focus?.({ preventScroll: true });
      previouslyFocused = null;
    }
  },
);

onBeforeUnmount(() => {
  if (props.open) unlockBodyScroll();
  if (import.meta.client) document.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex touch-none items-center justify-center bg-[#1E3240]/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-collab-title"
      @click.self="emit('close')"
    >
      <div ref="dialogRef" class="w-full max-w-lg rounded-2xl bg-white border border-[#D7E1E8] shadow-xl overflow-hidden">
        <div class="px-5 py-4 border-b border-[#E6EEF3] flex items-center justify-between gap-3">
          <div>
            <p class="text-mini font-mono-num uppercase tracking-[0.16em] text-[#4A6B5D] font-semibold">
              SHARE &amp; COLLABORATE
            </p>
            <h2 id="share-collab-title" class="text-card font-bold text-[#1E3240] mt-0.5">
              分享給旅伴・邀請一起共編
            </h2>
          </div>
          <button
            ref="closeButtonRef"
            type="button"
            class="rounded-full border border-[#D7E1E8] text-[#5D7485] hover:text-[#1E3240] flex items-center justify-center btn-h-sm btn-icon-sm"
            aria-label="關閉視窗"
            @click="emit('close')"
          >
            ×
          </button>
        </div>

        <div class="text-desc p-5 space-y-4">
          <div v-if="creating" class="flex justify-center py-6">
            <LoadingSpinner size="md" label="正在建立雲端同步行程…" />
          </div>
          <template v-else>
            <!-- 連結 ①：出門手冊（給旅伴看／存成手機 PWA） -->
            <div class="rounded-xl border border-[#D7E1E8] bg-[#F4F7F9]/70 p-4 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-semibold text-[#1E3240]">① 出門手冊連結（只能看、會自動更新）</span>
                <span class="text-mini shrink-0 whitespace-nowrap rounded-full bg-[#E3ECE6] text-[#4A6B5D] px-2 py-0.5">
                  適合傳 LINE 群組
                </span>
              </div>
              <p class="text-desc text-[#5D7485]">
                旅伴點開就是無導覽列的手機出門手冊，能看倒數、導航、票券與登機證，也不會誤刪你的行程；你改完後大家重整就是最新版。
              </p>
              <div class="flex items-center gap-2 pt-1">
                <input
                  :value="tripGuideShareUrl"
                  type="text"
                  readonly
                  class="text-body input input-sm flex-1 min-w-0"
                />
                <button
                  type="button"
                  class="btn btn-brand btn-pill shrink-0 font-medium btn-sm btn-h-sm"
                  @click="emit('copy', 'trip')"
                >
                  {{ copiedLinkType === "trip" ? "✓ 已複製" : "複製連結" }}
                </button>
              </div>
            </div>

            <!-- 連結 ②：免登入共編連結 -->
            <div
              v-if="collabEditShareUrl"
              class="rounded-xl border border-[#4A6B5D]/35 bg-[#E3ECE6]/35 p-4 space-y-2"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-semibold text-[#1E3240]">② 邀請旅伴一起排（免登入共編）</span>
                <span class="text-mini shrink-0 whitespace-nowrap rounded-full bg-white border border-[#4A6B5D]/30 text-[#4A6B5D] px-2 py-0.5">
                  可共同編輯
                </span>
              </div>
              <p class="text-desc text-[#5D7485]">
                拿到這條連結的旅伴免註冊就能一起拖曳景點、填飯店與航班，系統會自動同步回同一份行程並防止互相覆蓋。
              </p>
              <div class="flex items-center gap-2 pt-1">
                <input
                  :value="collabEditShareUrl"
                  type="text"
                  readonly
                  class="text-body input input-sm flex-1 min-w-0"
                />
                <button
                  type="button"
                  class="shrink-0 rounded-full bg-[#4A6B5D] hover:bg-[#3A574B] text-white px-3.5 font-medium transition-colors btn-h-sm"
                  @click="emit('copy', 'collab')"
                >
                  {{ copiedLinkType === "collab" ? "✓ 已複製" : "複製共編連結" }}
                </button>
              </div>
              <!-- 許願池入口：旅伴打開共編連結就能丟想去的地方、按 +1 -->
              <div class="flex flex-wrap items-center justify-between gap-2 border-t border-[#4A6B5D]/20 pt-3">
                <p class="text-desc min-w-0 flex-1 basis-52 text-[#5D7485]">
                  <span class="font-semibold text-[#1E3240]">許願池</span>：還沒決定去哪？旅伴用這條連結就能丟想去的地方、按「我也想去」，最多人想去的再排進行程。
                </p>
                <button
                  type="button"
                  class="shrink-0 rounded-full border border-[#4A6B5D] bg-white px-3.5 font-medium text-[#385347] transition-colors hover:bg-[#E3ECE6] btn-h-sm"
                  data-testid="collab-open-wish-pool"
                  @click="emit('open-wish-pool')"
                >
                  打開許願池
                </button>
              </div>
            </div>

            <div class="text-desc flex flex-col items-start gap-1.5 pt-1 text-[#7B91A1] sm:flex-row sm:items-center sm:justify-between">
              <span class="leading-relaxed">
                {{
                  cloudStorageMode === "cloudflare-kv"
                    ? "行程已永久保存在雲端，換手機也能繼續看。"
                    : "行程已先存在雲端，換手機也能繼續看。"
                }}
              </span>
              <button
                type="button"
                class="shrink-0 whitespace-nowrap text-[#4A6B5D] font-medium hover:underline"
                @click="
                  emit('close');
                  emit('open-guide');
                "
              >
                直接預覽出門手冊 →
              </button>
            </div>
          </template>
        </div>
      </div>
    </div>
  </Teleport>
</template>
