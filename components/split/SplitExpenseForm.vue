<script setup lang="ts">
// 記一筆／改一筆（放在 Bottom Sheet 裡）：金額、幣別、日期、拍收據逐項分、誰付的、分給誰。
// 少打字：誰付的、分給誰都用點的；預設「我」付、大家分。
import { computed, ref, watch } from "vue";
import SplitAvatar from "~/components/split/SplitAvatar.vue";
import SplitReceiptItems, { type ItemDraft } from "~/components/split/SplitReceiptItems.vue";
import { compressImageFile } from "~/utils/imageCompress";
import { listKnownCurrencies } from "~/utils/destination";
import { fxFromInput, fxInputValue, fxPerTwd } from "~/utils/fxDisplay";
import { RECEIPT_MAX_PHOTOS, convertReceiptToTwd, fitReceiptCurrency, receiptTitle, type ReceiptExtract } from "~/utils/receiptImport";
import { SPLIT_MAX_SHARE, type SplitAction, type SplitBook, type SplitExpense } from "~/utils/splitBill";
import { expenseDate, localYmd } from "~/utils/splitViews";

const props = defineProps<{
  book: SplitBook;
  bookId: string;
  meId: string;
  busy: boolean;
  send: (action: SplitAction) => Promise<boolean>;
  readReceipt: (images: string[]) => Promise<{ extracts: ReceiptExtract[]; source: string }>;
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
/** 不平均分：每個人幾份（0＝這筆沒他）；null＝平均分 */
const shares = ref<Record<string, number> | null>(null);
/** 收據逐項；null＝平均分 */
const items = ref<ItemDraft[] | null>(null);
/** 消費日期：預設今天，收據讀得到日期就用收據的 */
const date = ref(localYmd());
const receiptReading = ref(false);
const receiptProgress = ref("");
const receiptError = ref("");
/** 查不到匯率時的提醒 */
const receiptNote = ref("");
/** 收據是帳本沒有的幣別、已換成台幣：記原始金額，改匯率時整張重算 */
interface ReceiptFx { label: string; rateToTwd: number; original: ReceiptExtract }
const receiptFx = ref<ReceiptFx | null>(null);
const fxInput = ref("");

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
  shares.value = null;
  items.value = null;
  receiptError.value = "";
  receiptNote.value = "";
  receiptFx.value = null;
  receiptQueue.value = [];
  receiptTotal.value = 0;
}
function edit(e: SplitExpense) {
  reset();
  editingId.value = e.id;
  amount.value = String(e.amount);
  title.value = e.title;
  currency.value = e.currency;
  paidBy.value = e.paidBy;
  among.value = [...e.among];
  shares.value = e.shares ? Object.fromEntries(props.book.members.map((m) => [m.id, e.among.includes(m.id) ? e.shares![m.id] ?? 1 : 0])) : null;
  date.value = expenseDate(e) || localYmd();
  items.value = e.items ? e.items.map((it) => ({ name: it.name, original: it.original, amount: String(it.amount), among: [...it.among] })) : null;
}

function toggleAmong(id: string) {
  among.value = among.value.includes(id) ? among.value.filter((x) => x !== id) : [...among.value, id];
}

// ── 不平均分：照份數（例如住 3 晚和 1 晚的人填 3 份、1 份）──
function startShares() {
  shares.value = Object.fromEntries(props.book.members.map((m) => [m.id, among.value.includes(m.id) ? 1 : 0]));
}
function stopShares() {
  if (shares.value) among.value = props.book.members.filter((m) => (shares.value![m.id] || 0) > 0).map((m) => m.id);
  shares.value = null;
}
function stepShare(id: string, delta: number) {
  if (!shares.value) return;
  shares.value = { ...shares.value, [id]: Math.min(SPLIT_MAX_SHARE, Math.max(0, (shares.value[id] || 0) + delta)) };
}
/** 實際分到的人（份數模式看份數 > 0） */
const sharingIds = computed(() =>
  shares.value ? props.book.members.filter((m) => (shares.value![m.id] || 0) > 0).map((m) => m.id) : among.value,
);
const totalShares = computed(() => sharingIds.value.reduce((sum, id) => sum + (shares.value?.[id] ?? 1), 0));
/** 份數模式每個人分到多少台幣（金額還沒填回 0） */
function shareTwd(id: string): number {
  const n = Number(amount.value);
  const w = shares.value?.[id] ?? 0;
  if (!(n > 0) || !w || !totalShares.value) return 0;
  return ((currency.value === "local" ? n * props.book.rateToTwd : n) * w) / totalShares.value;
}

