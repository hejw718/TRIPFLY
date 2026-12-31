<script setup lang="ts">
import CloseIcon from "~/components/ui/CloseIcon.vue";
// 開帳本時「一起分帳的人」：一次加一位，加好的變成名字標籤（點 × 拿掉）。
// 開新帳本頁、規劃器分帳面板共用。貼上「小明 阿花」也會自動拆開。
import { computed, ref } from "vue";
import SplitAvatar from "~/components/split/SplitAvatar.vue";
import { parseMemberNames, SPLIT_MAX_MEMBERS, SPLIT_NAME_MAX } from "~/utils/splitBill";

defineProps<{ testid?: string; meName?: string }>();
const names = defineModel<string[]>({ required: true });

const draft = ref("");
const full = computed(() => names.value.length >= SPLIT_MAX_MEMBERS);

function commit() {
  const next = parseMemberNames([...names.value, ...parseMemberNames(draft.value)].join(" "));
  if (next.length !== names.value.length) names.value = next;
  draft.value = "";
}
function onKeydown(e: KeyboardEvent) {
  // 注音／拼音選字時的 Enter 不算
  if (e.key === "Enter" && !e.isComposing) {
    e.preventDefault();
    commit();
  }
}
function onInput(e: Event) {
  // 打了空白或逗號就當作下一位（選字中不算）
  if (!(e as InputEvent).isComposing && draft.value.trim() && /[\s,，、]$/.test(draft.value)) commit();
}
const remove = (name: string) => { names.value = names.value.filter((n) => n !== name); };
</script>

<template>
<div class="space-y-2" :data-testid="testid">
  <ul v-if="names.length" class="flex flex-wrap gap-1.5" aria-label="已加入的人">
    <li v-for="(n, i) in names" :key="n" class="text-desc inline-flex items-center gap-1.5 rounded-full bg-[#F2EDE4] py-1 pl-1 pr-1 text-[#3D2C24]">
      <SplitAvatar :name="n" :index="i" size="sm" />
      <span>{{ n }}<span v-if="meName && n === meName" class="text-[#736862]">（我）</span></span>
      <button type="button" class="flex h-6 w-6 items-center justify-center rounded-full text-[#736862] hover:bg-white hover:text-[#9A3E20]" :aria-label="`拿掉 ${n}`" @click="remove(n)"><CloseIcon :size="14" /></button>
    </li>
  </ul>
  <div v-if="!full" class="flex items-center gap-2">
    <input
      v-model="draft"
      type="text"
      :maxlength="SPLIT_NAME_MAX * 4"
      enterkeyhint="done"
      class="text-body input min-w-0 flex-1"
      :placeholder="names.length ? '再加一位' : '輸入名字'"
      aria-label="加入一起分帳的人"
      :data-testid="testid ? `${testid}-input` : undefined"
      @keydown="onKeydown"
      @input="onInput"
      @blur="commit"
    />
    <button type="button" class="btn btn-pill btn-sm btn-h-sm shrink-0 font-medium" :disabled="!draft.trim()" :data-testid="testid ? `${testid}-add` : undefined" @click="commit">加入</button>
  </div>
  <p v-else class="text-desc text-[#736862]">最多 {{ SPLIT_MAX_MEMBERS }} 人。</p>
</div>
</template>
