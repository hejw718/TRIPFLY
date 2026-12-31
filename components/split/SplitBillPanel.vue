<script setup lang="ts">
import CloseIcon from "~/components/ui/CloseIcon.vue";
// 分帳本畫面（模組）：獨立頁 /split/[id] 與規劃器的「分帳」面板共用。
// 版面：總覽卡（總花費＋我要給／收多少）→ 帳目｜結算 兩個分頁 → 底部固定「拍收據／記一筆」。
// 記帳表單、成員都開在 Bottom Sheet，主畫面只放看的東西。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, toRef, watch } from "vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import SplitAvatar from "~/components/split/SplitAvatar.vue";
import SplitExpenseForm from "~/components/split/SplitExpenseForm.vue";
import SplitExpenseList from "~/components/split/SplitExpenseList.vue";
import SplitMembersSheet from "~/components/split/SplitMembersSheet.vue";
import SplitSettleView from "~/components/split/SplitSettleView.vue";
import { useMySplitBooks } from "~/composables/useMySplitBooks";
import { useSplitBook } from "~/composables/useSplitBook";
import { mySettlement } from "~/utils/mySplitBooks";
import { isSplitSettled, type SplitAction, type SplitExpense } from "~/utils/splitBill";
import { markSplitSeen, parseSplitSeen, SPLIT_SEEN_PREFIX, unseenExpenses, unseenNotice } from "~/utils/splitSeen";
import { groupExpensesByDate, splitDateRangeLabel } from "~/utils/splitViews";

const props = defineProps<{
  bookId: string;
  editKey: string;
}>();

const split = useSplitBook({ bookId: toRef(props, "bookId"), editKey: toRef(props, "editKey") });
const { book, busy, error, loading, transfers, totalTwd } = split;

const settled = computed(() => (book.value ? isSplitSettled(book.value) : false));
const twd = (n: number) => `NT$ ${Math.round(n).toLocaleString()}`;
const memberIndex = (id: string) => book.value?.members.findIndex((m) => m.id === id) ?? 0;
const dateRange = computed(() => {
  const days = book.value ? groupExpensesByDate(book.value).filter((g) => g.date) : [];
  return splitDateRangeLabel(days[days.length - 1]?.date || "", days[0]?.date || "");
});

// ── 我是誰：記帳預設我付的、總覽直接告訴我要給／收多少（沒登入記在這台裝置，登入後換裝置也記得）──
const mine = useMySplitBooks();
const meId = ref("");
const me = computed(() => book.value?.members.find((m) => m.id === meId.value) || null);
const mySettle = computed(() => (me.value ? mySettlement(transfers.value, me.value.id) : null));
function setMe(memberId: string) {
  meId.value = memberId;
  mine.setLocalMe(props.bookId, memberId);
  void mine.saveBook({ id: props.bookId, editKey: props.editKey, memberId });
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
}

// ── 記帳通知：上次之後旅伴新增的帳（這台裝置記得看過哪些），總覽卡下面提醒、列表上加綠點 ──
const newIds = ref<Set<string>>(new Set());
const notice = ref("");
const seenReady = ref(false);
let ownChange = false;
function saveSeen() {
  if (!book.value) return;
  try { localStorage.setItem(SPLIT_SEEN_PREFIX + props.bookId, JSON.stringify(markSplitSeen(book.value))); } catch { /* 無痕模式 */ }
}
function checkSeen() {
  if (!book.value || !seenReady.value) return;
  if (ownChange) {
    // 自己剛記的不提醒
    ownChange = false;
    saveSeen();
    return;
  }
  let seen = null;
  try { seen = parseSplitSeen(localStorage.getItem(SPLIT_SEEN_PREFIX + props.bookId)); } catch { /* 無痕模式 */ }
  const fresh = unseenExpenses(book.value, seen, meId.value);
  if (fresh.length) {
    newIds.value = new Set([...newIds.value, ...fresh.map((e) => e.id)]);
    const stillThere = book.value.expenses.filter((e) => newIds.value.has(e.id));
    notice.value = unseenNotice(book.value, stillThere);
  }
  saveSeen();
}
watch(book, checkSeen);
/** 自己的動作（記帳、改帳、還款…）：送出後的變化不算通知；新增的帳記上是誰記的 */
async function sendOwn(action: SplitAction): Promise<boolean> {
  ownChange = true;
  const body = action.action === "addExpense" && meId.value ? { ...action, addedBy: meId.value } : action;
  const ok = await split.send(body);
  if (!ok) ownChange = false;
  return ok;
}

// ── 分頁 ──
const tab = ref<"list" | "settle">("list");

