<script setup lang="ts">
// 開新帳本（放在 Bottom Sheet 裡，版面跟「記一筆」一樣：標題 → 欄位 → 底部取消／送出）。
// 不用先排行程：選幣別、加人就能開始，開好直接進帳本頁。
import { ref } from "vue";
import SplitMemberChips from "~/components/split/SplitMemberChips.vue";
import { listKnownCurrencies } from "~/utils/destination";
import { SPLIT_KEY_STORAGE_PREFIX } from "~/utils/splitLinks";

const emit = defineEmits<{ cancel: [] }>();

const currencies = listKnownCurrencies();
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
<form class="space-y-4" data-testid="split-create" @submit.prevent="create">
  <h3 class="text-card font-bold text-[#1E3240]">開新帳本</h3>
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
  <div class="flex items-center gap-2 border-t border-[#EEF3F6] pt-3">
    <span class="flex-1"></span>
    <button type="button" class="btn btn-pill btn-sm btn-h-sm font-medium" @click="emit('cancel')">取消</button>
    <button type="submit" class="btn btn-brand btn-pill btn-sm btn-h-sm px-6 font-medium" :disabled="busy" data-testid="split-create-submit">開始分帳</button>
  </div>
</form>
</template>
