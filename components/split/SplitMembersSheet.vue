<script setup lang="ts">
// 成員：加人、改不了已經有帳的人（要先改帳）、沒帳的可以移除。
import { computed, ref } from "vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import SplitAvatar from "~/components/split/SplitAvatar.vue";
import type { SplitAction, SplitBook } from "~/utils/splitBill";

const props = defineProps<{ open: boolean; book: SplitBook; busy: boolean; send: (action: SplitAction) => Promise<boolean> }>();
const emit = defineEmits<{ close: [] }>();

const used = computed(() => new Set([...props.book.expenses.flatMap((e) => [e.paidBy, ...e.among]), ...props.book.repayments.flatMap((r) => [r.from, r.to])]));
const newMember = ref("");
async function add() {
  const name = newMember.value.trim();
  if (name && (await props.send({ action: "addMember", name }))) newMember.value = "";
}
</script>

<template>
<BottomSheet :open="open" label="一起分帳的人" panel-class="max-h-[85dvh] overflow-y-auto p-5 sm:max-w-md" @close="emit('close')">
  <div class="space-y-4" data-scroll-lock-allow data-testid="split-members">
    <div class="flex items-center justify-between">
      <h3 class="text-card font-bold text-[#1E3240]">一起分帳的人</h3>
      <button type="button" class="text-desc rounded-full px-2 py-1 text-[#566C7C] hover:text-[#1E3240]" @click="emit('close')">完成</button>
    </div>
    <ul class="overflow-hidden rounded-[20px] border border-[#E6EEF3]">
      <li v-for="(m, i) in book.members" :key="m.id" class="flex items-center gap-3 px-3.5 py-2.5" :class="i ? 'border-t border-[#F0F4F7]' : ''">
        <SplitAvatar :name="m.name" :index="i" />
        <span class="text-body min-w-0 flex-1 truncate text-[#1E3240]">{{ m.name }}</span>
        <button
          v-if="!used.has(m.id)"
          type="button"
          class="text-desc rounded-full px-2 py-1 text-[#566C7C] hover:text-[#9A3E20]"
          @click="send({ action: 'removeMember', memberId: m.id })"
        >移除</button>
        <span v-else class="text-desc text-[#566C7C]">有帳</span>
      </li>
    </ul>
    <form class="flex items-center gap-2" @submit.prevent="add">
      <input v-model="newMember" type="text" maxlength="12" class="text-body input min-w-0 flex-1" placeholder="輸入名字" aria-label="新增分帳的人" data-testid="split-add-member" />
      <button type="submit" class="btn btn-brand btn-pill btn-sm btn-h-sm font-medium" :disabled="!newMember.trim() || busy">加入</button>
    </form>
    <p class="text-desc text-[#566C7C]">旅伴打開分帳連結後，也可以自己加人、記帳。</p>
  </div>
</BottomSheet>
</template>
