<script setup lang="ts">
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
// 結算：怎麼還錢（最少轉帳筆數）→ 結算圖 → 每個人的明細 → 匯率。
import { computed, ref, watch } from "vue";
import SplitAvatar from "~/components/split/SplitAvatar.vue";
import SplitSettleImage from "~/components/split/SplitSettleImage.vue";
import { isSplitSettled, settleUp, type SplitAction, type SplitBook, type SplitExpense, type SplitTransfer } from "~/utils/splitBill";
import { fxFromInput, fxInputValue, fxPerTwd } from "~/utils/fxDisplay";
import { memberDetail, splitDateLabel } from "~/utils/splitViews";

const props = defineProps<{ book: SplitBook; meId: string; busy: boolean; send: (action: SplitAction) => Promise<boolean> }>();

const twd = (n: number) => `NT$ ${Math.round(n).toLocaleString()}`;
const memberIndex = (id: string) => props.book.members.findIndex((m) => m.id === id);
const transfers = computed(() => settleUp(props.book));
const isMulti = computed(() => props.book.localCode !== "TWD");

// ── 已還：轉帳完按一下記下來，結算就扣掉；按錯可以復原 ──
const settled = computed(() => isSplitSettled(props.book));
const nameOf = (id: string) => props.book.members.find((m) => m.id === id)?.name || "";
const repayments = computed(() => [...props.book.repayments].reverse());
const markPaid = (t: SplitTransfer) => props.send({ action: "repay", from: t.from, to: t.to, amountTwd: t.amountTwd });
const undoRepay = (id: string) => props.send({ action: "undoRepay", repayId: id });
const shortDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${d.getMonth() + 1}/${d.getDate()}`;
};

// ── 每個人的明細：點名字展開 ──
const openMemberId = ref("");
const memberRows = computed(() => props.book.members.map((m) => ({ member: m, detail: memberDetail(props.book, m.id) })));
/** 某人明細按日期分組（只列他有分到的；他先付的錢在標題列） */
function personDays(lines: ReturnType<typeof memberDetail>["lines"]) {
  const out: { date: string; label: string; lines: typeof lines }[] = [];
  for (const line of lines.filter((l) => l.shareLocal > 0)) {
    const last = out[out.length - 1];
    if (last && last.date === line.date) last.lines.push(line);
    else out.push({ date: line.date, label: splitDateLabel(line.date), lines: [line] });
  }
  return out;
}
const localFmt = (n: number, e: SplitExpense) =>
  e.currency === "local" ? `${Math.round(n).toLocaleString()} ${props.book.localLabel}` : twd(n);

// ── 匯率：誰都能改成自己實際換到的 ──
// 照台灣人習慣的方向輸入：韓幣寫「1 台幣 = 40 韓幣」，日幣寫「1 日幣 = 0.21 台幣」（見 utils/fxDisplay.ts）
const rateInput = ref("");
const ratePerTwd = computed(() => fxPerTwd(props.book.rateToTwd));
watch(() => props.book.rateToTwd, (r) => { rateInput.value = fxInputValue(r); }, { immediate: true });
async function saveRate() {
  const rate = fxFromInput(rateInput.value, ratePerTwd.value);
  if (rate === null) { rateInput.value = fxInputValue(props.book.rateToTwd); return; }
  if (rateInput.value === fxInputValue(props.book.rateToTwd)) return;
  const ok = await props.send({ action: "setInfo", rateToTwd: rate });
  // 被擋下來（例如已結清）時把輸入框還原，不要停在沒存成功的數字看起來像改好了
  if (!ok) rateInput.value = fxInputValue(props.book.rateToTwd);
}
</script>

<template>
<div class="space-y-5">
  <!-- 怎麼還錢 -->
  <section class="space-y-2" data-testid="split-settle">
    <h3 class="text-label px-1 font-bold text-[#3D2C24]">怎麼還錢</h3>
    <div class="rounded-[20px] border border-[#EDE6DA] bg-white p-3.5">
      <ul v-if="transfers.length" class="space-y-2.5">
        <li v-for="(t, i) in transfers" :key="i" class="flex items-center gap-2">
          <SplitAvatar :name="t.fromName" :index="memberIndex(t.from)" size="sm" />
          <span class="text-body font-medium text-[#3D2C24]">{{ t.fromName }}</span>
          <span class="text-desc text-[#736862]" aria-label="給">→</span>
          <SplitAvatar :name="t.toName" :index="memberIndex(t.to)" size="sm" />
          <span class="text-body min-w-0 flex-1 truncate font-medium text-[#3D2C24]">{{ t.toName }}</span>
          <span class="shrink-0 text-right">
            <span class="text-body font-mono-num block font-bold text-[#3D2C24]">{{ twd(t.amountTwd) }}</span>
            <button
              type="button"
              class="text-desc rounded-full font-medium text-[#4A6B5D] underline-offset-2 hover:underline disabled:opacity-50"
              :disabled="busy"
              data-testid="split-mark-paid"
              @click="markPaid(t)"
            >標記已還</button>
          </span>
        </li>
      </ul>
      <div v-else-if="settled && book.repayments.length" class="flex items-center gap-2" data-testid="split-settled">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#DCEFE0] text-[#4A6B5D]" aria-hidden="true">✓</span>
        <span class="text-body font-medium text-[#3D2C24]">已結清，大家都不欠了</span>
      </div>
      <p v-else class="text-body text-[#736862]">{{ book.expenses.length ? "大家都打平了，不用轉帳。" : "記帳後這裡會算出誰該給誰多少。" }}</p>
      <!-- 已還紀錄 -->
      <div v-if="repayments.length" class="mt-3 space-y-1.5 border-t border-[#F4F0E8] pt-3" data-testid="split-repayments">
        <p class="text-desc font-medium text-[#736862]">已還</p>
        <p v-for="r in repayments" :key="r.id" class="text-desc flex items-center gap-2 text-[#736862]">
          <span class="min-w-0 flex-1 truncate">✓ {{ nameOf(r.from) }} → {{ nameOf(r.to) }}<span class="font-mono-num">・{{ twd(r.amountTwd) }}</span>・{{ shortDate(r.createdAt) }}</span>
          <button type="button" class="shrink-0 rounded-full px-1 underline-offset-2 hover:text-[#3D2C24] hover:underline disabled:opacity-50" :disabled="busy" :aria-label="`復原 ${nameOf(r.from)} 還給 ${nameOf(r.to)} 的紀錄`" @click="undoRepay(r.id)">復原</button>
        </p>
      </div>
      <div v-if="book.expenses.length" class="mt-3 border-t border-[#F4F0E8] pt-3">
        <SplitSettleImage :book="book" />
      </div>
    </div>
  </section>

  <!-- 每個人 -->
  <section class="space-y-2" data-testid="split-people">
    <h3 class="text-label px-1 font-bold text-[#3D2C24]">每個人花了多少</h3>
    <ul class="overflow-hidden rounded-[20px] border border-[#EDE6DA] bg-white">
      <li v-for="(row, i) in memberRows" :key="row.member.id" :class="i ? 'border-t border-[#F4F0E8]' : ''">
        <button
          type="button"
          class="flex w-full items-center gap-3 px-3.5 py-3 text-left hover:bg-[#FBF9F5]"
          :aria-expanded="openMemberId === row.member.id"
          @click="openMemberId = openMemberId === row.member.id ? '' : row.member.id"
        >
          <SplitAvatar :name="row.member.name" :index="memberIndex(row.member.id)" />
          <span class="min-w-0 flex-1">
            <span class="text-body block truncate font-medium text-[#3D2C24]">{{ row.member.name }}<span v-if="meId === row.member.id" class="font-normal text-[#736862]">（我）</span></span>
            <span class="text-desc font-mono-num block text-[#736862]">先付 {{ twd(row.detail.paidTwd) }}</span>
          </span>
          <span class="shrink-0 text-right">
            <span class="text-body font-mono-num block font-semibold text-[#3D2C24]">{{ twd(row.detail.shareTwd) }}</span>
            <span class="text-desc block text-[#736862]">該分 <ChevronIcon :open="openMemberId === row.member.id" /></span>
          </span>
        </button>
        <div v-if="openMemberId === row.member.id" class="space-y-2.5 bg-[#FBF9F5] px-3.5 py-3" data-testid="split-person-detail">
          <p v-if="!personDays(row.detail.lines).length" class="text-desc text-[#736862]">還沒有 {{ row.member.name }} 要分的帳。</p>
          <div v-for="day in personDays(row.detail.lines)" :key="day.date" class="space-y-1">
            <p class="text-desc font-medium text-[#736862]">{{ day.label }}</p>
            <div v-for="line in day.lines" :key="line.expense.id">
              <p class="text-body flex items-baseline justify-between gap-3 text-[#3D2C24]">
                <span class="min-w-0 truncate">{{ line.expense.title || "一筆花費" }}</span>
                <span class="font-mono-num shrink-0">{{ localFmt(line.shareLocal, line.expense) }}</span>
              </p>
              <ul v-if="line.items.length" class="text-desc mt-0.5 space-y-0.5 pl-2.5 text-[#736862]">
                <li v-for="(it, j) in line.items" :key="j" class="flex justify-between gap-3">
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

  <!-- 匯率 -->
  <section v-if="isMulti" class="space-y-1 px-1">
    <label class="text-desc flex flex-wrap items-center gap-1.5 text-[#736862]">
      匯率 {{ ratePerTwd ? "1 台幣" : `1 ${book.localLabel}` }} =
      <input v-model="rateInput" type="text" inputmode="decimal" class="text-body input input-sm w-24 font-mono-num" aria-label="匯率" data-testid="split-rate" @change="saveRate" />
      {{ ratePerTwd ? book.localLabel : "台幣" }}
    </label>
    <p class="text-desc text-[#736862]">可以改成你們實際換到的匯率，改了所有人的換算都會跟著變。</p>
  </section>
</div>
</template>