// ── 收據 ──
const RECEIPT_ERROR: Record<string, string> = {
  "no-key": "收據辨識暫時不能用，可以改手動逐項輸入。",
  "rate-limited": "辨識次數太多了，過一小時再試，或先手動逐項輸入。",
  "bad-image": "這張照片讀不出來，換一張 JPG 或 PNG 再試。",
  "too-many": `一次最多 ${RECEIPT_MAX_PHOTOS} 張照片，分兩次拍。`,
  "no-items": "沒在照片裡找到品項。拍正一點、整張收據入鏡再試一次，或改手動逐項輸入。",
};
/** 讀出好幾張收據時各記一筆：讀好的排隊，記完一筆自動帶下一張 */
interface ReceiptDraft { items: ItemDraft[]; amount: string; currency?: "local" | "TWD"; title: string; date?: string; note: string; fx: ReceiptFx | null }
const receiptQueue = ref<ReceiptDraft[]>([]);
const receiptTotal = ref(0);

const allMemberIds = () => props.book.members.map((m) => m.id);
/** 照片一次送去讀：同一張長收據分段拍的會合成一份，不同收據各一份 */
async function readReceiptFiles(files: File[]): Promise<ReceiptExtract[]> {
  let images: string[];
  try { images = await Promise.all(files.map((f) => compressImageFile(f, 2400))); } catch { throw new Error("bad-image"); }
  const res = await props.readReceipt(images);
  if (!res.extracts.length) throw new Error(res.source === "gemini" ? "no-items" : res.source);
  return res.extracts;
}
const toDrafts = (ex: ReceiptExtract): ItemDraft[] =>
  ex.items.map((it) => ({ name: it.name, original: it.original, amount: String(it.amount), among: allMemberIds() }));
