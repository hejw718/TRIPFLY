<script setup lang="ts">
// 記一筆／改一筆（放在 Bottom Sheet 裡）：金額、幣別、日期、拍收據逐項分、誰付的、分給誰。
// 少打字：誰付的、分給誰都用點的；預設「我」付、大家分。
import { computed, ref, watch } from "vue";
import SplitAvatar from "~/components/split/SplitAvatar.vue";
import SplitReceiptItems, { type ItemDraft } from "~/components/split/SplitReceiptItems.vue";
import { compressImageFile } from "~/utils/imageCompress";
import { appendReceiptItems, receiptTitle, type ReceiptExtract } from "~/utils/receiptImport";
import type { SplitAction, SplitBook, SplitExpense } from "~/utils/splitBill";
import { expenseDate, localYmd } from "~/utils/splitViews";

const props = defineProps<{
  book: SplitBook;
  bookId: string;
  meId: string;
  busy: boolean;
  send: (action: SplitAction) => Promise<boolean>;
  readReceipt: (images: string[]) => Promise<{ extract: ReceiptExtract | null; source: string }>;
}>();
const emit = defineEmits<{ done: [] }>();

const LAST_PAYER_KEY = "tripfly_split_last_payer";
const twd = (n: number) => `NT$ ${Math.round(n).toLocaleString()}`;
const isMulti = computed(() => props.book.localCode !== "TWD");
const memberIndex = (id: string) => props.book.members.findIndex((m) => m.id === id);

const editingId = ref<string | null>(null);
const amount = ref("");
const title = ref("");
const currency = ref<"local" | "TWD">(isMulti.value ? "local" : "TWD");
const paidBy = ref("");
const among = ref<string[]>([]);
/** 收據逐項；null＝平均分 */
const items = ref<ItemDraft[] | null>(null);
/** 消費日期：預設今天，收據讀得到日期就用收據的 */
const date = ref(localYmd());
const receiptReading = ref(false);
const receiptProgress = ref("");
const receiptError = ref("");

function reset() {
  editingId.value = null;
  amount.value = "";
  title.value = "";
  date.value = localYmd();
  currency.value = isMulti.value ? "local" : "TWD";
  const members = props.book.members;
  let last = "";
  try { last = localStorage.getItem(LAST_PAYER_KEY + props.bookId) || ""; } catch { /* 無痕模式 */ }
  paidBy.value = members.some((m) => m.id === props.meId) ? props.meId : members.some((m) => m.id === last) ? last : members[0]?.id || "";
  among.value = members.map((m) => m.id);
  items.value = null;
  receiptError.value = "";
  receiptQueue.value = [];
}
function edit(e: SplitExpense) {
  reset();
  editingId.value = e.id;
  amount.value = String(e.amount);
  title.value = e.title;
  currency.value = e.currency;
  paidBy.value = e.paidBy;
  among.value = [...e.among];
  date.value = expenseDate(e) || localYmd();
  items.value = e.items ? e.items.map((it) => ({ name: it.name, original: it.original, amount: String(it.amount), among: [...it.among] })) : null;
}

function toggleAmong(id: string) {
  among.value = among.value.includes(id) ? among.value.filter((x) => x !== id) : [...among.value, id];
}

// ── 收據 ──
const RECEIPT_ERROR: Record<string, string> = {
  "no-key": "收據辨識暫時不能用，可以改手動逐項輸入。",
  "rate-limited": "辨識次數太多了，過一小時再試，或先手動逐項輸入。",
  "bad-image": "這張照片讀不出來，換一張 JPG 或 PNG 再試。",
  "too-many": "同一張收據最多 4 張照片。",
  "no-items": "沒在照片裡找到品項。拍正一點、整張收據入鏡再試一次，或改手動逐項輸入。",
};
const MAX_RECEIPT_PHOTOS = 4;
const MAX_BATCH_RECEIPTS = 10;
/** 多張收據各記一筆：讀好的排隊，記完一筆自動帶下一張 */
interface ReceiptDraft { items: ItemDraft[]; amount: string; currency?: "local" | "TWD"; title: string; date?: string }
const receiptQueue = ref<ReceiptDraft[]>([]);

