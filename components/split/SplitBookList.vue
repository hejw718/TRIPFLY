<script setup lang="ts">
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import CloseIcon from "~/components/ui/CloseIcon.vue";
// 我的帳本列表（分帳首頁）：每本一眼看到「我要給／收多少」，已結清的收進最下面。
import { computed, onMounted, ref } from "vue";
import type { MySplitBookWithSummary } from "~/utils/mySplitBooks";
import { parseSplitSeen, SPLIT_SEEN_PREFIX } from "~/utils/splitSeen";
import { splitDateRangeLabel } from "~/utils/splitViews";

const props = defineProps<{ books: MySplitBookWithSummary[] }>();
const emit = defineEmits<{ remove: [id: string] }>();

const open = computed(() => props.books.filter((b) => !b.summary?.settled));
const settled = computed(() => props.books.filter((b) => b.summary?.settled));
// 有新帳：別人最新記的帳比這台裝置上次看過的還新（這台沒打開過的不標）
const seenAt = ref<Record<string, string>>({});
onMounted(() => {
  const out: Record<string, string> = {};
  for (const b of props.books) {
    try {
      const seen = parseSplitSeen(localStorage.getItem(SPLIT_SEEN_PREFIX + b.id));
      if (seen) out[b.id] = seen.at;
    } catch { /* 無痕模式 */ }
  }
  seenAt.value = out;
});
const hasNew = (b: MySplitBookWithSummary) =>
  Boolean(b.summary?.lastOthersAddedAt && b.id in seenAt.value && b.summary.lastOthersAddedAt > seenAt.value[b.id]);
const twd = (n: number) => `NT$ ${Math.round(n).toLocaleString()}`;

function meta(b: MySplitBookWithSummary): string {
  const s = b.summary;
  if (s === null) return "可能超過 180 天沒使用，或連結換了";
  if (!s) return "";
  return [splitDateRangeLabel(s.firstDate, s.lastDate), `${s.memberCount} 人`].filter(Boolean).join("・");
}

type Status = { label: string; amount?: string; tone: "pay" | "receive" | "done" | "muted" };
function status(b: MySplitBookWithSummary): Status | null {
  const s = b.summary;
  if (s === null) return { label: "找不到這本", tone: "muted" };
  if (!s) return null;
  if (s.settled) return { label: "✓ 已結清", tone: "done" };
  if (!s.expenseCount) return { label: "還沒記帳", tone: "muted" };
  if (s.myPayTwd) return { label: "你要給", amount: twd(s.myPayTwd), tone: "pay" };
  if (s.myReceiveTwd) return { label: "你要收", amount: twd(s.myReceiveTwd), tone: "receive" };
  return { label: "總花費", amount: twd(s.totalTwd), tone: "muted" };
}
const toneClass = { pay: "text-[#9A3E20]", receive: "text-[#4A6B5D]", done: "text-[#4A6B5D]", muted: "text-[#736862]" } as const;
</script>

<template>
<div class="space-y-3">
  <template v-for="(group, gi) in [{ key: 'open', list: open }, { key: 'settled', list: settled }]" :key="group.key">
    <component
      :is="group.key === 'settled' ? 'details' : 'div'"
      v-if="group.list.length"
      :class="group.key === 'settled' ? 'group' : ''"
      :data-testid="`my-split-books-${group.key}`"
    >
      <summary v-if="group.key === 'settled'" class="text-desc cursor-pointer list-none px-1 py-1 text-[#736862] hover:text-[#3D2C24]">
        已結清 {{ group.list.length }} 本 <span class="inline-block transition-transform group-open:rotate-180"><ChevronIcon /></span>
      </summary>
      <ul class="divide-y divide-[#EDE6DA] overflow-hidden rounded-[20px] border-[1.5px] border-[#3D2C24] bg-white shadow-[0_3px_0_#3D2C24]" :class="gi ? 'mt-2' : ''">
        <li v-for="b in group.list" :key="b.id" class="flex items-center">
          <NuxtLink :to="`/split/${b.id}`" class="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 pr-2 hover:bg-[#FBF9F5]">
            <span class="min-w-0 flex-1">
              <span class="text-body flex items-center gap-2 font-medium" :class="group.key === 'settled' ? 'text-[#736862]' : 'text-[#3D2C24]'">
                <span class="min-w-0 truncate">{{ b.title }}</span>
                <span v-if="hasNew(b)" class="text-mini inline-flex shrink-0 items-center gap-1 rounded-full bg-[#DCEFE0] px-2 py-0.5 font-medium text-[#2F4A3E]" data-testid="split-book-new"><span class="h-1.5 w-1.5 rounded-full bg-[#4A6B5D]" aria-hidden="true"></span>有新帳</span>
              </span>
              <span v-if="meta(b)" class="text-desc block truncate text-[#736862]">{{ meta(b) }}</span>
            </span>
            <span v-if="status(b)" class="shrink-0 text-right">
              <span class="text-desc block" :class="status(b)!.amount ? 'text-[#736862]' : toneClass[status(b)!.tone]">{{ status(b)!.label }}</span>
              <span v-if="status(b)!.amount" class="text-body font-mono-num block font-bold" :class="toneClass[status(b)!.tone]">{{ status(b)!.amount }}</span>
            </span>
          </NuxtLink>
          <button type="button" class="btn-icon-sm btn-remove mr-1 shrink-0" :aria-label="`從我的帳本移除 ${b.title}`" @click="emit('remove', b.id)"><CloseIcon /></button>
        </li>
      </ul>
    </component>
  </template>
</div>
</template>