// ── 記一筆（Bottom Sheet）──
const formOpen = ref(false);
const formRef = ref<InstanceType<typeof SplitExpenseForm> | null>(null);
async function openForm(run: (form: InstanceType<typeof SplitExpenseForm>) => void) {
  formOpen.value = true;
  await nextTick();
  if (formRef.value) run(formRef.value);
}
const newExpense = () => openForm((f) => f.reset());
const editExpense = (e: SplitExpense) => openForm((f) => f.edit(e));
function onQuickReceipt(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const files = Array.from(input.files || []).filter((f) => f.type.startsWith("image/"));
  input.value = "";
  if (files.length) void openForm((f) => { f.reset(); void f.readReceipts(files); });
}

const membersOpen = ref(false);

// 開著時每 30 秒看一下旅伴有沒有新記帳（分頁在背景、正在填表就不抓）
let timer: ReturnType<typeof setInterval> | null = null;
onMounted(async () => {
  await split.refresh();
  await syncMine();
  seenReady.value = true;
  checkSeen();
  timer = setInterval(() => {
    if (document.visibilityState === "visible" && !busy.value && !formOpen.value) void split.refresh({ silent: true });
  }, 30000);
});
onBeforeUnmount(() => { if (timer) clearInterval(timer); });
watch(() => [props.bookId, props.editKey], () => {
  newIds.value = new Set();
  notice.value = "";
  void split.refresh().then(syncMine);
});
</script>

