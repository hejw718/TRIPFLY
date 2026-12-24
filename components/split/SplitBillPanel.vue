<script setup lang="ts">
// 分帳本畫面（模組）：獨立頁 /split/[id] 與規劃器的「分帳」面板共用同一個元件。
// 少打字：誰付的、分給誰都用點的；金額之外只有品項選填。
import { computed, onBeforeUnmount, onMounted, ref, toRef, watch } from "vue";
import { useSplitBook } from "~/composables/useSplitBook";
import { expenseTwd, type SplitExpense } from "~/utils/splitBill";

const props = defineProps<{
  bookId: string;
  editKey: string;
}>();

const split = useSplitBook({ bookId: toRef(props, "bookId"), editKey: toRef(props, "editKey") });
const { book, busy, error, loading, transfers, totalTwd } = split;

const twd = (n: number) => `NT$ ${Math.round(n).toLocaleString()}`;
const isMulti = computed(() => Boolean(book.value && book.value.localCode !== "TWD"));
const fmtAmount = (e: SplitExpense) =>
  e.currency === "local" && book.value ? `${e.amount.toLocaleString()} ${book.value.localLabel}` : twd(e.amount);
const nameOf = (id: string) => book.value?.members.find((m) => m.id === id)?.name || "";
const usedMemberIds = computed(
  () => new Set((book.value?.expenses || []).flatMap((e) => [e.paidBy, ...e.among])),
);

// ── 成員 ──
const newMember = ref("");
async function addMember() {
  const name = newMember.value.trim();
  if (!name) return;
  if (await split.send({ action: "addMember", name })) newMember.value = "";
}

// ── 記一筆／改一筆 ──
const LAST_PAYER_KEY = "tripfly_split_last_payer";
const editingId = ref<string | null>(null);
const amount = ref("");
const title = ref("");
const currency = ref<"local" | "TWD">("local");
const paidBy = ref("");
const among = ref<string[]>([]);

function resetForm() {
  editingId.value = null;
  amount.value = "";
  title.value = "";
  const members = book.value?.members || [];
  let last = "";
  try { last = localStorage.getItem(LAST_PAYER_KEY + props.bookId) || ""; } catch { /* 無痕模式 */ }
  paidBy.value = members.some((m) => m.id === last) ? last : members[0]?.id || "";
  among.value = members.map((m) => m.id);
}
// 成員變了（旅伴加人）：表單還沒動過才重設，避免打到一半被洗掉
watch(
  () => book.value?.members.map((m) => m.id).join(","),
  () => {
    if (!editingId.value && !amount.value) resetForm();
  },
);
watch(isMulti, (multi) => { currency.value = multi ? "local" : "TWD"; }, { immediate: true });

function toggleAmong(id: string) {
  among.value = among.value.includes(id) ? among.value.filter((x) => x !== id) : [...among.value, id];
}
function startEdit(e: SplitExpense) {
  editingId.value = e.id;
  amount.value = String(e.amount);
  title.value = e.title;
  currency.value = e.currency;
  paidBy.value = e.paidBy;
  among.value = [...e.among];
}
async function submitExpense() {
  const payload = { title: title.value, amount: amount.value, currency: currency.value, paidBy: paidBy.value, among: among.value };
  const ok = editingId.value
    ? await split.send({ action: "updateExpense", expenseId: editingId.value, ...payload })
    : await split.send({ action: "addExpense", ...payload });
  if (!ok) return;
  try { localStorage.setItem(LAST_PAYER_KEY + props.bookId, paidBy.value); } catch { /* 存不了沒關係 */ }
  resetForm();
}
async function removeEditing() {
  if (!editingId.value) return;
  if (await split.send({ action: "removeExpense", expenseId: editingId.value })) resetForm();
}
const canSubmit = computed(() => Number(amount.value) > 0 && Boolean(paidBy.value) && among.value.length > 0 && !busy.value);
const sharePreview = computed(() => {
  const n = Number(amount.value);
  if (!(n > 0) || !among.value.length || !book.value) return "";
  const each = (currency.value === "local" ? n * book.value.rateToTwd : n) / among.value.length;
  return `每人約 ${twd(each)}`;
});

// ── 匯率 ──
const rateInput = ref("");
watch(() => book.value?.rateToTwd, (r) => { rateInput.value = r ? String(r) : ""; }, { immediate: true });
async function saveRate() {
  if (!book.value || Number(rateInput.value) === book.value.rateToTwd) return;
  await split.send({ action: "setInfo", rateToTwd: Number(rateInput.value) });
}

