<script setup lang="ts">
// 分帳本獨立頁：用分帳連結（#key=）打開；金鑰記在這台裝置，之後直接打開網址也行
import { computed, onMounted, ref } from "vue";
import SplitBillPanel from "~/components/split/SplitBillPanel.vue";
import SplitShareButton from "~/components/split/SplitShareButton.vue";
import { SPLIT_KEY_STORAGE_PREFIX, splitKeyFromHash, splitShareUrl } from "~/utils/splitLinks";

useSeoMeta({ title: "旅行分帳" });
useHead({ meta: [{ name: "robots", content: "noindex, nofollow" }] });

const route = useRoute();
const bookId = computed(() => String(route.params.id || "").toLowerCase());
const editKey = ref("");
const ready = ref(false);

onMounted(() => {
  const fromHash = splitKeyFromHash(window.location.hash);
  let stored = "";
  try { stored = localStorage.getItem(SPLIT_KEY_STORAGE_PREFIX + bookId.value) || ""; } catch { /* 無痕模式 */ }
  editKey.value = fromHash || stored;
  if (fromHash) {
    try { localStorage.setItem(SPLIT_KEY_STORAGE_PREFIX + bookId.value, fromHash); } catch { /* 存不了沒關係 */ }
  }
  ready.value = true;
});

const shareUrl = computed(() => (editKey.value && import.meta.client ? splitShareUrl(window.location.origin, bookId.value, editKey.value) : ""));
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-lg px-4 pb-16 pt-6">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
      <NuxtLink to="/split" class="text-desc text-[#566C7C] hover:text-[#1E3240]">＋ 開新帳本</NuxtLink>
      <SplitShareButton v-if="shareUrl" :url="shareUrl" />
    </div>
    <SplitBillPanel v-if="ready && editKey" :book-id="bookId" :edit-key="editKey" />
    <div v-else-if="ready" class="rounded-[20px] border border-[#E6EEF3] bg-white p-5">
      <p class="text-body text-[#1E3240]">要用旅伴傳給你的分帳連結打開，才看得到這本帳。</p>
    </div>
  </div>
</template>