<template>
<div class="space-y-4" data-testid="split-panel">
  <p v-if="loading && !book" class="text-body text-[#736862]">載入分帳本…</p>
  <p v-if="error" class="text-desc rounded-xl border border-[#C97355]/40 bg-[#FDF6F3] px-3 py-2 text-[#9A3E20]" role="alert">{{ error }}</p>

  <template v-if="book">
    <!-- 總覽卡 -->
    <section class="rounded-[20px] bg-[#233034] p-5 text-white" data-testid="split-summary">
      <div class="flex items-start justify-between gap-3">
        <h2 class="text-card min-w-0 truncate font-bold">{{ book.title }}</h2>
        <button
          type="button"
          class="text-desc inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-3 py-1 hover:bg-white/20"
          data-testid="split-open-members"
          @click="membersOpen = true"
        >{{ book.members.length }} 人 ›</button>
      </div>
      <p class="text-desc mt-3 flex items-center gap-2 text-white/75">總花費<span v-if="settled" class="rounded-full bg-[#BFE3CF] px-2 py-0.5 font-medium text-[#3D2C24]" data-testid="split-settled-badge">✓ 已結清</span></p>
      <p class="font-mono-num text-page font-bold leading-tight">{{ twd(totalTwd) }}</p>
      <p v-if="book.expenses.length" class="text-desc text-white/75">{{ dateRange }}<template v-if="dateRange">・</template>{{ book.expenses.length }} 筆</p>

      <div v-if="book.members.length" class="mt-4 border-t border-white/15 pt-3">
        <!-- 我要給／收多少 -->
        <div v-if="me && mySettle" data-testid="split-me">
          <div class="flex items-center justify-between gap-2">
            <p class="text-desc inline-flex items-center gap-1.5 text-white/75"><SplitAvatar :name="me.name" :index="memberIndex(me.id)" size="sm" />我是 {{ me.name }}</p>
            <button type="button" class="text-desc rounded-full px-1 text-white/75 hover:text-white hover:underline" @click="setMe('')">不是你？</button>
          </div>
          <p v-for="p in mySettle.pay" :key="`p-${p.name}`" class="text-body mt-1">你要給 <span class="font-bold">{{ p.name }}</span> <span class="font-mono-num font-bold text-[#FFD9C7]">{{ twd(p.amountTwd) }}</span></p>
          <p v-for="r in mySettle.receive" :key="`r-${r.name}`" class="text-body mt-1"><span class="font-bold">{{ r.name }}</span> 要給你 <span class="font-mono-num font-bold text-[#BFE3CF]">{{ twd(r.amountTwd) }}</span></p>
          <p v-if="!mySettle.pay.length && !mySettle.receive.length" class="text-body mt-1">{{ !book.expenses.length ? "記帳後這裡會告訴你要給誰多少。" : settled && book.repayments.length ? "都還清了，不用給也不用收。" : "你目前打平，不用給也不用收。" }}</p>
        </div>
        <!-- 認領身分 -->
        <div v-else data-testid="split-claim">
          <p class="text-desc text-white/75">你是哪一位？選了之後記帳預設你付，這裡會直接告訴你要給誰多少。</p>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <button
              v-for="m in book.members"
              :key="m.id"
              type="button"
              class="text-desc inline-flex items-center gap-1.5 rounded-full bg-white/10 py-1 pl-1 pr-3 hover:bg-white/20"
              @click="setMe(m.id)"
            ><SplitAvatar :name="m.name" :index="memberIndex(m.id)" size="sm" />我是 {{ m.name }}</button>
          </div>
        </div>
      </div>
    </section>

    <!-- 還沒有人 -->
    <div v-if="!book.members.length" class="rounded-[20px] border border-dashed border-[#C5D8CC] bg-white p-5 text-center">
      <p class="text-body text-[#3D2C24]">先加入一起分帳的人</p>
      <button type="button" class="btn btn-brand btn-pill btn-sm btn-h-sm mt-3 font-medium" @click="membersOpen = true">加人</button>
    </div>

    <template v-else>
      <!-- 記帳通知 -->
      <div v-if="notice" class="text-desc flex items-center gap-2 rounded-xl border border-[#4A6B5D]/30 bg-[#F1F6F3] px-3 py-2 text-[#2F4A3E]" role="status" data-testid="split-notice">
        <span class="h-2 w-2 shrink-0 rounded-full bg-[#4A6B5D]" aria-hidden="true"></span>
        <span class="min-w-0 flex-1">{{ notice }}</span>
        <button v-if="tab !== 'list'" type="button" class="shrink-0 font-medium underline-offset-2 hover:underline" @click="tab = 'list'">看帳目</button>
        <button type="button" class="btn-icon-sm btn-remove -my-1 -mr-1 shrink-0" aria-label="關掉提醒" @click="notice = ''"><CloseIcon /></button>
      </div>

      <!-- 分頁 -->
      <div class="grid grid-cols-2 gap-1 rounded-full border-[1.5px] border-[#DDD3C4] bg-[#F2EFE9] p-1" role="tablist" aria-label="分帳內容">
        <button
          v-for="t in ([['list', `帳目${book.expenses.length ? ` ${book.expenses.length}` : ''}`], ['settle', '結算']] as const)"
          :key="t[0]"
          type="button"
          role="tab"
          class="text-label h-9 rounded-full border-[1.5px] transition-colors"
          :class="tab === t[0] ? 'border-[#5E806C] bg-[#DCEFE0] font-bold text-[#3D2C24]' : 'border-transparent font-medium text-[#736862] hover:text-[#3D2C24]'"
          :aria-selected="tab === t[0]"
          :data-testid="`split-tab-${t[0]}`"
          @click="tab = t[0]"
        >{{ t[1] }}</button>
      </div>

      <template v-if="tab === 'list'">
        <SplitExpenseList v-if="book.expenses.length" :book="book" :new-ids="newIds" @edit="editExpense" />
        <div v-else class="rounded-[20px] border border-dashed border-[#DDD3C4] bg-white px-5 py-8 text-center">
          <p class="text-body text-[#3D2C24]">還沒有帳</p>
          <p class="text-desc mt-1 text-[#736862]">按下面「記一筆」，或直接拍收據，品項會自動翻成中文。</p>
        </div>
      </template>
      <SplitSettleView v-else :book="book" :me-id="meId" :busy="busy" :send="sendOwn" />

      <!-- 底部固定動作列 -->
      <div class="sticky bottom-3 z-10 flex gap-2 rounded-full border border-[#EDE6DA] bg-white/95 p-1.5 shadow-lg backdrop-blur" data-testid="split-actions">
        <label class="btn btn-pill btn-h-sm inline-flex cursor-pointer items-center gap-1.5 px-4 font-medium" data-testid="split-quick-receipt">
          <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
          拍收據
          <input type="file" accept="image/*" multiple class="sr-only" @change="onQuickReceipt" />
        </label>
        <button type="button" class="btn btn-brand btn-pill btn-h-sm flex-1 font-bold" data-testid="split-new" @click="newExpense">＋ 記一筆</button>
      </div>
    </template>

    <BottomSheet :open="formOpen" label="記一筆" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg" @close="formOpen = false">
      <div data-scroll-lock-allow>
        <SplitExpenseForm
          ref="formRef"
          :book="book"
          :book-id="bookId"
          :me-id="meId"
          :busy="busy"
          :send="sendOwn"
          :read-receipt="split.readReceipt"
          @done="formOpen = false"
        />
      </div>
    </BottomSheet>
    <SplitMembersSheet :open="membersOpen" :book="book" :busy="busy" :send="sendOwn" @close="membersOpen = false" />
  </template>
</div>
</template>