const expensesNewestFirst = computed(() => [...(book.value?.expenses || [])].reverse());

// 開著時每 30 秒看一下旅伴有沒有新記帳（分頁在背景就不抓）
let timer: ReturnType<typeof setInterval> | null = null;
onMounted(async () => {
  await split.refresh();
  resetForm();
  timer = setInterval(() => {
    if (document.visibilityState === "visible" && !busy.value) void split.refresh({ silent: true });
  }, 30000);
});
onBeforeUnmount(() => { if (timer) clearInterval(timer); });
watch(() => [props.bookId, props.editKey], () => { void split.refresh().then(resetForm); });
</script>

<template>
<div class="space-y-4" data-testid="split-panel">
  <p v-if="loading && !book" class="text-body text-[#566C7C]">載入分帳本…</p>
  <p v-if="error" class="text-desc rounded-xl border border-[#C97355]/40 bg-[#FDF6F3] px-3 py-2 text-[#9A3E20]" role="alert">{{ error }}</p>

  <template v-if="book">
    <!-- 總覽 -->
    <div class="flex items-baseline justify-between gap-3">
      <h2 class="text-section min-w-0 truncate font-bold text-[#1E3240]">{{ book.title }}</h2>
      <p class="text-desc shrink-0 text-[#566C7C]">共 <span class="font-mono-num font-semibold text-[#1E3240]">{{ twd(totalTwd) }}</span></p>
    </div>

    <!-- 成員 -->
    <section class="space-y-2">
      <h3 class="text-label font-medium text-[#1E3240]">一起分帳的人</h3>
      <div class="flex flex-wrap items-center gap-1.5">
        <span
          v-for="m in book.members"
          :key="m.id"
          class="text-desc inline-flex items-center gap-1 rounded-full border border-[#D7E1E8] bg-white py-1 pl-3"
          :class="usedMemberIds.has(m.id) ? 'pr-3' : 'pr-1'"
        >
          {{ m.name }}
          <button
            v-if="!usedMemberIds.has(m.id)"
            type="button"
            class="rounded-full px-1.5 text-[#566C7C] hover:text-[#9A3E20]"
            :aria-label="`移除 ${m.name}`"
            @click="split.send({ action: 'removeMember', memberId: m.id })"
          >×</button>
        </span>
        <form class="inline-flex items-center gap-1" @submit.prevent="addMember">
          <input
            v-model="newMember"
            type="text"
            class="text-body input input-sm w-28"
            maxlength="12"
            :placeholder="book.members.length ? '再加一人' : '輸入名字'"
            aria-label="新增分帳的人"
            data-testid="split-add-member"
          />
          <button type="submit" class="btn btn-pill btn-sm btn-h-sm font-medium" :disabled="!newMember.trim() || busy">加入</button>
        </form>
      </div>
    </section>

    <p v-if="!book.members.length" class="text-desc text-[#566C7C]">先加入一起分帳的人，就可以開始記帳。</p>

    <!-- 記一筆 -->
    <form v-else class="space-y-3 rounded-[20px] border border-[#E6EEF3] bg-white p-4" data-testid="split-form" @submit.prevent="submitExpense">
      <h3 class="text-label font-medium text-[#1E3240]">{{ editingId ? "修改這筆" : "記一筆" }}</h3>
      <div class="flex flex-wrap items-center gap-2">
        <input
          v-model="amount"
          type="text"
          inputmode="decimal"
          class="text-body input w-36 font-mono-num"
          placeholder="金額"
          aria-label="金額"
          data-testid="split-amount"
        />
        <div v-if="isMulti" class="inline-flex rounded-full border border-[#D7E1E8] p-0.5" role="group" aria-label="幣別">
          <button
            v-for="c in (['local', 'TWD'] as const)"
            :key="c"
            type="button"
            class="text-desc rounded-full px-3 py-1"
            :class="currency === c ? 'bg-[#1E3240] text-white' : 'text-[#566C7C]'"
            :aria-pressed="currency === c"
            @click="currency = c"
          >{{ c === "local" ? book.localLabel : "台幣" }}</button>
        </div>
      </div>
      <input v-model="title" type="text" class="text-body input w-full" maxlength="40" placeholder="買了什麼（選填，例如晚餐、計程車）" aria-label="品項" />

      <div class="space-y-1">
        <p class="text-label text-[#566C7C]">誰付的</p>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="m in book.members"
            :key="m.id"
            type="button"
            class="text-desc rounded-full border px-3 py-1.5"
            :class="paidBy === m.id ? 'border-[#1E3240] bg-[#1E3240] text-white' : 'border-[#D7E1E8] text-[#566C7C]'"
            :aria-pressed="paidBy === m.id"
            @click="paidBy = m.id"
          >{{ m.name }}</button>
        </div>
      </div>

      <div class="space-y-1">
        <p class="text-label text-[#566C7C]">分給誰<span v-if="sharePreview" class="ml-2 font-mono-num">{{ sharePreview }}</span></p>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="m in book.members"
            :key="m.id"
            type="button"
            class="text-desc rounded-full border px-3 py-1.5"
            :class="among.includes(m.id) ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#385347]' : 'border-[#D7E1E8] text-[#566C7C]'"
            :aria-pressed="among.includes(m.id)"
            @click="toggleAmong(m.id)"
          >{{ among.includes(m.id) ? "✓ " : "" }}{{ m.name }}</button>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button v-if="editingId" type="button" class="text-desc rounded-full px-1 py-1.5 text-[#566C7C] hover:text-[#9A3E20] hover:underline" @click="removeEditing">刪除這筆</button>
        <span class="flex-1"></span>
        <button v-if="editingId" type="button" class="btn btn-pill btn-sm btn-h-sm font-medium" @click="resetForm">取消</button>
        <button type="submit" class="btn btn-brand btn-pill btn-sm btn-h-sm font-medium" :disabled="!canSubmit" data-testid="split-submit">
          {{ editingId ? "儲存修改" : "記下來" }}
        </button>
      </div>
    </form>

    <!-- 結算 -->
    <section v-if="book.expenses.length" class="space-y-2" data-testid="split-settle">
      <h3 class="text-label font-medium text-[#1E3240]">怎麼還錢</h3>
      <ul v-if="transfers.length" class="space-y-1 rounded-xl border border-[#E6EEF3] bg-white px-3 py-2">
        <li v-for="(t, i) in transfers" :key="i" class="text-body flex items-center justify-between gap-3">
          <span class="min-w-0 truncate"><span class="font-medium">{{ t.fromName }}</span> 給 <span class="font-medium">{{ t.toName }}</span></span>
          <span class="font-mono-num shrink-0 font-semibold">{{ twd(t.amountTwd) }}</span>
        </li>
      </ul>
      <p v-else class="text-body text-[#566C7C]">目前大家都打平了。</p>
      <p v-if="isMulti" class="text-desc flex flex-wrap items-center gap-1.5 text-[#566C7C]">
        以 1 {{ book.localLabel }} =
        <input v-model="rateInput" type="text" inputmode="decimal" class="text-body input input-sm w-24 font-mono-num" aria-label="匯率" @change="saveRate" />
        台幣換算，匯率可以改
      </p>
    </section>

    <!-- 帳目 -->
    <section v-if="book.expenses.length" class="space-y-2">
      <h3 class="text-label font-medium text-[#1E3240]">帳目（{{ book.expenses.length }} 筆，點一下可以改）</h3>
      <ul class="divide-y divide-[#F0F4F7] rounded-xl border border-[#E6EEF3] bg-white">
        <li v-for="e in expensesNewestFirst" :key="e.id">
          <button type="button" class="flex w-full items-start justify-between gap-3 px-3 py-2 text-left hover:bg-[#F4F7F9]" :class="editingId === e.id ? 'bg-[#F4F7F9]' : ''" @click="startEdit(e)">
            <span class="min-w-0">
              <span class="text-body block truncate text-[#1E3240]">{{ e.title || "一筆花費" }}</span>
              <span class="text-desc block text-[#566C7C]">{{ nameOf(e.paidBy) }} 付・{{ e.among.length === book.members.length ? "全部人分" : `${e.among.length} 人分` }}</span>
            </span>
            <span class="shrink-0 text-right">
              <span class="text-body font-mono-num block text-[#1E3240]">{{ fmtAmount(e) }}</span>
              <span v-if="e.currency === 'local'" class="text-desc font-mono-num block text-[#566C7C]">≈ {{ twd(expenseTwd(book, e)) }}</span>
            </span>
          </button>
        </li>
      </ul>
    </section>
  </template>
</div>
</template>