const allMemberIds = () => props.book.members.map((m) => m.id);
function pickImages(ev: Event, max: number): File[] {
  const input = ev.target as HTMLInputElement;
  const files = Array.from(input.files || []).filter((f) => f.type.startsWith("image/")).slice(0, max);
  input.value = "";
  return files;
}
/** 幾張照片＝同一張收據（長收據分段拍） */
async function readReceiptFiles(files: File[]): Promise<ReceiptExtract> {
  let images: string[];
  try { images = await Promise.all(files.map((f) => compressImageFile(f, 2400))); } catch { throw new Error("bad-image"); }
  const res = await props.readReceipt(images);
  if (!res.extract) throw new Error(res.source);
  if (!res.extract.items.length) throw new Error("no-items");
  return res.extract;
}
const toDrafts = (ex: ReceiptExtract): ItemDraft[] =>
  ex.items.map((it) => ({ name: it.name, original: it.original, amount: String(it.amount), among: allMemberIds() }));
const draftsSum = (list: ItemDraft[]) => Math.round(list.reduce((sum, it) => sum + (Number(it.amount) || 0), 0) * 100) / 100;
function currencyOf(ex: ReceiptExtract): "local" | "TWD" | undefined {
  if (ex.currency === "TWD") return "TWD";
  return ex.currency && ex.currency === props.book.localCode ? "local" : undefined;
}
function draftFrom(ex: ReceiptExtract): ReceiptDraft {
  const list = toDrafts(ex);
  return { items: list, amount: String(ex.total ?? draftsSum(list)), currency: currencyOf(ex), title: receiptTitle(ex.items), date: ex.date };
}
function loadDraft(d: ReceiptDraft) {
  items.value = d.items;
  amount.value = d.amount;
  if (d.currency) currency.value = d.currency;
  if (d.date) date.value = d.date;
  if (!title.value) title.value = d.title;
}
async function withReceiptReading(label: string, run: () => Promise<void>) {
  receiptReading.value = true;
  receiptProgress.value = label;
  receiptError.value = "";
  try {
    await run();
  } catch (e) {
    receiptError.value = RECEIPT_ERROR[(e as Error).message] || "辨識失敗了，換一張清楚一點的照片再試，或改手動逐項輸入。";
  } finally {
    receiptReading.value = false;
    receiptProgress.value = "";
  }
}
/** 一張收據（可多張照片＝長收據分段） */
async function readOneReceipt(files: File[]) {
  if (!files.length) return;
  await withReceiptReading("正在讀收據、把品名翻成中文…", async () => loadDraft(draftFrom(await readReceiptFiles(files.slice(0, MAX_RECEIPT_PHOTOS)))));
}
const onReceipt = (ev: Event) => readOneReceipt(pickImages(ev, MAX_RECEIPT_PHOTOS));
/** 長收據補拍下一段：接在後面、重疊的行不重複；這段有總額就用這段的 */
async function onReceiptMore(ev: Event) {
  const files = pickImages(ev, MAX_RECEIPT_PHOTOS);
  if (!files.length) return;
  await withReceiptReading("正在讀下一段…", async () => {
    const ex = await readReceiptFiles(files);
    const wrap = (list: ItemDraft[]) => list.map((d) => ({ name: d.name, original: d.original, amount: Number(d.amount) || 0, d }));
    const merged = appendReceiptItems(wrap(items.value || []), wrap(toDrafts(ex))).map((x) => x.d);
    items.value = merged;
    amount.value = String(ex.total ?? draftsSum(merged));
    title.value = receiptTitle(merged);
  });
}
/** 多張收據各記一筆：一張一張讀，讀好的排隊確認 */
async function onReceiptBatch(ev: Event) {
  const files = pickImages(ev, MAX_BATCH_RECEIPTS);
  if (!files.length) return;
  await withReceiptReading("", async () => {
    const drafts: ReceiptDraft[] = [];
    let failed = 0;
    for (let i = 0; i < files.length; i++) {
      receiptProgress.value = `正在讀第 ${i + 1}／${files.length} 張收據…`;
      try {
        drafts.push(draftFrom(await readReceiptFiles([files[i]])));
      } catch (e) {
        if ((e as Error).message === "rate-limited" || (e as Error).message === "no-key") throw e;
        failed++;
      }
    }
    if (!drafts.length) throw new Error("no-items");
    loadDraft(drafts[0]);
    receiptQueue.value = drafts.slice(1);
    if (failed) receiptError.value = `有 ${failed} 張讀不出來，可以手動補記。`;
  });
}
function nextQueued(): boolean {
  const next = receiptQueue.value.shift();
  if (!next) return false;
  const queue = receiptQueue.value;
  reset();
  receiptQueue.value = queue;
  loadDraft(next);
  return true;
}
function skipQueued() {
  if (!nextQueued()) emit("done");
}
function startManualItems() {
  receiptError.value = "";
  items.value = [{ name: title.value, amount: amount.value, among: [...among.value] }];
}

