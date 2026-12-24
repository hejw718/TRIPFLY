import { computed, ref, type Ref } from "vue";
import type { Place, TripWish } from "~/types/travel";
import { tripReadHeaders } from "~/utils/privateNotes";
import { isValidVoterId, newVoterId, sanitizeWishBy, sortWishes, WISH_BY_MAX } from "~/utils/tripWishes";

type WishResponse = { wishes: TripWish[]; wishId?: string; merged?: boolean };
type Fetcher = (url: string, opts: { method?: "GET" | "POST"; body?: unknown; headers?: Record<string, string> }) => Promise<WishResponse>;

const VOTER_KEY = "tripfly_wish_voter";
const NICK_KEY = "tripfly_wish_nickname";

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** 這台裝置在許願池留過的暱稱（分帳從行程開帳本時拿來當「我」） */
export function savedWishNickname(): string {
  return storage()?.getItem(NICK_KEY)?.slice(0, WISH_BY_MAX) || "";
}

/** 這台裝置的匿名投票代碼（隨機，不是個資）：同一台按 +1 只算一票 */
export function deviceVoterId(): string {
  const s = storage();
  const saved = s?.getItem(VOTER_KEY);
  if (isValidVoterId(saved)) return saved;
  const id = newVoterId();
  try { s?.setItem(VOTER_KEY, id); } catch { /* 無痕模式存不了就每次新的 */ }
  return id;
}

// ── 許願池（UI 在 PlannerWishPoolSheet.vue）──
// 每個動作都送到伺服器、回來整份清單直接換掉：不在本機合併，
// 旅伴刪掉的不會因為這台的舊資料又跑回來。
export function useTripWishes(options: {
  tripId: Ref<string | null | undefined>;
  editKey: Ref<string | null | undefined>;
  /** 測試用 */
  fetcher?: Fetcher;
}) {
  const fetcher: Fetcher = options.fetcher || ((url, opts) => $fetch<WishResponse>(url, opts as never));
  const wishes = ref<TripWish[]>([]);
  const loading = ref(false);
  const busy = ref(false);
  const error = ref("");
  const loaded = ref(false);
  const voterId = ref("");
  const nickname = ref(savedWishNickname());

  const available = computed(() => Boolean(options.tripId.value && options.editKey.value));
  const sorted = computed(() => sortWishes(wishes.value));

  const url = () => `/api/trips/${encodeURIComponent(options.tripId.value || "")}/wishes`;
  const headers = () => tripReadHeaders(options.editKey.value) || {};
  const myVoter = () => (voterId.value ||= deviceVoterId());

  const messageOf = (e: unknown) =>
    (e as { data?: { statusMessage?: string }; statusMessage?: string })?.data?.statusMessage ||
    (e as { statusMessage?: string })?.statusMessage ||
    "連不上伺服器，稍後再試一次。";

  async function refresh(opts: { silent?: boolean } = {}) {
    if (!available.value) return;
    if (!opts.silent) loading.value = true;
    try {
      const res = await fetcher(url(), { method: "GET", headers: headers() });
      wishes.value = res.wishes || [];
      loaded.value = true;
      // 靜默重抓（錯誤後同步清單）不要把剛顯示的錯誤訊息洗掉
      if (!opts.silent) error.value = "";
    } catch (e) {
      if (!opts.silent) error.value = messageOf(e);
    } finally {
      loading.value = false;
    }
  }

  async function send(body: Record<string, unknown>): Promise<WishResponse | null> {
    if (!available.value) return null;
    busy.value = true;
    try {
      const res = await fetcher(url(), { method: "POST", body, headers: headers() });
      wishes.value = res.wishes || [];
      loaded.value = true;
      error.value = "";
      return res;
    } catch (e) {
      error.value = messageOf(e);
      // 別人剛刪掉之類的錯：重抓一次讓畫面跟伺服器一致
      void refresh({ silent: true });
      return null;
    } finally {
      busy.value = false;
    }
  }

  function rememberNickname() {
    const nick = nickname.value.trim().slice(0, WISH_BY_MAX);
    try { if (nick) storage()?.setItem(NICK_KEY, nick); } catch { /* 存不了沒關係 */ }
  }

  /** 丟一個許願；同地點已有人許過就改成 +1（回傳 merged） */
  async function addWish(place: Place): Promise<WishResponse | null> {
    rememberNickname();
    return send({ action: "add", place, by: sanitizeWishBy(nickname.value), voterId: myVoter() });
  }

  function hasVoted(wish: TripWish): boolean {
    return wish.voterIds.includes(myVoter());
  }

  async function toggleVote(wish: TripWish) {
    return send({ action: hasVoted(wish) ? "unvote" : "vote", wishId: wish.id, voterId: myVoter() });
  }

  async function removeWish(wish: TripWish) {
    return send({ action: "remove", wishId: wish.id });
  }

  return {
    wishes,
    sorted,
    loading,
    busy,
    error,
    loaded,
    nickname,
    available,
    refresh,
    addWish,
    toggleVote,
    hasVoted,
    removeWish,
  };
}
