<script setup lang="ts">
import CloseIcon from "~/components/ui/CloseIcon.vue";
// 收據逐項分：每一項點選是誰的（預設大家分），稅／服務費／折扣（總額跟各項合計的差）按比例攤。
// 品名顯示中文、下面小字留原文，看得懂外文的人對得上收據。
import { computed, ref } from "vue";
import { expenseShares, itemsSubtotal, type SplitMember } from "~/utils/splitBill";

export interface ItemDraft {
  name: string;
  original?: string;
  amount: string;
  among: string[];
}

const props = defineProps<{
  members: SplitMember[];
  items: ItemDraft[];
  /** 收據總額（記一筆的金額欄） */
  total: number;
  unitLabel: string;
  /** 換台幣的匯率（台幣帳就是 1） */
  rate: number;
}>();
const emit = defineEmits<{ "update:items": [ItemDraft[]] }>();

const num = (v: string) => {
  const n = Number(String(v).replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const fmt = (n: number) => Math.round(n * 100) / 100;
const fmtTwd = (n: number) => `NT$ ${Math.round(n).toLocaleString()}`;

function patch(i: number, change: Partial<ItemDraft>) {
  emit("update:items", props.items.map((it, j) => (j === i ? { ...it, ...change } : it)));
}
function toggle(i: number, memberId: string) {
  const among = props.items[i].among;
  patch(i, { among: among.includes(memberId) ? among.filter((x) => x !== memberId) : [...among, memberId] });
}
// 快速指定：先選人，再點品項就整項歸給他（各買各的購物收據不用一項一項取消勾選）
const quickMember = ref("");
const quickName = computed(() => props.members.find((m) => m.id === quickMember.value)?.name || "");
function onRowClick(i: number, ev: MouseEvent) {
  if (!quickMember.value) return;
  if ((ev.target as HTMLElement).closest("input, button")) return;
  patch(i, { among: [quickMember.value] });
}
function addItem() {
  emit("update:items", [...props.items, { name: "", amount: "", among: props.members.map((m) => m.id) }]);
}
function removeItem(i: number) {
  emit("update:items", props.items.filter((_, j) => j !== i));
}

const parsed = computed(() =>
  props.items.map((it) => ({ name: it.name, amount: num(it.amount), among: it.among })).filter((it) => it.amount > 0 && it.among.length),
);
const subtotal = computed(() => itemsSubtotal(parsed.value));
const diff = computed(() => (props.total > 0 && subtotal.value > 0 ? fmt(props.total - subtotal.value) : 0));
const perPerson = computed(() => {
  if (!parsed.value.length) return [];
  const amount = props.total > 0 ? props.total : subtotal.value;
  const shares = expenseShares({ amount, among: [], items: parsed.value });
  return props.members.filter((m) => shares.has(m.id)).map((m) => ({ name: m.name, local: shares.get(m.id) || 0 }));
});
const showTwd = computed(() => props.rate !== 1);
// 韓元、日圓這種沒有小數的收據，每人金額也顯示整數
const wholeOnly = computed(() => parsed.value.every((it) => Number.isInteger(it.amount)) && Number.isInteger(props.total));
const fmtShare = (n: number) => (wholeOnly.value ? Math.round(n) : fmt(n)).toLocaleString();
</script>

<template>
<div class="space-y-2" data-testid="split-items">
  <div v-if="members.length > 1 && items.length > 1" class="space-y-1 rounded-xl border border-dashed border-[#C5D8CC] px-2.5 py-2" data-testid="split-quick">
    <p class="text-desc text-[#736862]">
      <template v-if="quickName">點品項就整項歸給 <span class="font-medium text-[#3D2C24]">{{ quickName }}</span>，再點一次名字結束</template>
      <template v-else>各買各的？先點一個人，再點他的品項</template>
    </p>
    <div class="flex flex-wrap gap-1">
      <button
        v-for="m in members"
        :key="m.id"
        type="button"
        class="text-desc rounded-full border px-2.5 py-1"
        :class="quickMember === m.id ? 'border-[#3D2C24] bg-[#233034] text-white' : 'border-[#DDD3C4] bg-white text-[#736862]'"
        :aria-pressed="quickMember === m.id"
        @click="quickMember = quickMember === m.id ? '' : m.id"
      >{{ m.name }}</button>
    </div>
  </div>
  <ul class="space-y-2">
    <li
      v-for="(it, i) in items"
      :key="i"
      class="space-y-1.5 rounded-xl border bg-[#F8FAFB] p-2.5"
      :class="quickMember ? 'cursor-pointer border-[#C5D8CC] hover:bg-[#EEF4F0]' : 'border-[#EDE6DA]'"
      @click="onRowClick(i, $event)"
    >
      <div class="flex items-center gap-1.5">
        <input
          :value="it.name"
          type="text"
          maxlength="40"
          class="text-body input input-sm min-w-0 flex-1"
          placeholder="品項"
          :aria-label="`第 ${i + 1} 項品名`"
          @input="patch(i, { name: ($event.target as HTMLInputElement).value })"
        />
        <input
          :value="it.amount"
          type="text"
          inputmode="decimal"
          class="text-body input input-sm w-24 shrink-0 font-mono-num"
          placeholder="金額"
          :aria-label="`第 ${i + 1} 項金額`"
          @input="patch(i, { amount: ($event.target as HTMLInputElement).value })"
        />
        <button type="button" class="btn-icon-sm btn-remove shrink-0" :aria-label="`刪除第 ${i + 1} 項`" @click="removeItem(i)"><CloseIcon /></button>
      </div>
      <p v-if="it.original" class="text-desc truncate text-[#736862]">收據上：{{ it.original }}</p>
      <div class="flex flex-wrap gap-1">
        <button
          v-for="m in members"
          :key="m.id"
          type="button"
          class="text-desc rounded-full border px-2.5 py-1"
          :class="it.among.includes(m.id) ? 'border-[#4A6B5D] bg-[#DCEFE0] text-[#385347]' : 'border-[#DDD3C4] bg-white text-[#736862]'"
          :aria-pressed="it.among.includes(m.id)"
          @click="toggle(i, m.id)"
        >{{ m.name }}</button>
      </div>
      <p v-if="!it.among.length" class="text-desc text-[#9A3E20]">選一下這項是誰的</p>
    </li>
  </ul>
  <button type="button" class="text-desc rounded-full px-1 py-1 font-medium text-[#4A6B5D] hover:underline" @click="addItem">＋ 加一項</button>

  <div class="text-desc space-y-0.5 rounded-xl bg-[#FAF8F3] px-3 py-2 text-[#736862]" data-testid="split-items-summary">
    <p>各項合計 <span class="font-mono-num text-[#3D2C24]">{{ subtotal.toLocaleString() }} {{ unitLabel }}</span></p>
    <p v-if="diff > 0">稅／服務費 <span class="font-mono-num text-[#3D2C24]">+{{ diff.toLocaleString() }}</span>，按每人點的比例分</p>
    <p v-else-if="diff < 0">折扣／退稅 <span class="font-mono-num text-[#3D2C24]">{{ diff.toLocaleString() }}</span>，按每人點的比例扣</p>
    <p v-if="perPerson.length" class="pt-1 text-[#3D2C24]">
      <span v-for="(p, i) in perPerson" :key="p.name"><template v-if="i">・</template>{{ p.name }} <span class="font-mono-num">{{ fmtShare(p.local) }}</span><span v-if="showTwd" class="font-mono-num text-[#736862]">（{{ fmtTwd(p.local * rate) }}）</span></span>
    </p>
  </div>
</div>
</template>
