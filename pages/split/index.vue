<script setup lang="ts">
// 開一本新的分帳本：不用先排行程，填名字、選幣別就能開始
import { computed, nextTick, onMounted, ref } from "vue";
import SplitBookList from "~/components/split/SplitBookList.vue";
import SplitMemberChips from "~/components/split/SplitMemberChips.vue";
import { useMySplitBooks } from "~/composables/useMySplitBooks";
import { listKnownCurrencies } from "~/utils/destination";
import { SPLIT_KEY_STORAGE_PREFIX } from "~/utils/splitLinks";

useSeoMeta({ title: "旅行分帳", description: "跟旅伴一起記帳、自動算出誰該給誰多少，不用先排行程。" });
useHead({ meta: [{ name: "robots", content: "noindex" }] });

const currencies = listKnownCurrencies();
const mine = useMySplitBooks();
const { loginWithGoogle } = useAuth();
const authReady = ref(false);
onMounted(async () => {
  await mine.loadBooks(true, { summary: true });
  authReady.value = true;
});
const myBooks = computed(() => mine.books.value);

// 開新帳本：已經有帳本的人先收起來（主要是回來看帳），按「＋ 開新帳本」才展開；
// 帳本頁的「＋ 開新帳本」帶 ?new=1 直接展開
const route = useRoute();
const hasBooks = computed(() => authReady.value && myBooks.value.length > 0);
const creating = ref(route.query.new === "1");
const formRef = ref<HTMLFormElement | null>(null);
async function openCreate() {
  creating.value = true;
  await nextTick();
  formRef.value?.scrollIntoView({ behavior: "smooth", block: "start" });
  formRef.value?.querySelector("input")?.focus({ preventScroll: true });
}
const title = ref("");
const code = ref("TWD");
const names = ref<string[]>([]);
const busy = ref(false);
const error = ref("");


async function create() {
  busy.value = true;
  error.value = "";
  const c = currencies.find((x) => x.code === code.value);
  try {
    const res = await $fetch<{ id: string; editKey: string }>("/api/split", {
      method: "POST",
      body: { title: title.value, localCode: c?.code, localLabel: c?.label, rateToTwd: c?.rateToTwd, members: names.value },
    });
    try { localStorage.setItem(SPLIT_KEY_STORAGE_PREFIX + res.id, res.editKey); } catch { /* 無痕模式 */ }
    await navigateTo(`/split/${res.id}#key=${encodeURIComponent(res.editKey)}`);
  } catch (e) {
    error.value = (e as { data?: { statusMessage?: string } })?.data?.statusMessage || "開不了新帳本，稍後再試一次。";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-lg px-4 pb-16 pt-8">
    <h1 class="text-page font-bold text-[#1E3240]">旅行分帳</h1>
    <p class="text-body mt-1 text-[#566C7C]">跟旅伴一起記帳，自動算出誰該給誰多少。不用先排行程，開好把連結傳給大家就能一起記。</p>

    <!-- 我的帳本：登入後換裝置也找得到 -->
    <section v-if="authReady && myBooks.length" class="mt-6 space-y-2" data-testid="my-split-books">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-label font-medium text-[#1E3240]">我的帳本</h2>
        <button v-if="!creating" type="button" class="text-desc text-[#566C7C] hover:text-[#1E3240]" data-testid="split-open-create" @click="openCreate">＋ 開新帳本</button>
      </div>
      <SplitBookList :books="myBooks" @remove="mine.removeBook" />
      <p class="text-desc text-[#566C7C]">移除只是不列在這裡，帳本本身還在，旅伴照樣能用。</p>
    </section>
    <p v-else-if="authReady && !mine.user.value" class="text-desc mt-4 text-[#566C7C]" data-testid="split-index-login">
      <button type="button" class="font-medium text-[#4A6B5D] underline underline-offset-4" @click="loginWithGoogle('/split')">用 Google 登入</button>，開過的帳本換手機也找得到。不登入也能用。
    </p>

    <form
      v-if="authReady && (!hasBooks || creating)"
      ref="formRef"
      class="mt-6 scroll-mt-20 space-y-4 rounded-[20px] border border-[#E6EEF3] bg-white p-5"
      data-testid="split-create"
      @submit.prevent="create"
    >
      <div v-if="hasBooks" class="flex items-center justify-between gap-2">
        <h2 class="text-card font-bold text-[#1E3240]">開新帳本</h2>
        <button type="button" class="text-desc text-[#566C7C] hover:text-[#1E3240]" @click="creating = false">取消</button>
      </div>
      <label class="block space-y-1">
        <span class="text-label block font-medium text-[#1E3240]">帳本名稱<span class="font-normal text-[#566C7C]">（選填）</span></span>
        <input v-model="title" type="text" maxlength="40" class="text-body input w-full" placeholder="例如：釜山 5 天" />
      </label>
      <label class="block space-y-1">
        <span class="text-label block font-medium text-[#1E3240]">在當地用什麼錢</span>
        <select v-model="code" class="text-body input w-full" aria-label="幣別">
          <option v-for="c in currencies" :key="c.code" :value="c.code">{{ c.label }}（{{ c.code }}）</option>
        </select>
        <span class="text-desc block text-[#566C7C]">選外幣的話，每筆可以記外幣或台幣，結算一律換成台幣。</span>
      </label>
      <div class="space-y-1">
        <p class="text-label font-medium text-[#1E3240]">一起分帳的人<span class="font-normal text-[#566C7C]">（之後也能加）</span></p>
        <SplitMemberChips v-model="names" testid="split-create-names" />
      </div>
      <p v-if="error" class="text-desc text-[#9A3E20]" role="alert">{{ error }}</p>
      <div class="flex justify-end">
        <button type="submit" class="btn btn-brand btn-pill font-medium btn-sm btn-h-sm" :disabled="busy" data-testid="split-create-submit">開始分帳</button>
      </div>
    </form>
  </div>
</template>
