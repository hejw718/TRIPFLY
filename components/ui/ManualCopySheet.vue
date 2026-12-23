<script setup lang="ts">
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
      <h2 class="text-base font-bold text-[#1E3240]">{{ title || "沒辦法自動複製" }}</h2>
      <p class="text-xs leading-relaxed text-[#566C7C]">
        這個瀏覽器不讓網頁自動複製。下面已經幫你全選，長按（電腦按 Ctrl+C／⌘C）就能複製。
      </p>
      <textarea
        ref="areaRef"
        :value="text"
        readonly
        rows="3"
        aria-label="要複製的內容"
        class="w-full resize-none rounded-xl border border-[#D7E1E8] bg-[#F4F7F9] p-3 text-base leading-relaxed sm:text-xs text-[#1E3240] break-all"
        @focus="selectAll"
        @click="selectAll"
      ></textarea>
      <div class="flex justify-end">
        <button
          type="button"
          class="h-9 rounded-full bg-[#1E3240] px-5 text-xs font-semibold text-white hover:bg-[#2C4556]"
          @click="emit('close')"
        >
          好
        </button>
      </div>
    </div>
  </BottomSheet>
</template>
