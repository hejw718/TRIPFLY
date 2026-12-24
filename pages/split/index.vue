<script setup lang="ts">
// 開一本新的分帳本：不用先排行程，填名字、選幣別就能開始
import { computed, ref } from "vue";
import { listKnownCurrencies } from "~/utils/destination";
import { SPLIT_KEY_STORAGE_PREFIX } from "~/utils/splitLinks";

useSeoMeta({ title: "旅行分帳", description: "跟旅伴一起記帳、自動算出誰該給誰多少，不用先排行程。" });
useHead({ meta: [{ name: "robots", content: "noindex" }] });

const currencies = listKnownCurrencies();
const title = ref("");
const code = ref("TWD");
const names = ref("");
const busy = ref(false);
const error = ref("");

const memberList = computed(() =>
  [...new Set(names.value.split(/[\s,，、]+/).map((n) => n.trim()).filter(Boolean))].slice(0, 20),
);

async function create() {
  busy.value = true;
  error.value = "";
  const c = currencies.find((x) => x.code === code.value);
  try {
    const res = await $fetch<{ id: string; editKey: string }>("/api/split", {
      method: "POST",
      body: { title: title.value, localCode: c?.code, localLabel: c?.label, rateToTwd: c?.rateToTwd, members: memberList.value },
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

    <form class="mt-6 space-y-4 rounded-[20px] border border-[#E6EEF3] bg-white p-5" data-testid="split-create" @submit.prevent="create">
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
      <label class="block space-y-1">
        <span class="text-label block font-medium text-[#1E3240]">一起分帳的人<span class="font-normal text-[#566C7C]">（之後也能加）</span></span>
        <input v-model="names" type="text" class="text-body input w-full" placeholder="名字用空白或逗號分開，例如：小明 阿花" data-testid="split-create-names" />
        <span v-if="memberList.length" class="text-desc block text-[#566C7C]">{{ memberList.length }} 人：{{ memberList.join("、") }}</span>
      </label>
      <p v-if="error" class="text-desc text-[#9A3E20]" role="alert">{{ error }}</p>
      <div class="flex justify-end">
        <button type="submit" class="btn btn-brand btn-pill font-medium btn-sm btn-h-sm" :disabled="busy" data-testid="split-create-submit">開始分帳</button>
      </div>
    </form>
  </div>
</template>
