<script setup lang="ts">
import CloseIcon from "~/components/ui/CloseIcon.vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import LoadingSpinner from "~/components/ui/LoadingSpinner.vue";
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

const closeButtonRef = ref<HTMLButtonElement | null>(null);
let previouslyFocused: HTMLElement | null = null;

watch(
  () => props.open,
  async (open) => {
    if (!import.meta.client) return;
    if (open) {
      previouslyFocused = document.activeElement as HTMLElement | null;
      await nextTick();
      closeButtonRef.value?.focus({ preventScroll: true });
    } else {
      previouslyFocused?.focus?.({ preventScroll: true });
      previouslyFocused = null;
    }
  },
);
</script>

<template>
  <BottomSheet
    :open="open"
    label="分享給旅伴・邀請一起共編"
    panel-class="overflow-hidden sm:max-w-lg"
    @close="emit('close')"
  >
    <div class="flex shrink-0 items-center justify-between gap-3 border-b border-[#EDE6DA] px-5 pt-2 pb-3">
      <h2 id="share-collab-title" class="text-card font-bold text-[#3D2C24]">
        分享給旅伴・邀請一起共編
      </h2>
      <button
        ref="closeButtonRef"
        type="button"
        class="btn-icon-md btn-close"
        aria-label="關閉視窗"
        @click="emit('close')"
      ><CloseIcon :size="18" /></button>
    </div>

    <div class="text-desc flex-1 space-y-4 overflow-y-auto overscroll-contain p-5" data-scroll-lock-allow>
      <div v-if="creating" class="flex justify-center py-6">
        <LoadingSpinner size="md" label="正在建立雲端同步行程…" />
      </div>
      <template v-else>
        <!-- 連結 ①：出門手冊（給旅伴看／存成手機 PWA） -->
        <div class="rounded-[20px] border-[1.5px] border-[#3D2C24] bg-[#FAF8F3] p-4 space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-bold text-[#3D2C24]">① 出門手冊連結（只能看、會自動更新）</span>
            <span class="text-mini shrink-0 whitespace-nowrap rounded-full border border-[#5E806C] bg-[#DCEFE0] px-2.5 py-0.5 font-semibold text-[#3D2C24]">
              適合傳 LINE 群組
            </span>
          </div>
          <p class="text-desc text-[#736862]">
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
              class="h-9 px-4 text-label"
              :class="copiedLinkType === 'trip' ? 'inline-flex shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#5E806C] bg-[#DCEFE0] font-bold text-[#3D2C24]' : 'btn-ink doodle-press'"
              @click="emit('copy', 'trip')"
            >
              {{ copiedLinkType === "trip" ? "✓ 已複製" : "複製連結" }}
            </button>
          </div>
        </div>

        <!-- 連結 ②：免登入共編連結 -->
        <div
          v-if="collabEditShareUrl"
          class="rounded-[20px] border-[1.5px] border-[#3D2C24] bg-[#DCEFE0]/45 p-4 space-y-2"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-bold text-[#3D2C24]">② 邀請旅伴一起排（免登入共編）</span>
            <span class="text-mini shrink-0 whitespace-nowrap rounded-full border border-[#3D2C24] bg-white px-2.5 py-0.5 font-semibold text-[#3D2C24]">
              可共同編輯
            </span>
          </div>
          <p class="text-desc text-[#736862]">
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
              class="h-9 px-4 text-label"
              :class="copiedLinkType === 'collab' ? 'inline-flex shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#5E806C] bg-[#DCEFE0] font-bold text-[#3D2C24]' : 'btn-ink doodle-press'"
              @click="emit('copy', 'collab')"
            >
              {{ copiedLinkType === "collab" ? "✓ 已複製" : "複製共編連結" }}
            </button>
          </div>
          <!-- 許願池入口：旅伴打開共編連結就能丟想去的地方、按 +1 -->
          <div class="flex flex-wrap items-center justify-between gap-2 border-t border-[#5E806C]/25 pt-3">
            <p class="text-desc min-w-0 flex-1 basis-52 text-[#736862]">
              <span class="font-semibold text-[#3D2C24]">許願池</span>：還沒決定去哪？旅伴用這條連結就能丟想去的地方、按「我也想去」，最多人想去的再排進行程。
            </p>
            <button
              type="button"
              class="btn-line h-9 px-4 text-label"
              data-testid="collab-open-wish-pool"
              @click="emit('open-wish-pool')"
            >
              打開許願池
            </button>
          </div>
        </div>

        <div class="text-desc flex flex-col items-start gap-1.5 pt-1 text-[#736862] sm:flex-row sm:items-center sm:justify-between">
          <span class="leading-relaxed">
            {{
              cloudStorageMode === "cloudflare-kv"
                ? "行程已永久保存在雲端，換手機也能繼續看。"
                : "行程已先存在雲端，換手機也能繼續看。"
            }}
          </span>
          <button
            type="button"
            class="shrink-0 whitespace-nowrap text-[#4A6B5D] font-bold hover:underline"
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
  </BottomSheet>
</template>