const draftsSum = (list: ItemDraft[]) => Math.round(list.reduce((sum, it) => sum + (Number(it.amount) || 0), 0) * 100) / 100;
const knownCurrencies = listKnownCurrencies();
function draftFrom(raw: ReceiptExtract): ReceiptDraft {
  const { extract: ex, currency: cur, note, fx } = fitReceiptCurrency(raw, props.book.localCode, knownCurrencies);
  const list = toDrafts(ex);
  return { items: list, amount: String(ex.total ?? draftsSum(list)), currency: cur, title: receiptTitle(ex.items), date: ex.date, note, fx: fx ? { ...fx, original: raw } : null };
}
/** 改收據匯率：用原始金額整張重算，品項分給誰不變 */
function applyReceiptFx() {
  const fx = receiptFx.value;
  if (!fx || !items.value) return;
  const rate = fxFromInput(fxInput.value, fxPerTwd(fx.rateToTwd));
  if (rate === null) { fxInput.value = fxInputValue(fx.rateToTwd); return; }
  const ex = convertReceiptToTwd(fx.original, rate);
  items.value = items.value.map((it, i) => (ex.items[i] ? { ...it, amount: String(ex.items[i].amount) } : it));
  amount.value = String(ex.total ?? draftsSum(items.value));
  receiptFx.value = { ...fx, rateToTwd: rate };
}
function loadDraft(d: ReceiptDraft) {
  items.value = d.items;
  amount.value = d.amount;
  if (d.currency) currency.value = d.currency;
  receiptNote.value = d.note;
  receiptFx.value = d.fx;
  fxInput.value = d.fx ? fxInputValue(d.fx.rateToTwd) : "";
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
/** 拍收據（可以一次選好幾張）：讀出幾張收據就排幾筆，一筆一筆確認 */
async function readReceipts(files: File[]) {
  if (!files.length) return;
  if (files.length > RECEIPT_MAX_PHOTOS) {
    receiptError.value = RECEIPT_ERROR["too-many"];
    return;
  }
  const label = files.length > 1 ? `正在讀 ${files.length} 張照片、把品名翻成中文…` : "正在讀收據、把品名翻成中文…";
  await withReceiptReading(label, async () => {
    const drafts = (await readReceiptFiles(files)).map(draftFrom);
    loadDraft(drafts[0]);
    receiptQueue.value = drafts.slice(1);
    receiptTotal.value = drafts.length;
  });
}
function onReceipt(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const files = Array.from(input.files || []).filter((f) => f.type.startsWith("image/"));
  input.value = "";
  void readReceipts(files);
}
function nextQueued(): boolean {
  const next = receiptQueue.value.shift();
  if (!next) return false;
  const queue = receiptQueue.value;
  const total = receiptTotal.value;
  reset();
  receiptQueue.value = queue;
  receiptTotal.value = total;
  loadDraft(next);
  return true;
}
function skipQueued() {
  if (!nextQueued()) emit("done");
}
function startManualItems() {
  receiptError.value = "";
  items.value = [{ name: title.value, amount: amount.value, among: [...sharingIds.value] }];
  shares.value = null;
}

// ── 送出 ──
const validItems = computed(() =>
  (items.value || []).map((it) => ({ name: it.name, original: it.original, amount: Number(String(it.amount).replace(/,/g, "")), among: it.among })),
);
const itemsOk = computed(() => validItems.value.length > 0 && validItems.value.every((it) => it.amount > 0 && it.among.length > 0));
const canSubmit = computed(
  () => Number(amount.value) > 0 && Boolean(paidBy.value) && (items.value ? itemsOk.value : sharingIds.value.length > 0) && !props.busy,
);
const sharePreview = computed(() => {
  const n = Number(amount.value);
  if (items.value || shares.value || !(n > 0) || !among.value.length) return "";
  const each = (currency.value === "local" ? n * props.book.rateToTwd : n) / among.value.length;
  return `每人約 ${twd(each)}`;
});
async function submit() {
  const base = { title: title.value, amount: amount.value, currency: currency.value, paidBy: paidBy.value, date: date.value };
  const payload = items.value
    ? { ...base, among: [...new Set(validItems.value.flatMap((it) => it.among))], items: validItems.value }
    : shares.value
      ? { ...base, among: sharingIds.value, shares: Object.fromEntries(sharingIds.value.map((id) => [id, shares.value![id]])) }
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

defineExpose({ reset, edit, readReceipts });
</script>

<template>
<form class="space-y-4" data-testid="split-form" @submit.prevent="submit">
  <div class="flex items-center justify-between gap-2">
    <h3 class="text-card font-bold text-[#1E3240]">{{ editingId ? "修改這筆" : "記一筆" }}</h3>
    <p v-if="receiptTotal > 1" class="text-desc flex items-center gap-2 text-[#4A6B5D]" data-testid="split-receipt-queue">
      第 {{ receiptTotal - receiptQueue.length }}／{{ receiptTotal }} 張收據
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
      拍收據逐項分<span class="font-normal text-[#566C7C]">（可一次選多張）</span>
      <input type="file" accept="image/*" multiple class="sr-only" data-testid="split-receipt-input" :disabled="receiptReading" @change="onReceipt" />
    </label>
    <button type="button" class="text-desc text-[#566C7C] hover:underline" @click="startManualItems">手動逐項</button>
  </div>
  <p v-if="receiptReading" class="text-desc text-[#566C7C]">{{ receiptProgress }}</p>
  <p v-if="receiptError" class="text-desc text-[#9A3E20]" role="alert">{{ receiptError }}</p>
  <p v-if="receiptNote" class="text-desc rounded-xl border border-[#4A6B5D]/30 bg-[#F1F6F3] px-3 py-2 text-[#2F4A3E]" role="status" data-testid="split-receipt-note">{{ receiptNote }}</p>
  <div v-if="receiptFx" class="text-desc space-y-1.5 rounded-xl border border-[#4A6B5D]/30 bg-[#F1F6F3] px-3 py-2 text-[#2F4A3E]" role="status" data-testid="split-receipt-fx">
    <p>{{ receiptFx.label }}收據已換成台幣，匯率可以改成你實際刷到的。</p>
    <label class="flex flex-wrap items-center gap-1.5">
      <template v-if="fxPerTwd(receiptFx.rateToTwd)">1 台幣 =</template><template v-else>1 {{ receiptFx.label }} =</template>
      <input v-model="fxInput" type="text" inputmode="decimal" class="text-body input input-sm w-24 font-mono-num" aria-label="收據匯率" data-testid="split-receipt-rate" @change="applyReceiptFx" />
      {{ fxPerTwd(receiptFx.rateToTwd) ? receiptFx.label : "台幣" }}
    </label>
  </div>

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
  </div>
  <div v-else class="space-y-1.5" data-testid="split-among">
    <div class="flex items-center justify-between gap-2">
      <p class="text-label font-medium text-[#1E3240]">分給誰</p>
      <button
        type="button"
        class="text-desc text-[#566C7C] hover:text-[#1E3240] hover:underline"
        data-testid="split-shares-toggle"
        @click="shares ? stopShares() : startShares()"
      >{{ shares ? "改回平均分" : "不平均分" }}</button>
    </div>

    <!-- 平均分：點選誰有份 -->
    <template v-if="!shares">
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
      <p v-if="sharePreview" class="text-desc font-mono-num text-[#566C7C]">{{ sharePreview }}</p>
    </template>

    <!-- 不平均分：每個人幾份，0 份＝這筆沒他 -->
    <template v-else>
      <ul class="overflow-hidden rounded-xl border border-[#E6EEF3]" data-testid="split-shares">
        <li v-for="(m, i) in book.members" :key="m.id" class="flex items-center gap-2.5 px-3 py-2" :class="i ? 'border-t border-[#F0F4F7]' : ''">
          <SplitAvatar :name="m.name" :index="memberIndex(m.id)" size="sm" />
          <span class="text-body min-w-0 flex-1 truncate" :class="shares[m.id] ? 'text-[#1E3240]' : 'text-[#566C7C]'">{{ m.name }}</span>
          <span class="inline-flex shrink-0 items-center rounded-full bg-[#EEF3F6]">
            <button type="button" class="flex h-8 w-8 items-center justify-center rounded-full text-[#1E3240] hover:bg-white disabled:opacity-40" :disabled="!shares[m.id]" :aria-label="`${m.name} 少一份`" @click="stepShare(m.id, -1)">−</button>
            <span class="text-desc font-mono-num w-10 text-center text-[#1E3240]" aria-live="polite">{{ shares[m.id] || 0 }} 份</span>
            <button type="button" class="flex h-8 w-8 items-center justify-center rounded-full text-[#1E3240] hover:bg-white" :aria-label="`${m.name} 多一份`" @click="stepShare(m.id, 1)">+</button>
          </span>
          <span class="text-desc font-mono-num min-w-[4.5rem] shrink-0 whitespace-nowrap text-right text-[#566C7C]">{{ shares[m.id] && shareTwd(m.id) ? twd(shareTwd(m.id)) : "—" }}</span>
        </li>
      </ul>
      <p class="text-desc text-[#566C7C]">住 3 晚填 3 份、住 1 晚填 1 份；0 份＝這筆沒他。</p>
    </template>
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
