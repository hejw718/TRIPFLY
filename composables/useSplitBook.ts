import { computed, ref, type Ref } from "vue";
import { settleUp, splitBalances, splitTotalTwd, type SplitAction, type SplitBook } from "~/utils/splitBill";
import type { ReceiptExtract } from "~/utils/receiptImport";
import { SPLIT_KEY_HEADER } from "~/utils/splitLinks";

type BookResponse = { book: SplitBook };
type Fetcher = (url: string, opts: { method?: "GET" | "POST"; body?: unknown; headers?: Record<string, string> }) => Promise<BookResponse>;

// ── 分帳本（UI 在 components/split/SplitBillPanel.vue；獨立頁與規劃器共用）──
// 每個動作都送到伺服器、回來整份帳本直接換掉：旅伴同時記帳不會互蓋。
export function useSplitBook(options: {
  bookId: Ref<string | null | undefined>;
  editKey: Ref<string | null | undefined>;
  /** 測試用 */
  fetcher?: Fetcher;
}) {
  const fetcher: Fetcher = options.fetcher || ((url, opts) => $fetch<BookResponse>(url, opts as never));
  const book = ref<SplitBook | null>(null);
  const loading = ref(false);
  const busy = ref(false);
  const error = ref("");

  const available = computed(() => Boolean(options.bookId.value && options.editKey.value));
  const url = () => `/api/split/${encodeURIComponent(options.bookId.value || "")}`;
  const headers = () => ({ [SPLIT_KEY_HEADER]: options.editKey.value || "" });
  const messageOf = (e: unknown) =>
    (e as { data?: { statusMessage?: string } })?.data?.statusMessage ||
    (e as { statusMessage?: string })?.statusMessage ||
    "連不上伺服器，稍後再試一次。";

  async function refresh(opts: { silent?: boolean } = {}) {
    if (!available.value) return;
    if (!opts.silent) loading.value = true;
    try {
      book.value = (await fetcher(url(), { method: "GET", headers: headers() })).book;
      if (!opts.silent) error.value = "";
    } catch (e) {
      if (!opts.silent) error.value = messageOf(e);
    } finally {
      loading.value = false;
    }
  }

  async function send(action: SplitAction): Promise<boolean> {
    if (!available.value) return false;
    busy.value = true;
    try {
      book.value = (await fetcher(url(), { method: "POST", body: action, headers: headers() })).book;
      error.value = "";
      return true;
    } catch (e) {
      error.value = messageOf(e);
      // 別人剛刪掉之類的錯：重抓一次讓畫面跟伺服器一致
      void refresh({ silent: true });
      return false;
    } finally {
      busy.value = false;
    }
  }

  /** 收據照片（已縮圖的 data URL；長收據可多張＝同一張收據）交給伺服器辨識；失敗回錯誤代碼 */
  /** 讀收據照片：回傳每張收據一份（幾張照片可能是同一張長收據，也可能是不同收據） */
  async function readReceipt(images: string[]): Promise<{ extracts: ReceiptExtract[]; source: string }> {
    try {
      return await $fetch<{ extracts: ReceiptExtract[]; source: string }>(`${url()}/receipt`, {
        method: "POST",
        body: { images },
        headers: headers(),
      });
    } catch (e) {
      return { extracts: [], source: (e as { statusCode?: number })?.statusCode === 429 ? "rate-limited" : "gemini-error" };
    }
  }

  const balances = computed(() => (book.value ? splitBalances(book.value) : []));
  const transfers = computed(() => (book.value ? settleUp(book.value) : []));
  const totalTwd = computed(() => (book.value ? splitTotalTwd(book.value) : 0));

  return { book, loading, busy, error, available, refresh, send, readReceipt, balances, transfers, totalTwd };
}
