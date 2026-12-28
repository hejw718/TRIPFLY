<script setup lang="ts">
// 複製分帳連結給旅伴（獨立頁與規劃器面板共用）；瀏覽器擋自動複製時跳手動複製
import { ref } from "vue";
import ManualCopySheet from "~/components/ui/ManualCopySheet.vue";
import { copyText } from "~/utils/clipboard";

const props = defineProps<{ url: string }>();
const copied = ref(false);
const manual = ref("");

async function copy() {
  if (!props.url) return;
  if (await copyText(props.url)) {
    copied.value = true;
    setTimeout(() => (copied.value = false), 3000);
  } else {
    manual.value = props.url;
  }
}
</script>

<template>
  <button
    type="button"
    class="h-9 px-4 text-label"
    :class="copied ? 'inline-flex shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#5E806C] bg-[#DCEFE0] font-bold text-[#3D2C24]' : 'btn-line'"
    data-testid="split-share"
    @click="copy"
  >
    {{ copied ? "✓ 已複製連結" : "複製分帳連結給旅伴" }}
  </button>
  <ManualCopySheet :text="manual" title="請手動複製分帳連結" @close="manual = ''" />
</template>
