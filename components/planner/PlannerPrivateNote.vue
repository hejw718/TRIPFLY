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
      <h3 class="text-card font-bold text-[#1E3240]">🔒 私人備註</h3>
      <span class="text-desc font-mono-num text-[#566C7C]">{{ privateNoteText.length }}／{{ PRIVATE_NOTE_MAX_CHARS }}</span>
    </div>
    <p class="text-desc text-[#566C7C]">
      只有你和拿到共編連結的旅伴看得到；不會出現在公開攻略、手冊連結、分享圖片和網址裡。
    </p>
    <textarea
      v-model="privateNoteText"
      aria-label="私人備註"
      rows="5"
      :maxlength="PRIVATE_NOTE_MAX_CHARS"
      placeholder="例如：飯店 2 晚 ¥32,000，小明刷卡、回國再分；JR 票訂單編號…"
      class="text-body input w-full"
    />
  </div>
</template>
