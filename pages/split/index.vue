<script setup lang="ts">
// 分帳首頁：我的帳本列表；開新帳本一律從下方彈出（跟記一筆、加人一致）
import { computed, onMounted, ref } from "vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import SplitBookList from "~/components/split/SplitBookList.vue";
import SplitCreateForm from "~/components/split/SplitCreateForm.vue";
import LoadingSpinner from "~/components/ui/LoadingSpinner.vue";
import { useMySplitBooks } from "~/composables/useMySplitBooks";

useSeoMeta({ title: "旅行分帳", description: "跟旅伴一起記帳、自動算出誰該給誰多少，不用先排行程。" });
useHead({ meta: [{ name: "robots", content: "noindex" }] });

const mine = useMySplitBooks();
const { loginWithGoogle } = useAuth();
const authReady = ref(false);
onMounted(async () => {
  await mine.loadBooks(true, { summary: true });
  authReady.value = true;
});
const myBooks = computed(() => mine.books.value);

// 帳本頁的「＋ 開新帳本」帶 ?new=1，進來直接打開
const route = useRoute();
const creating = ref(route.query.new === "1");
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-5xl px-5 pb-16 pt-8 sm:px-8">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-page font-bold text-[#3D2C24]">旅行分帳</h1>
        <p class="mt-1.5 text-body text-[#736862]">跟旅伴一起記帳，自動算出誰該給誰多少。不用先排行程，開好把連結傳給大家就能一起記。</p>
      </div>
      <button
        v-if="authReady && myBooks.length"
        type="button"
        class="btn-ink doodle-press h-10 shrink-0 px-5 text-label"
        data-testid="split-open-create"
        @click="creating = true"
      >
        ＋ 開新帳本
      </button>
    </div>

    <!-- 載入中先給走路薩摩耶，不要只有標題、內容突然跳出來 -->
    <div v-if="!authReady" class="flex justify-center py-14">
      <LoadingSpinner size="lg" label="打開帳本中…" />
    </div>

    <template v-else>
      <!-- 我的帳本：登入後換裝置也找得到 -->
      <section v-if="myBooks.length" class="mt-6 space-y-2.5" data-testid="my-split-books">
        <h2 class="text-label font-semibold text-[#3D2C24]">我的帳本</h2>
        <SplitBookList :books="myBooks" @remove="mine.removeBook" />
        <p class="text-desc text-[#736862]">移除只是不列在這裡，帳本本身還在，旅伴照樣能用。</p>
      </section>

      <!-- 還沒有帳本 -->
      <div v-else class="mt-6 rounded-[20px] border-[1.5px] border-dashed border-[#3D2C24] bg-white px-6 py-10 text-center" data-testid="split-empty">
        <p class="text-section font-bold text-[#3D2C24]">還沒有帳本</p>
        <p class="text-desc mt-1.5 text-[#736862]">開一本，把連結傳給旅伴，大家都能記帳。</p>
        <button type="button" class="btn-ink doodle-press mt-4 h-10 px-6 text-label font-bold" data-testid="split-open-create" @click="creating = true">＋ 開新帳本</button>
      </div>

      <p v-if="!mine.user.value" class="text-desc mt-4 text-[#736862]" data-testid="split-index-login">
        <button type="button" class="font-medium text-[#4A6B5D] underline underline-offset-4" @click="loginWithGoogle('/split')">用 Google 登入</button>，開過的帳本換手機也找得到。不登入也能用。
      </p>
    </template>

    <BottomSheet :open="creating" label="開新帳本" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg" @close="creating = false">
      <div data-scroll-lock-allow>
        <SplitCreateForm v-if="creating" @cancel="creating = false" />
      </div>
    </BottomSheet>
  </div>
</template>