// ── 送出 ──
const validItems = computed(() =>
  (items.value || []).map((it) => ({ name: it.name, original: it.original, amount: Number(String(it.amount).replace(/,/g, "")), among: it.among })),
);
const itemsOk = computed(() => validItems.value.length > 0 && validItems.value.every((it) => it.amount > 0 && it.among.length > 0));
const canSubmit = computed(
  () => Number(amount.value) > 0 && Boolean(paidBy.value) && (items.value ? itemsOk.value : among.value.length > 0) && !props.busy,
);
const sharePreview = computed(() => {
  const n = Number(amount.value);
  if (items.value || !(n > 0) || !among.value.length) return "";
  const each = (currency.value === "local" ? n * props.book.rateToTwd : n) / among.value.length;
  return `每人約 ${twd(each)}`;
});
async function submit() {
  const base = { title: title.value, amount: amount.value, currency: currency.value, paidBy: paidBy.value, date: date.value };
  const payload = items.value
    ? { ...base, among: [...new Set(validItems.value.flatMap((it) => it.among))], items: validItems.value }
    : { ...base, among: among.value };
  const ok = editingId.value
    ? await props.send({ action: "updateExpense", expenseId: editingId.value, ...payload })
    : await props.send({ action: "addExpense", ...payload });
  if (!ok) return;
  try { localStorage.setItem(LAST_PAYER_KEY + props.bookId, paidBy.value); } catch { /* 存不了沒關係 */ }
  if (!nextQueued()) emit("done");
}
async function remove() {
  if (editingId.value && (await props.send({ action: "removeExpense", expenseId: editingId.value }))) emit("done");
}

// 旅伴加人：還沒開始填才跟著更新「分給誰」
watch(
  () => props.book.members.map((m) => m.id).join(","),
  () => { if (!editingId.value && !amount.value && !items.value) among.value = allMemberIds(); },
);

defineExpose({ reset, edit, readOneReceipt });
</script>

