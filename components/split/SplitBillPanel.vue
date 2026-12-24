<script setup lang="ts">
// 分帳本畫面（模組）：獨立頁 /split/[id] 與規劃器的「分帳」面板共用同一個元件。
// 少打字：誰付的、分給誰都用點的；金額之外只有品項選填。
import { computed, onBeforeUnmount, onMounted, ref, toRef, watch } from "vue";
import SplitReceiptItems, { type ItemDraft } from "~/components/split/SplitReceiptItems.vue";
import SplitSettleImage from "~/components/split/SplitSettleImage.vue";
import { useMySplitBooks } from "~/composables/useMySplitBooks";
import { compressImageFile } from "~/utils/imageCompress";
import { expenseDate, groupExpensesByDate, localYmd, memberDetail, splitDateLabel } from "~/utils/splitViews";
import { appendReceiptItems, receiptTitle, type ReceiptExtract } from "~/utils/receiptImport";
import { useSplitBook } from "~/composables/useSplitBook";
import { mySettlement } from "~/utils/mySplitBooks";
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

// ── 我是誰：記帳時預設我付的、結算挑出跟我有關的（沒登入記在這台裝置，登入後換裝置也記得）──
const mine = useMySplitBooks();
const meId = ref("");
const me = computed(() => book.value?.members.find((m) => m.id === meId.value) || null);
const mySettle = computed(() => (me.value ? mySettlement(transfers.value, me.value.id) : null));
function setMe(memberId: string) {
  meId.value = memberId;
  mine.setLocalMe(props.bookId, memberId);
  void mine.saveBook({ id: props.bookId, editKey: props.editKey, memberId });
  if (formUntouched()) resetForm();
}
async function syncMine() {
  meId.value = mine.localMe(props.bookId);
  const saved = (await mine.loadBooks()).find((b) => b.id === props.bookId);
  if (!meId.value && saved?.memberId) {
    meId.value = saved.memberId;
    mine.setLocalMe(props.bookId, saved.memberId);
  }
  // 打開就記進我的帳本（沒登入會略過）；這台裝置認領過、帳號還沒記的一起帶上
  const memberId = meId.value && !saved?.memberId ? meId.value : undefined;
  await mine.saveBook({ id: props.bookId, editKey: props.editKey, memberId });
  if (formUntouched()) resetForm();
}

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
/** 收據逐項；null＝平均分 */
const items = ref<ItemDraft[] | null>(null);
/** 消費日期：預設今天，收據讀得到日期就用收據的 */
const date = ref(localYmd());
const receiptReading = ref(false);
const receiptError = ref("");
const formUntouched = () => !editingId.value && !amount.value && !items.value;

function resetForm() {
  editingId.value = null;
  amount.value = "";
  title.value = "";
  date.value = localYmd();
  const members = book.value?.members || [];
  let last = "";
  try { last = localStorage.getItem(LAST_PAYER_KEY + props.bookId) || ""; } catch { /* 無痕模式 */ }
  paidBy.value = me.value?.id || (members.some((m) => m.id === last) ? last : members[0]?.id || "");
  among.value = members.map((m) => m.id);
  items.value = null;
  receiptError.value = "";
}
// 成員變了（旅伴加人）：表單還沒動過才重設，避免打到一半被洗掉
watch(
  () => book.value?.members.map((m) => m.id).join(","),
  () => {
    if (formUntouched()) resetForm();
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
  date.value = expenseDate(e) || localYmd();
  items.value = e.items ? e.items.map((it) => ({ name: it.name, original: it.original, amount: String(it.amount), among: [...it.among] })) : null;
  receiptError.value = "";
}

// ── 收據逐項 ──
const allMemberIds = () => (book.value?.members || []).map((m) => m.id);
const RECEIPT_ERROR: Record<string, string> = {
  "no-key": "收據辨識暫時不能用，可以改手動逐項輸入。",
  "rate-limited": "辨識次數太多了，過一小時再試，或先手動逐項輸入。",
  "bad-image": "這張照片讀不出來，換一張 JPG 或 PNG 再試。",
  "too-many": "同一張收據最多 4 張照片。",
  "no-items": "沒在照片裡找到品項。拍正一點、整張收據入鏡再試一次，或改手動逐項輸入。",
};
const MAX_RECEIPT_PHOTOS = 4;
const MAX_BATCH_RECEIPTS = 10;
const receiptProgress = ref("");
/** 多張收據各記一筆：讀好的排隊，記完一筆自動帶下一張 */
interface ReceiptDraft { items: ItemDraft[]; amount: string; currency?: "local" | "TWD"; title: string; date?: string }
const receiptQueue = ref<ReceiptDraft[]>([]);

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
  const res = await split.readReceipt(images);
  if (!res.extract) throw new Error(res.source);
  if (!res.extract.items.length) throw new Error("no-items");
  return res.extract;
}
const toDrafts = (ex: ReceiptExtract): ItemDraft[] =>
  ex.items.map((it) => ({ name: it.name, original: it.original, amount: String(it.amount), among: allMemberIds() }));
