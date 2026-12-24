<script setup lang="ts">
// 分帳本獨立頁：用分帳連結（#key=）打開；金鑰記在這台裝置，之後直接打開網址也行
import { computed, onMounted, ref } from "vue";
import SplitBillPanel from "~/components/split/SplitBillPanel.vue";
import SplitShareButton from "~/components/split/SplitShareButton.vue";
import { useMySplitBooks } from "~/composables/useMySplitBooks";
import { SPLIT_KEY_STORAGE_PREFIX, splitKeyFromHash, splitShareUrl } from "~/utils/splitLinks";

useSeoMeta({ title: "旅行分帳" });
useHead({ meta: [{ name: "robots", content: "noindex, nofollow" }] });

const route = useRoute();
const bookId = computed(() => String(route.params.id || "").toLowerCase());
const editKey = ref("");
const ready = ref(false);
const mine = useMySplitBooks();
const { loginWithGoogle } = useAuth();
// 登入回來只帶路徑：金鑰已記在這台裝置，不要讓 #key= 跟著登入網址送到伺服器
const login = () => loginWithGoogle(`/split/${bookId.value}`);

onMounted(async () => {
  const fromHash = splitKeyFromHash(window.location.hash);
  let stored = "";
  try { stored = localStorage.getItem(SPLIT_KEY_STORAGE_PREFIX + bookId.value) || ""; } catch { /* 無痕模式 */ }
  editKey.value = fromHash || stored;
  if (!editKey.value) {
    // 換了裝置：登入過就從「我的帳本」拿金鑰
    editKey.value = (await mine.loadBooks()).find((b) => b.id === bookId.value)?.editKey || "";
  }
  if (editKey.value && editKey.value !== stored) {
    try { localStorage.setItem(SPLIT_KEY_STORAGE_PREFIX + bookId.value, editKey.value); } catch { /* 存不了沒關係 */ }
  }
  ready.value = true;
});

const shareUrl = computed(() => (editKey.value && import.meta.client ? splitShareUrl(window.location.origin, bookId.value, editKey.value) : ""));
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-lg px-4 pb-16 pt-6">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
      <NuxtLink to="/split?new=1" class="text-desc text-[#566C7C] hover:text-[#1E3240]">＋ 開新帳本</NuxtLink>
      <SplitShareButton v-if="shareUrl" :url="shareUrl" />
    </div>
    <SplitBillPanel v-if="ready && editKey" :book-id="bookId" :edit-key="editKey" />
    <div v-else-if="ready" class="space-y-3 rounded-[20px] border border-[#E6EEF3] bg-white p-5">
      <p class="text-body text-[#1E3240]">要用旅伴傳給你的分帳連結打開，才看得到這本帳。</p>
      <p v-if="!mine.user.value" class="text-desc text-[#566C7C]">
        之前在別的手機登入開過？
        <button type="button" class="font-medium text-[#4A6B5D] underline underline-offset-4" @click="login">用 Google 登入</button>
        就找得到。
      </p>
    </div>
    <p v-if="ready && editKey && !mine.user.value" class="text-desc mt-4 text-center text-[#566C7C]" data-testid="split-login-hint">
      <button type="button" class="font-medium text-[#4A6B5D] underline underline-offset-4" @click="login">用 Google 登入</button>，換手機也找得到這本帳和你的身分。
    </p>
  </div>
</template>
