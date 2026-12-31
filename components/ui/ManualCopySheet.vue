<script setup lang="ts">
import CloseIcon from "~/components/ui/CloseIcon.vue";
// 自動複製失敗時的備案：把要複製的文字放在已全選的框裡，讓使用者長按／Ctrl+C 自己複製
import BottomSheet from "~/components/ui/BottomSheet.vue";

const props = defineProps<{ text: string; title?: string }>();
const emit = defineEmits<{ (e: "close"): void }>();
const areaRef = ref<HTMLTextAreaElement | null>(null);

function selectAll() {
  const area = areaRef.value;
  if (!area) return;
  area.focus({ preventScroll: true });
  area.select();
  area.setSelectionRange(0, area.value.length);
}

watch(
  () => props.text,
  async (text) => {
    if (!text || !import.meta.client) return;
    await nextTick();
    selectAll();
  },
  { immediate: true },
);
</script>

<template>
  <BottomSheet :open="Boolean(text)" label="手動複製" panel-class="sm:max-w-md" @close="emit('close')">
    <div class="space-y-3 px-5 pb-1 pt-2">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-card font-bold text-[#3D2C24]">{{ title || "沒辦法自動複製" }}</h2>
        <button type="button" aria-label="關閉" class="btn-icon-md btn-close" @click="emit('close')"><CloseIcon :size="18" /></button>
      </div>
      <p class="text-desc leading-relaxed text-[#736862]">
        這個瀏覽器不讓網頁自動複製。下面已經幫你全選，長按（電腦按 Ctrl+C／⌘C）就能複製。
      </p>
      <textarea
        ref="areaRef"
        :value="text"
        readonly
        rows="3"
        aria-label="要複製的內容"
        class="w-full resize-none rounded-xl border-[1.5px] border-[#DDD3C4] bg-[#FAF8F3] p-3 text-body leading-relaxed text-[#3D2C24] break-all focus:border-[#3D2C24] focus:outline-none"
        @focus="selectAll"
        @click="selectAll"
      ></textarea>
      <div class="flex justify-end">
        <button
          type="button"
          class="btn-ink doodle-press h-10 px-5 text-label"
          @click="emit('close')"
        >
          好
        </button>
      </div>
    </div>
  </BottomSheet>
</template>
