<script setup lang="ts">
// 帳目列表：按日期分組，每筆一行（付款人頭像、品名、台幣金額），點一下修改。
import { computed } from "vue";
import SplitAvatar from "~/components/split/SplitAvatar.vue";
import { expenseTwd, type SplitBook, type SplitExpense } from "~/utils/splitBill";
import { groupExpensesByDate } from "~/utils/splitViews";

const props = defineProps<{ book: SplitBook; /** 上次之後旅伴新增的（加綠點） */ newIds?: Set<string> }>();
const emit = defineEmits<{ edit: [SplitExpense] }>();

const twd = (n: number) => `NT$ ${Math.round(n).toLocaleString()}`;
const groups = computed(() => groupExpensesByDate(props.book));
const memberIndex = (id: string) => props.book.members.findIndex((m) => m.id === id);
const nameOf = (id: string) => props.book.members.find((m) => m.id === id)?.name || "";
const subline = (e: SplitExpense) => {
  const who = `${nameOf(e.paidBy)}付`;
  if (e.items) return `${who}・逐項 ${e.items.length} 項`;
  if (e.shares) return `${who}・${e.among.length} 人按份分`;
  return e.among.length === props.book.members.length ? `${who}・大家分` : `${who}・${e.among.length} 人分`;
};
const localText = (e: SplitExpense) => (e.currency === "local" ? `${e.amount.toLocaleString()} ${props.book.localLabel}` : "");
</script>

<template>
<div class="space-y-4">
  <section v-for="g in groups" :key="g.date" class="space-y-1.5" data-testid="split-day-group">
    <p class="flex items-baseline justify-between gap-3 px-1">
      <span class="text-label font-bold text-[#1E3240]">{{ g.label }}</span>
      <span class="text-desc font-mono-num text-[#566C7C]">{{ twd(g.totalTwd) }}</span>
    </p>
    <ul class="overflow-hidden rounded-[20px] border border-[#E6EEF3] bg-white">
      <li v-for="(e, i) in g.expenses" :key="e.id" :class="i ? 'border-t border-[#F0F4F7]' : ''">
        <button type="button" class="flex w-full items-center gap-3 px-3.5 py-3 text-left hover:bg-[#F7FAFB]" @click="emit('edit', e)">
          <SplitAvatar :name="nameOf(e.paidBy)" :index="memberIndex(e.paidBy)" />
          <span class="min-w-0 flex-1">
            <span class="text-body block truncate text-[#1E3240]"><span v-if="newIds?.has(e.id)" class="mr-1.5 inline-block h-2 w-2 rounded-full bg-[#4A6B5D] align-middle" role="img" aria-label="新的"></span>{{ e.title || "一筆花費" }}</span>
            <span class="text-desc block truncate text-[#566C7C]">{{ subline(e) }}</span>
          </span>
          <span class="shrink-0 text-right">
            <span class="text-body font-mono-num block font-semibold text-[#1E3240]">{{ twd(expenseTwd(book, e)) }}</span>
            <span v-if="localText(e)" class="text-desc font-mono-num block text-[#566C7C]">{{ localText(e) }}</span>
          </span>
        </button>
      </li>
    </ul>
  </section>
</div>
</template>