<template>
<form class="space-y-4" data-testid="split-form" @submit.prevent="submit">
  <div class="flex items-center justify-between gap-2">
    <h3 class="text-card font-bold text-[#1E3240]">{{ editingId ? "修改這筆" : "記一筆" }}</h3>
    <p v-if="receiptQueue.length" class="text-desc flex items-center gap-2 text-[#4A6B5D]" data-testid="split-receipt-queue">
      後面還有 {{ receiptQueue.length }} 張
      <button type="button" class="rounded-full px-1 text-[#566C7C] hover:text-[#1E3240] hover:underline" @click="skipQueued">略過這張</button>
    </p>
  </div>

  <!-- 金額：最大、最先看到 -->
  <div class="space-y-2">
    <div class="flex items-center gap-2">
      <input
        v-model="amount"
        type="text"
        inputmode="decimal"
        class="text-body input min-w-0 flex-1 font-mono-num"
        :placeholder="items ? '收據總額' : '金額'"
        :aria-label="items ? '收據總額' : '金額'"
        data-testid="split-amount"
      />
      <div v-if="isMulti" class="inline-flex shrink-0 rounded-full bg-[#EEF3F6] p-0.5" role="group" aria-label="幣別">
        <button
          v-for="c in (['local', 'TWD'] as const)"
          :key="c"
          type="button"
          class="text-desc rounded-full px-3 py-1.5"
          :class="currency === c ? 'bg-white font-medium text-[#1E3240] shadow-sm' : 'text-[#566C7C]'"
          :aria-pressed="currency === c"
          @click="currency = c"
        >{{ c === "local" ? book.localLabel : "台幣" }}</button>
      </div>
    </div>
    <div class="flex items-center gap-2">
      <input v-model="title" type="text" class="text-body input min-w-0 flex-1" maxlength="40" placeholder="買了什麼（選填）" aria-label="品項" />
      <input v-model="date" type="date" class="text-body input w-[9.5rem] shrink-0" aria-label="日期" data-testid="split-date" />
    </div>
  </div>

  <!-- 收據 -->
  <div v-if="!items" class="flex flex-wrap items-center gap-x-4 gap-y-1">
    <label class="text-desc cursor-pointer font-medium text-[#4A6B5D] hover:underline" :class="receiptReading ? 'pointer-events-none opacity-60' : ''">
      拍收據逐項分
      <input type="file" accept="image/*" multiple class="sr-only" data-testid="split-receipt-input" :disabled="receiptReading" @change="onReceipt" />
    </label>
    <label class="text-desc cursor-pointer text-[#566C7C] hover:underline" :class="receiptReading ? 'pointer-events-none opacity-60' : ''">
      多張收據各記一筆
      <input type="file" accept="image/*" multiple class="sr-only" data-testid="split-receipt-batch" :disabled="receiptReading" @change="onReceiptBatch" />
    </label>
    <button type="button" class="text-desc text-[#566C7C] hover:underline" @click="startManualItems">手動逐項</button>
  </div>
  <p v-if="receiptReading" class="text-desc text-[#566C7C]">{{ receiptProgress }}</p>
  <p v-if="receiptError" class="text-desc text-[#9A3E20]" role="alert">{{ receiptError }}</p>

  <!-- 誰付的 -->
  <div class="space-y-1.5">
    <p class="text-label font-medium text-[#1E3240]">誰付的</p>
    <div class="flex flex-wrap gap-1.5">
      <button
        v-for="m in book.members"
        :key="m.id"
        type="button"
        class="text-desc inline-flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-3"
        :class="paidBy === m.id ? 'border-[#1E3240] bg-[#1E3240] text-white' : 'border-[#D7E1E8] bg-white text-[#3C5464]'"
        :aria-pressed="paidBy === m.id"
        @click="paidBy = m.id"
      ><SplitAvatar :name="m.name" :index="memberIndex(m.id)" size="sm" />{{ m.name }}</button>
    </div>
  </div>

  <!-- 分給誰／逐項 -->
  <div v-if="items" class="space-y-1.5">
    <div class="flex items-center justify-between gap-2">
      <p class="text-label font-medium text-[#1E3240]">每一項是誰的</p>
      <button type="button" class="text-desc text-[#566C7C] hover:text-[#1E3240] hover:underline" @click="items = null">改回平均分</button>
    </div>
    <SplitReceiptItems
      v-model:items="items"
      :members="book.members"
      :total="Number(amount) || 0"
      :unit-label="currency === 'local' ? book.localLabel : '台幣'"
      :rate="currency === 'local' ? book.rateToTwd : 1"
    />
    <label class="text-desc inline-flex cursor-pointer font-medium text-[#4A6B5D] hover:underline" :class="receiptReading ? 'pointer-events-none opacity-60' : ''">
      ＋ 補拍下一段（收據太長拍不完）
      <input type="file" accept="image/*" multiple class="sr-only" data-testid="split-receipt-more" :disabled="receiptReading" @change="onReceiptMore" />
    </label>
  </div>
  <div v-else class="space-y-1.5">
    <p class="text-label flex items-baseline justify-between gap-2 font-medium text-[#1E3240]">
      分給誰
      <span v-if="sharePreview" class="text-desc font-mono-num font-normal text-[#566C7C]">{{ sharePreview }}</span>
    </p>
    <div class="flex flex-wrap gap-1.5">
      <button
        v-for="m in book.members"
        :key="m.id"
        type="button"
        class="text-desc inline-flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-3"
        :class="among.includes(m.id) ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#2F4A3E]' : 'border-[#D7E1E8] bg-white text-[#566C7C]'"
        :aria-pressed="among.includes(m.id)"
        @click="toggleAmong(m.id)"
      ><SplitAvatar :name="m.name" :index="memberIndex(m.id)" size="sm" />{{ m.name }}</button>
    </div>
  </div>

  <div class="flex items-center gap-2 border-t border-[#EEF3F6] pt-3">
    <button v-if="editingId" type="button" class="text-desc text-[#566C7C] hover:text-[#9A3E20] hover:underline" @click="remove">刪除這筆</button>
    <span class="flex-1"></span>
    <button type="button" class="btn btn-pill btn-sm btn-h-sm font-medium" @click="emit('done')">取消</button>
    <button type="submit" class="btn btn-brand btn-pill btn-sm btn-h-sm px-6 font-medium" :disabled="!canSubmit" data-testid="split-submit">
      {{ editingId ? "儲存" : "記下來" }}
    </button>
  </div>
</form>
</template>