const draftsSum = (list: ItemDraft[]) => Math.round(list.reduce((sum, it) => sum + (Number(it.amount) || 0), 0) * 100) / 100;
function currencyOf(ex: ReceiptExtract): "local" | "TWD" | undefined {
  if (ex.currency === "TWD") return "TWD";
  return ex.currency && ex.currency === book.value?.localCode ? "local" : undefined;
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
  if (!book.value) return;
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
async function onReceipt(ev: Event) {
  const files = pickImages(ev, MAX_RECEIPT_PHOTOS);
  if (!files.length) return;
  await withReceiptReading("正在讀收據、把品名翻成中文…", async () => loadDraft(draftFrom(await readReceiptFiles(files))));
}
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
function nextQueued() {
  const next = receiptQueue.value.shift();
  if (next) loadDraft(next);
}
function skipQueued() {
  resetForm();
  nextQueued();
}
function startManualItems() {
  receiptError.value = "";
  items.value = [{ name: title.value, amount: amount.value, among: [...among.value] }];
}
const validItems = computed(() =>
  (items.value || []).map((it) => ({ name: it.name, original: it.original, amount: Number(String(it.amount).replace(/,/g, "")), among: it.among })),
);
const itemsOk = computed(() => validItems.value.length > 0 && validItems.value.every((it) => it.amount > 0 && it.among.length > 0));
async function submitExpense() {
  const payload = items.value
    ? { title: title.value, amount: amount.value, currency: currency.value, paidBy: paidBy.value, among: [...new Set(validItems.value.flatMap((it) => it.among))], items: validItems.value, date: date.value }
    : { title: title.value, amount: amount.value, currency: currency.value, paidBy: paidBy.value, among: among.value, date: date.value };
  const ok = editingId.value
    ? await split.send({ action: "updateExpense", expenseId: editingId.value, ...payload })
    : await split.send({ action: "addExpense", ...payload });
  if (!ok) return;
  try { localStorage.setItem(LAST_PAYER_KEY + props.bookId, paidBy.value); } catch { /* 存不了沒關係 */ }
  resetForm();
  nextQueued();
}
async function removeEditing() {
  if (!editingId.value) return;
  if (await split.send({ action: "removeExpense", expenseId: editingId.value })) resetForm();
}
const canSubmit = computed(
  () => Number(amount.value) > 0 && Boolean(paidBy.value) && (items.value ? itemsOk.value : among.value.length > 0) && !busy.value,
);
const sharePreview = computed(() => {
  const n = Number(amount.value);
  if (items.value || !(n > 0) || !among.value.length || !book.value) return "";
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

const dayGroups = computed(() => (book.value ? groupExpensesByDate(book.value) : []));

// ── 每個人的明細：點名字展開，看他買了哪些、每筆分多少 ──
const openMemberId = ref("");
const memberRows = computed(() => {
  const b = book.value;
  return b ? b.members.map((m) => ({ member: m, detail: memberDetail(b, m.id) })) : [];
});
/** 某人明細按日期分組（只列他有分到的；他先付的錢已經在標題列的「付」） */
const personDays = (lines: ReturnType<typeof memberDetail>["lines"]) => {
  const out: { date: string; label: string; lines: typeof lines }[] = [];
  for (const line of lines.filter((l) => l.shareLocal > 0)) {
    const last = out[out.length - 1];
    if (last && last.date === line.date) last.lines.push(line);
    else out.push({ date: line.date, label: splitDateLabel(line.date), lines: [line] });
  }
  return out;
};
const localFmt = (n: number, e: SplitExpense) =>
  e.currency === "local" && book.value ? `${Math.round(n).toLocaleString()} ${book.value.localLabel}` : twd(n);

// 開著時每 30 秒看一下旅伴有沒有新記帳（分頁在背景就不抓）
let timer: ReturnType<typeof setInterval> | null = null;
onMounted(async () => {
  await split.refresh();
  resetForm();
  void syncMine();
  timer = setInterval(() => {
    if (document.visibilityState === "visible" && !busy.value) void split.refresh({ silent: true });
  }, 30000);
});
onBeforeUnmount(() => { if (timer) clearInterval(timer); });
watch(() => [props.bookId, props.editKey], () => { void split.refresh().then(resetForm).then(syncMine); });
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

    <!-- 我的結算 -->
    <div v-if="me && mySettle" class="flex items-start justify-between gap-3 rounded-xl border border-[#C5D8CC] bg-[#E3ECE6]/55 px-3 py-2.5" data-testid="split-me">
      <div class="min-w-0 space-y-0.5">
        <p class="text-desc text-[#4A6B5D]">我是 {{ me.name }}</p>
        <p v-for="p in mySettle.pay" :key="`p-${p.name}`" class="text-body text-[#1E3240]">你要給 <span class="font-medium">{{ p.name }}</span> <span class="font-mono-num font-semibold">{{ twd(p.amountTwd) }}</span></p>
        <p v-for="r in mySettle.receive" :key="`r-${r.name}`" class="text-body text-[#1E3240]"><span class="font-medium">{{ r.name }}</span> 要給你 <span class="font-mono-num font-semibold">{{ twd(r.amountTwd) }}</span></p>
        <p v-if="!mySettle.pay.length && !mySettle.receive.length" class="text-body text-[#1E3240]">{{ book.expenses.length ? "你目前打平，不用給也不用收。" : "記帳後這裡會告訴你要給誰多少。" }}</p>
      </div>
      <button type="button" class="text-desc shrink-0 rounded-full px-1 py-1 text-[#566C7C] hover:text-[#1E3240] hover:underline" @click="setMe('')">不是你？</button>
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

    <!-- 認領身分：還沒選才出現，選完就收起來 -->
    <section v-if="book.members.length && !me" class="space-y-2 rounded-xl border border-[#E6EEF3] bg-white px-3 py-2.5" data-testid="split-claim">
      <p class="text-desc text-[#566C7C]">你是哪一位？選了之後記帳會預設你付的，也會直接告訴你要給誰多少。</p>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="m in book.members"
          :key="m.id"
          type="button"
          class="text-desc rounded-full border border-[#D7E1E8] px-3 py-1.5 text-[#1E3240] hover:border-[#4A6B5D]"
          @click="setMe(m.id)"
        >我是 {{ m.name }}</button>
      </div>
    </section>

    <!-- 記一筆 -->
    <form v-if="book.members.length" class="space-y-3 rounded-[20px] border border-[#E6EEF3] bg-white p-4" data-testid="split-form" @submit.prevent="submitExpense">
      <div class="flex items-center justify-between gap-2">
        <h3 class="text-label font-medium text-[#1E3240]">{{ editingId ? "修改這筆" : "記一筆" }}</h3>
        <p v-if="receiptQueue.length" class="text-desc flex items-center gap-2 text-[#4A6B5D]" data-testid="split-receipt-queue">
          後面還有 {{ receiptQueue.length }} 張收據
          <button type="button" class="rounded-full px-1 text-[#566C7C] hover:text-[#1E3240] hover:underline" @click="skipQueued">略過這張</button>
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <input
          v-model="amount"
          type="text"
          inputmode="decimal"
          class="text-body input w-36 font-mono-num"
          :placeholder="items ? '收據總額' : '金額'"
          :aria-label="items ? '收據總額' : '金額'"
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
        <input v-model="date" type="date" class="text-body input input-sm w-40" aria-label="日期" data-testid="split-date" />
      </div>
      <div v-if="!items" class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <label class="btn btn-pill btn-sm btn-h-sm cursor-pointer font-medium" :class="receiptReading ? 'pointer-events-none opacity-60' : ''">
          {{ receiptReading ? "讀收據中…" : "拍收據逐項分" }}
          <input type="file" accept="image/*" multiple class="sr-only" data-testid="split-receipt-input" :disabled="receiptReading" @change="onReceipt" />
        </label>
        <button type="button" class="text-desc rounded-full px-1 py-1 text-[#4A6B5D] hover:underline" @click="startManualItems">手動逐項</button>
        <label class="text-desc cursor-pointer rounded-full px-1 py-1 text-[#4A6B5D] hover:underline" :class="receiptReading ? 'pointer-events-none opacity-60' : ''">
          多張收據各記一筆
          <input type="file" accept="image/*" multiple class="sr-only" data-testid="split-receipt-batch" :disabled="receiptReading" @change="onReceiptBatch" />
        </label>
      </div>
      <p v-if="!items && !receiptReading" class="text-desc -mt-1 text-[#566C7C]">長收據可以分段拍，一次選最多 4 張照片。</p>
      <p v-if="receiptReading" class="text-desc text-[#566C7C]">{{ receiptProgress }}</p>
      <p v-if="receiptError" class="text-desc text-[#9A3E20]" role="alert">{{ receiptError }}</p>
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

      <div v-if="items" class="space-y-1">
        <div class="flex items-center justify-between gap-2">
          <p class="text-label text-[#566C7C]">每一項是誰的</p>
          <button type="button" class="text-desc rounded-full px-1 py-1 text-[#566C7C] hover:text-[#1E3240] hover:underline" @click="items = null">改回平均分</button>
        </div>
        <SplitReceiptItems
          v-model:items="items"
          :members="book.members"
          :total="Number(amount) || 0"
          :unit-label="currency === 'local' ? book.localLabel : '台幣'"
          :rate="currency === 'local' ? book.rateToTwd : 1"
        />
        <label class="text-desc inline-flex cursor-pointer rounded-full px-1 py-1 font-medium text-[#4A6B5D] hover:underline" :class="receiptReading ? 'pointer-events-none opacity-60' : ''">
          ＋ 補拍下一段（收據太長拍不完）
          <input type="file" accept="image/*" multiple class="sr-only" data-testid="split-receipt-more" :disabled="receiptReading" @change="onReceiptMore" />
        </label>
      </div>

      <div v-else class="space-y-1">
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
      <SplitSettleImage :book="book" />
    </section>

    <!-- 每個人 -->
    <section v-if="book.expenses.length" class="space-y-2" data-testid="split-people">
      <h3 class="text-label font-medium text-[#1E3240]">每個人的明細</h3>
      <ul class="divide-y divide-[#F0F4F7] rounded-xl border border-[#E6EEF3] bg-white">
        <li v-for="row in memberRows" :key="row.member.id">
          <button
            type="button"
            class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-[#F4F7F9]"
            :aria-expanded="openMemberId === row.member.id"
            @click="openMemberId = openMemberId === row.member.id ? '' : row.member.id"
          >
            <span class="text-body min-w-0 truncate font-medium text-[#1E3240]">{{ row.member.name }}<span v-if="me?.id === row.member.id" class="text-desc font-normal text-[#566C7C]">（我）</span></span>
            <span class="text-desc font-mono-num shrink-0 text-[#566C7C]">付 {{ twd(row.detail.paidTwd) }}・分 {{ twd(row.detail.shareTwd) }} {{ openMemberId === row.member.id ? "▴" : "▾" }}</span>
          </button>
          <div v-if="openMemberId === row.member.id" class="space-y-2 bg-[#F8FAFB] px-3 py-2" data-testid="split-person-detail">
            <p v-if="!row.detail.lines.length" class="text-desc text-[#566C7C]">還沒有 {{ row.member.name }} 要分的帳。</p>
            <div v-for="day in personDays(row.detail.lines)" :key="day.date" class="space-y-1">
              <p class="text-desc font-medium text-[#566C7C]">{{ day.label }}</p>
              <div v-for="line in day.lines" :key="line.expense.id">
                <p class="text-body flex items-baseline justify-between gap-3 text-[#1E3240]">
                  <span class="min-w-0 truncate">{{ line.expense.title || "一筆花費" }}</span>
                  <span class="font-mono-num shrink-0">{{ localFmt(line.shareLocal, line.expense) }}</span>
                </p>
                <ul v-if="line.items.length" class="text-desc mt-0.5 space-y-0.5 border-l-2 border-[#E3ECE6] pl-2.5 text-[#566C7C]">
                  <li v-for="(it, i) in line.items" :key="i" class="flex justify-between gap-3">
                    <span class="min-w-0 truncate">{{ it.name }}<template v-if="it.sharedWith > 1">・{{ it.sharedWith }} 人分</template></span>
                    <span class="font-mono-num shrink-0">{{ Math.round(it.mineLocal).toLocaleString() }}</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </li>
      </ul>
    </section>

    <!-- 帳目（按日期分組） -->
    <section v-if="book.expenses.length" class="space-y-2">
      <h3 class="text-label font-medium text-[#1E3240]">帳目（{{ book.expenses.length }} 筆，點一下可以改）</h3>
      <div v-for="g in dayGroups" :key="g.date" class="space-y-1" data-testid="split-day-group">
        <p class="text-desc flex justify-between gap-3 px-1 text-[#566C7C]">
          <span class="font-medium text-[#1E3240]">{{ g.label }}</span>
          <span class="font-mono-num">{{ g.expenses.length }} 筆・{{ twd(g.totalTwd) }}</span>
        </p>
        <ul class="divide-y divide-[#F0F4F7] rounded-xl border border-[#E6EEF3] bg-white">
          <li v-for="e in g.expenses" :key="e.id">
            <button type="button" class="flex w-full items-start justify-between gap-3 px-3 py-2 text-left hover:bg-[#F4F7F9]" :class="editingId === e.id ? 'bg-[#F4F7F9]' : ''" @click="startEdit(e)">
              <span class="min-w-0">
                <span class="text-body block truncate text-[#1E3240]">{{ e.title || "一筆花費" }}</span>
                <span class="text-desc block text-[#566C7C]">{{ nameOf(e.paidBy) }} 付・{{ e.items ? `逐項 ${e.items.length} 項` : e.among.length === book.members.length ? "全部人分" : `${e.among.length} 人分` }}</span>
              </span>
              <span class="shrink-0 text-right">
                <span class="text-body font-mono-num block text-[#1E3240]">{{ fmtAmount(e) }}</span>
                <span v-if="e.currency === 'local'" class="text-desc font-mono-num block text-[#566C7C]">≈ {{ twd(expenseTwd(book, e)) }}</span>
              </span>
            </button>
          </li>
        </ul>
      </div>
    </section>
  </template>
</div>
</template>
