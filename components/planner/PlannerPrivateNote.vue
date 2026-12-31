<script setup lang="ts">
// 私人備註：只有擁有者與共編者看得到（雲端另存，公開頁／手冊連結／分享圖片都拿不到）。
// 放在第 4 步「出發前準備」，跟代辦清單一起（原本在第 2 步，跟班機住宿無關）。
import { computed } from "vue";
import { PRIVATE_NOTE_MAX_CHARS } from "~/utils/privateNotes";
import type { PlannerState } from "~/types/travel";

const props = defineProps<{ state: PlannerState }>();

// 同一個 privateNotes 物件裡的代辦清單、訂房資料要保留，不能整個蓋掉
const privateNoteText = computed<string>({
  get: () => props.state.privateNotes?.note || "",
  set: (v) => {
    const note = v.slice(0, PRIVATE_NOTE_MAX_CHARS);
    const { note: _old, ...rest } = props.state.privateNotes || {};
    // eslint-disable-next-line vue/no-mutating-props
    props.state.privateNotes = { ...rest, ...(note ? { note } : {}), updatedAt: new Date().toISOString() };
  },
});
</script>

<template>
  <div id="private-notes" class="paper-panel p-5 sm:p-6 space-y-2" data-testid="private-notes">
    <div class="flex items-baseline justify-between gap-2">
      <h3 class="text-card font-bold text-[#3D2C24]">私人備註</h3>
      <span class="text-desc font-mono-num text-[#736862]">{{ privateNoteText.length }}／{{ PRIVATE_NOTE_MAX_CHARS }}</span>
    </div>
    <textarea
      v-model="privateNoteText"
      aria-label="私人備註"
      rows="5"
      :maxlength="PRIVATE_NOTE_MAX_CHARS"
      placeholder="例如：訂房編號、誰先墊錢回國再分…"
      class="text-body input w-full"
    />
  </div>
</template>
