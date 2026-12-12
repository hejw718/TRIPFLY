<script setup lang="ts">
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import ArrowRightIcon from "~/components/ui/ArrowRightIcon.vue";
import PlaceAutocomplete from "~/components/place/PlaceAutocomplete.vue";
import BoardingPassCards from "~/components/planner/BoardingPassCards.vue";
import HandDrawnJourneyMap from "~/components/map/HandDrawnJourneyMap.vue";
import TripProgressCard from "~/components/planner/TripProgressCard.vue";
import TripExportModal from "~/components/planner/TripExportModal.vue";
import PlannerIgImportPanel, {
  type IgImportCandidate,
} from "~/components/planner/PlannerIgImportPanel.vue";
import PlannerSanityAlerts from "~/components/planner/PlannerSanityAlerts.vue";
import PlannerRouteComparisonCard from "~/components/planner/PlannerRouteComparisonCard.vue";
import PlannerShareCollabModal from "~/components/planner/PlannerShareCollabModal.vue";
import LoadingSpinner from "~/components/ui/LoadingSpinner.vue";
import ConfirmDialog from "~/components/ui/ConfirmDialog.vue";
import ShoppingCouponHint from "~/components/ui/ShoppingCouponHint.vue";
import SegmentModePicker from "~/components/planner/SegmentModePicker.vue";
import SegmentModeIcon from "~/components/planner/SegmentModeIcon.vue";
import TimelineConnector from "~/components/planner/TimelineConnector.vue";
import FlightTimelineEvent from "~/components/planner/FlightTimelineEvent.vue";
import { flightEventsForDay } from "~/utils/flightTimeline";
import { cleanOpenHours, formatOpenHoursLabel } from "~/utils/openHours";
import { displayCategoryLabel } from "~/utils/categoryLabel";
import {
  findReusableBlankDraftId,
  isPristineBlankTrip,
  listMyTrips,
} from "~/utils/myTrips";
import {
  buildBaseStopsFromTimeline,
  computeDelayedSchedule,
  getDestinationNow,
  loadDelayStateFromStorage,
  minutesToHhmm,
  resolveJourneyDateContext,
  saveDelayStateToStorage,
  stopStayLabel,
} from "~/utils/scheduleDelay";
import { getPlaceById, getPlacesByCity } from "~/data/places";
import {
  getDestinationTimezoneInfo,
  getRecommendedPassesFor,
  resolveDestinationAirport,
  resolveDestinationCountry,
  resolveDestinationProfile,
} from "~/utils/destination";
import { buildAffiliateUrl, buildTicketSearchUrl } from "~/config/affiliates";
import { TRAVEL_STYLES } from "~/utils/autoGenerateTrip";
import {
  airportWaitSummary,
  buildNaverMapDirectionsUrl,
  computeDayTimeline,
  decodePlannerSharePayload,
  describeSegmentPlain,
  encodePlannerSharePayload,
  estimateTravelMinutes,
  formatDurationZh,
  evaluateDayEfficiency,
  evaluateDayFlightWindow,
  formatTripDayDate,
  inferStopMealLabel,
  isAirportPlace,
  isStairsHeavyPlace,
  isTransitPlaceholderPlace,
  segmentTimeAccounting,
  sanitizeSegmentMinutes,
  suggestOptimizedDayOrder,
  tripDayDateString,
} from "~/utils/routeMath";
import type {
  HotelStayItem,
  ItineraryPassItem,
  Place,
  PlaceTicketInfo,
  PlannerState,
  SegmentOverride,
  StopMealTag,
} from "~/types/travel";

definePageMeta({
  key: (r) => String(r.params.id || "new"),
});

const route = useRoute();
const router = useRouter();
const { trackEvent } = useAnalytics();
const {
  user: authUser,
  loaded: authLoaded,
  accountTrips,
  nickname: accountNickname,
  published: myPublished,
  fetchMe: fetchAuthMe,
  fetchPublished,
  unpublish: unpublishItinerary,
  loginWithGoogle,
  syncTripToAccount,
  removeTripFromAccount,
} = useAuth();

const plannerId = computed(() => String(route.params.id || "new"));
const isCloudReadonly = ref(false);
const isReadonly = computed(
  () => route.query.readonly === "1" || isCloudReadonly.value,
);

useSeoMeta({
  title: "我的行程",
  robots: "noindex, nofollow",
  description:
    "免註冊即可拖曳調整每日景點順序、即時估算點對點移動時間與順路度，並一鍵產生連結分享給旅伴。",
});

function createDefaultState(id: string): PlannerState {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  const defaultDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return {
    id,
    title: id === "new" || id.startsWith("trip-") ? "我的新行程" : `自訂行程 #${id}`,
    cityId: "busan",
    startDate: defaultDate,
    transportMode: "transit",
    hotels: [],
    days: [
      {
        dayNumber: 1,
        title: "第 1 天",
        placeIds: [],
      },
    ],
  };
}

const state = ref<PlannerState>(createDefaultState(plannerId.value));
const activeDayIndex = ref(0);
const searchQuery = ref("");
const shareMessage = ref("");
const draggingIndex = ref<number | null>(null);
const highlightedStopIndex = ref<number | null>(null);

// 4 步驟引導頁籤狀態（1: 基本與班機, 2: 住宿與租車, 3: 排景點與餐廳, 4: 總覽與帶走）
const plannerStep = ref<1 | 2 | 3 | 4>(1);
const travelStyleLabels = computed(() =>
  TRAVEL_STYLES.filter((st) => state.value.travelStyles?.includes(st.id)).map((st) => st.label),
);
function toggleTravelStyle(id: string) {
  if (isReadonly.value) return;
  const current = state.value.travelStyles || [];
  state.value.travelStyles = current.includes(id)
    ? current.filter((x) => x !== id)
    : [...current, id];
}
// STEP2 同行成員（家庭角色）：建立時帶入，這裡可改；影響步調與長輩階梯警告
const MEMBER_ROWS = [
  { key: "adults", label: "大人" },
  { key: "seniors", label: "阿公阿嬤" },
  { key: "teens", label: "青少年" },
  { key: "kids", label: "小朋友" },
  { key: "toddlers", label: "小小孩" },
] as const;
function ensureMembers() {
  if (!state.value.members) {
    state.value.members = { adults: 2, seniors: 0, teens: 0, kids: 0, toddlers: 0 };
  }
  return state.value.members;
}
function adjustMember(key: (typeof MEMBER_ROWS)[number]["key"], delta: number) {
  if (isReadonly.value) return;
  const m = ensureMembers();
  const total = m.adults + m.seniors + m.teens + m.kids + m.toddlers;
  if (delta < 0 && (m[key] <= 0 || total <= 1)) return;
  m[key] = Math.max(0, Math.min(12, m[key] + delta));
}
const showMoreActions = ref(false);
const expandedStopIdx = ref<number | null>(null);
// 整天概覽：主畫面每站只留時間／站名／停留，點站或交通段開底部抽屜編輯（同新增行程 sheet 風格）
const sheetStopIdx = ref<number | null>(null);
const sheetSegmentIdx = ref<number | null>(null);
function openStopSheet(idx: number) { if (!isReadonly.value) { sheetSegmentIdx.value = null; sheetStopIdx.value = idx; } }
function openSegmentSheet(idx: number) { if (!isReadonly.value) { sheetStopIdx.value = null; sheetSegmentIdx.value = idx; } }
function closeEditSheet() { sheetStopIdx.value = null; sheetSegmentIdx.value = null; }
// 加景點搜尋抽屜：站間「＋加一站」與天末大按鈕共用，記住要插入的位置
const addSheetInsertIdx = ref<number | null>(null);
function openAddSheet(insertIdx: number) { if (!isReadonly.value) { inlineInsertKind.value = "spot"; addSheetInsertIdx.value = insertIdx; } }
function closeAddSheet() { addSheetInsertIdx.value = null; }
// 加完景點後平滑捲到新站：上方「順路建議」卡可能因新站展開把內容擠走，
// 若只還原舊 scrollY 畫面會跳去建議卡；改以新站為錨點並短暫高亮。
function scrollToNewStop(insertIdx: number) {
  if (!import.meta.client) return;
  const idx = Math.max(0, Math.min(insertIdx, currentDayPlaces.value.length - 1));
  highlightedStopIndex.value = idx;
  nextTick(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = document.getElementById(`planner-stop-${idx}`);
        if (!el) return;
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      });
    });
  });
  setTimeout(() => {
    if (highlightedStopIndex.value === idx) highlightedStopIndex.value = null;
  }, 1800);
}
function handleAddSheetSelect(place: Place, isCustom: boolean) {
  const i = addSheetInsertIdx.value ?? currentDayPlaces.value.length;
  closeAddSheet();
  insertPlaceAt(i, place, isCustom);
  scrollToNewStop(i);
}
function handleAddSheetMeal() {
  const i = addSheetInsertIdx.value ?? currentDayPlaces.value.length;
  const kind = inlineInsertKind.value;
  if (kind === "spot" || kind === "hotel") return;
  closeAddSheet();
  insertMealAt(i, kind);
  scrollToNewStop(i);
}
watch(activeDayIndex, closeEditSheet);
// 抽屜開啟鎖背景捲動（iOS touchmove 一併擋），關閉還原位置
watch(() => sheetStopIdx.value !== null || sheetSegmentIdx.value !== null || addSheetInsertIdx.value !== null, (open) => {
  if (open) lockBodyScroll(); else unlockBodyScroll();
});
onBeforeUnmount(() => { if (sheetStopIdx.value !== null || sheetSegmentIdx.value !== null || addSheetInsertIdx.value !== null) unlockBodyScroll(); });

const PLANNER_STEPS = [
  { step: 1 as const, short: "目的地日期", title: "目的地與日期" },
  { step: 2 as const, short: "喜好班機住宿", title: "喜好・班機・住宿" },
  { step: 3 as const, short: "時間軸", title: "時間軸排程" },
  { step: 4 as const, short: "手冊帶走", title: "手冊與帶走" },
];

const totalStopsCount = computed(() =>
  state.value.days.reduce((sum, d) => sum + d.placeIds.length, 0),
);

// 手機版 Step 3 專屬分頁切換（時間軸｜地圖｜加地點），避免手機排程時上下狂滑才能看地圖或加站
const mobileStep3Tab = ref<"timeline" | "map" | "places">("timeline");
const mobileStep3TabsRef = ref<HTMLElement | null>(null);
// 切分頁後捲回分頁列：不然人在時間軸深處點「地圖預覽」，地圖換到內容最上方、
// 人還停在舊捲動位置，只看到頁面最下面的套票與步驟按鈕，像地圖被擺在最下面。
function setMobileStep3Tab(tab: "timeline" | "map" | "places") {
  mobileStep3Tab.value = tab;
  if (!import.meta.client) return;
  nextTick(() => {
    const el = mobileStep3TabsRef.value;
    if (!el) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  });
}

const plannerStepsRef = ref<HTMLElement | null>(null);
function goToPlannerStep(step: 1 | 2 | 3 | 4) {
  plannerStep.value = step;
  if (step === 4 && !isReadonly.value && !cloudTripId.value) {
    void ensureCloudTrip(false);
  }
  if (!import.meta.client) return;
  // 等新步驟內容渲染完再捲：同步 scrollTo 會被內容高度變化／捲動錨定打斷，
  // 手機上看起來像按了下一步卻停在原地。捲到步驟頁籤列（scroll-mt 預留 sticky header）。
  nextTick(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = plannerStepsRef.value;
        if (!el) return;
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        el.scrollIntoView({
          behavior: reduceMotion ? "auto" : "smooth",
          block: "start",
        });
      });
    });
  });
}

// 破壞性刪除一律先跳確認對話框（白話寫明刪的是什麼），確認後才真的刪
interface PendingConfirm {
  title: string;
  message: string;
  confirmLabel: string;
  action: () => void | Promise<void>;
  // 只有刪整份行程／刪天這種畫面大改才捲回頂部；移除站點等留在原位置
  scrollTopAfter?: boolean;
}
const pendingConfirm = ref<PendingConfirm | null>(null);

function askConfirm(
  title: string,
  message: string,
  confirmLabel: string,
  action: () => void | Promise<void>,
  options?: { scrollTopAfter?: boolean },
) {
  pendingConfirm.value = { title, message, confirmLabel, action, ...options };
}

async function handlePendingConfirm() {
  const pending = pendingConfirm.value;
  if (!pending) return;
  // 關窗前先記住原本捲動位置（抽屜／確認窗鎖定中 scrollY 是 0，要拿鎖存的值）
  const restoreY = getLockedScrollY() ?? window.scrollY;
  pendingConfirm.value = null;
  await pending.action();
  await nextTick();
  if (pending.scrollTopAfter) {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    return;
  }
  // 等內容高度變化（站點移除／建議卡收合）落定後，精準還原原本位置，不噴回頁頂
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      window.scrollTo(0, restoreY);
    });
  });
}

function removeLastDay() {
  if (isReadonly.value || state.value.days.length <= 1) return;
  const lastDay = state.value.days[state.value.days.length - 1];
  const doRemove = () => {
    pushUndoSnapshot();
    state.value.days.pop();
    if (activeDayIndex.value >= state.value.days.length) {
      activeDayIndex.value = state.value.days.length - 1;
    }
  };
  // 最後一天還有站點時，減天數等於刪掉那天的行程，要先確認；空天直接減
  if (lastDay && lastDay.placeIds.length > 0) {
    askConfirm(
      `刪除第 ${state.value.days.length} 天？`,
      `第 ${state.value.days.length} 天還有 ${lastDay.placeIds.length} 個站點，刪除後這些站點會一起不見。`,
      "刪除",
      doRemove,
      { scrollTopAfter: true },
    );
    return;
  }
  doRemove();
}

function toggleStopExpand(idx: number) {
  expandedStopIdx.value = expandedStopIdx.value === idx ? null : idx;
}

watch(activeDayIndex, () => {
  expandedStopIdx.value = null;
});

// DAY 頁籤橫向捲動：選中的那天自動捲到完整可見（置中），不要被右邊切掉。
// 只捲頁籤容器本身，不用 scrollIntoView，避免連帶把整頁垂直捲動一起拉走。
const bottomDayTabsRef = ref<HTMLElement | null>(null);
const step3TopRef = ref<HTMLElement | null>(null);
function scrollActiveDayTabIntoView() {
  if (plannerStep.value !== 3) return;
  nextTick(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const container of [bottomDayTabsRef.value]) {
      const tab = container?.querySelector<HTMLElement>(
        `[data-day-tab-idx="${activeDayIndex.value}"]`,
      );
      if (!container || !tab) continue;
      container.scrollTo({
        left: tab.offsetLeft - (container.clientWidth - tab.clientWidth) / 2,
        behavior: reduceMotion ? "auto" : "smooth",
      });
    }
  });
}
watch([activeDayIndex, plannerStep], scrollActiveDayTabIntoView);

// 切換天數（上方頁籤與底部固定列共用）：換天後捲回時間軸頂部，從第一站開始看
function scrollStep3Top() {
  if (!import.meta.client) return;
  nextTick(() => {
    requestAnimationFrame(() => {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      step3TopRef.value?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "start",
      });
    });
  });
}
function switchDay(idx: number) {
  activeDayIndex.value = idx;
  scrollStep3Top();
}

// STEP03 底部固定列高度：讓回到頂部按鈕與 Toast 往上讓位，不被列蓋住
watch(
  plannerStep,
  (step) => {
    if (!import.meta.client) return;
    document.documentElement.style.setProperty(
      "--planner-bottom-bar-h",
      step === 3 ? "72px" : "0px",
    );
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  if (import.meta.client) {
    document.documentElement.style.removeProperty("--planner-bottom-bar-h");
  }
});

// 公開投稿至首頁行程誌與漂亮行程表輸出預覽狀態
const showPublishPanel = ref(false);
async function togglePublishPanel() {
  showPublishPanel.value = !showPublishPanel.value;
  await nextTick();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const target = showPublishPanel.value
    ? document.getElementById("publish-panel")
    : document.getElementById("publish-toggle");
  target?.scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" });
}
const showExportModal = ref(false);
const publishAuthor = ref("");
const publishStyle = ref("");
const publishSummary = ref("");
const publishConsent = ref(false);
const publishing = ref(false);
const publishError = ref("");
const publishedSlug = ref("");

function defaultPublishStyle(): string {
  const days = state.value.days.filter((d) => d.placeIds.length > 0).length;
  return days <= 1 ? "一日快閃" : days === 2 ? "週末小旅行" : "順路實測";
}

watch(showPublishPanel, async (open) => {
  if (!open) return;
  if (!publishStyle.value.trim()) {
    publishStyle.value = defaultPublishStyle();
  }
  // 有登入：暱稱自動帶入（上次發布存的），並查這份行程是否已公開過
  await fetchAuthMe();
  if (authUser.value) {
    if (!publishAuthor.value.trim() && accountNickname.value) {
      publishAuthor.value = accountNickname.value;
    }
    await fetchPublished();
  }
});

// 這份行程已公開、且發布者是自己時，可在這裡下架
const ownPublishedSlug = computed(() => {
  const pid = cloudTripId.value || plannerId.value;
  return (
    myPublished.value.find((item) => item.sourcePlannerId === pid)?.slug ||
    publishedSlug.value ||
    ""
  );
});
const unpublishing = ref(false);

function handleUnpublish() {
  const slug = ownPublishedSlug.value;
  if (!slug || unpublishing.value) return;
  askConfirm(
    "下架這篇公開行程？",
    `「${state.value.title || "未命名行程"}」下架後其他人就看不到了，你的行程本身不會被刪。`,
    "下架",
    () => doUnpublish(slug),
  );
}

async function doUnpublish(slug: string) {
  unpublishing.value = true;
  const ok = await unpublishItinerary(slug);
  unpublishing.value = false;
  if (ok) {
    publishedSlug.value = "";
    showActionToast("已下架公開行程");
  } else {
    publishError.value = "下架失敗，請確認你是用發布時的帳號登入，再試一次。";
  }
}

function loginForPublish() {
  // 登入後回到這份行程並自動打開公開分享表單
  const pid = cloudTripId.value || plannerId.value;
  loginWithGoogle(`/planner/${pid}?publish=1`);
}

async function handlePublishPublic() {
  if (isReadonly.value || !publishConsent.value) return;
  if (!publishAuthor.value.trim()) {
    publishError.value = "請填寫作者署名（暱稱），公開頁會顯示這個名字。";
    return;
  }
  publishError.value = "";
  publishing.value = true;
  try {
    const res = await $fetch<{ ok: boolean; itinerary: { slug: string } }>(
      "/api/itineraries",
      {
        method: "POST",
        body: {
          title: state.value.title,
          authorName: publishAuthor.value.trim(),
          summaryNote: publishSummary.value.trim(),
          travelStyle: publishStyle.value.trim() || defaultPublishStyle(),
          cityId: state.value.cityId,
          customDestination: state.value.customDestination,
          startDate: state.value.startDate,
          transportMode: state.value.transportMode,
          // 重新投稿同一份行程時原地更新同一公開頁，不產生重複篇
          plannerId: cloudTripId.value || plannerId.value,
          // 完整快照：自訂站、實際航班、飯店、已持有票券都要一起送，
          // 公開頁才會跟這裡排的一模一樣（票券憑證連結不公開）
          flight: state.value.flight,
          members: state.value.members,
          hotel: state.value.hotel,
          hotels: (state.value.hotels || []).map((h) => ({
            id: h.id,
            place: h.place,
            checkInDay: h.checkInDay,
            checkOutDay: h.checkOutDay,
          })),
          ownedPassIds: state.value.ownedPassIds,
          customPlaces: state.value.customPlaces,
          // 票券憑證連結／訂單備註不公開
          days: state.value.days.map(({ tickets: _tickets, ...day }) => day),
        },
      },
    );
    publishedSlug.value = res.itinerary.slug;
    if (authUser.value) {
      accountNickname.value = publishAuthor.value.trim();
      void fetchPublished();
    }
    showPublishPanel.value = false;
    trackEvent("publish_community_itinerary", {
      city: state.value.cityId,
      slug: res.itinerary.slug,
    });
  } catch (err: unknown) {
    const msg =
      (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
      "公開分享失敗，請確認至少安排 1 個景點與標題。";
    publishError.value = msg;
  } finally {
    publishing.value = false;
  }
}

function handleSelectMapPlace(_place: Place, index: number) {
  highlightedStopIndex.value = index;
  if (import.meta.client) {
    const el = document.getElementById(`planner-stop-${index}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }
  setTimeout(() => {
    if (highlightedStopIndex.value === index) {
      highlightedStopIndex.value = null;
    }
  }, 1800);
}

// 自動儲存時間、操作復原堆疊（Ctrl+Z / Cmd+Z）與拖曳即時回饋 Toast
const lastSavedAt = ref("");
const undoStack = ref<PlannerState[]>([]);
const actionToast = ref<{ message: string; canUndo: boolean } | null>(null);
let actionToastTimer: ReturnType<typeof setTimeout> | null = null;

function formatNowHhmm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

function showActionToast(message: string, canUndo = false) {
  actionToast.value = { message, canUndo };
  if (actionToastTimer) clearTimeout(actionToastTimer);
  actionToastTimer = setTimeout(() => {
    actionToast.value = null;
  }, 4200);
}

function pushUndoSnapshot() {
  if (isReadonly.value) return;
  try {
    const cloned = JSON.parse(JSON.stringify(state.value)) as PlannerState;
    undoStack.value = [...undoStack.value.slice(-24), cloned];
  } catch {
    // 忽略序列化錯誤
  }
}

function handleUndo() {
  if (isReadonly.value || undoStack.value.length === 0) return;
  const previous = undoStack.value[undoStack.value.length - 1];
  undoStack.value = undoStack.value.slice(0, -1);
  state.value = previous;
  if (activeDayIndex.value >= state.value.days.length) {
    activeDayIndex.value = Math.max(0, state.value.days.length - 1);
  }
  showActionToast("已復原上一步操作", undoStack.value.length > 0);
}

function handleGlobalUndoKeydown(e: KeyboardEvent) {
  if (isReadonly.value) return;
  const isUndoKey = (e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "z";
  if (!isUndoKey) return;
  const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return;
  if (undoStack.value.length > 0) {
    e.preventDefault();
    handleUndo();
  }
}

// 多行程管理：自動列出這台裝置存過的所有行程、快速切換、刪除與新增全新空白行程
interface SavedTripSummary {
  id: string;
  editKey?: string;
  title: string;
  cityId: string;
  daysCount: number;
  stopsCount: number;
  startDate?: string;
  isCloud: boolean;
  fromAccount?: boolean;
}
const showTripsSwitcher = ref(false);
const savedTripsList = ref<SavedTripSummary[]>([]);

function refreshSavedTripsList() {
  if (!import.meta.client) return;
  const byId = new Map<string, SavedTripSummary>();
  // 與 /my-trips 列表共用同一份掃描（最近編輯排最前），並合併已登入 Google 帳號的跨裝置行程
  for (const trip of listMyTrips()) {
    let savedKey: string | undefined;
    try {
      savedKey = localStorage.getItem(`tripfly_edit_key_${trip.id}`) || undefined;
    } catch {
      // 忽略無痕模式錯誤
    }
    byId.set(trip.id, {
      id: trip.id,
      editKey: savedKey,
      title: trip.title,
      cityId: trip.cityId,
      daysCount: trip.daysCount,
      stopsCount: trip.stopsCount,
      startDate: trip.startDate,
      isCloud: trip.isCloud,
    });
  }

  for (const acc of accountTrips.value) {
    const existing = byId.get(acc.id);
    byId.set(acc.id, {
      id: acc.id,
      editKey: acc.editKey || existing?.editKey,
      title: acc.title || existing?.title || "未命名行程",
      cityId: acc.cityId || existing?.cityId || "busan",
      daysCount: acc.daysCount || existing?.daysCount || 1,
      stopsCount: acc.stopsCount ?? existing?.stopsCount ?? 0,
      startDate: acc.startDate || existing?.startDate,
      isCloud: true,
      fromAccount: true,
    });
  }

  const activeId = cloudTripId.value || plannerId.value;
  const list = Array.from(byId.values());
  list.sort((a, b) => {
    if (a.id === activeId) return -1;
    if (b.id === activeId) return 1;
    if (Boolean(a.fromAccount) !== Boolean(b.fromAccount)) {
      return a.fromAccount ? -1 : 1;
    }
    return 0;
  });
  savedTripsList.value = list;
}

watch(accountTrips, () => {
  refreshSavedTripsList();
});

function syncCurrentTripToGoogleAccount() {
  if (!authUser.value || !cloudTripId.value || isReadonly.value) return;
  void syncTripToAccount({
    id: cloudTripId.value,
    editKey: cloudEditKey.value || undefined,
    title: state.value.title || "未命名行程",
    cityId: state.value.cityId,
    daysCount: state.value.days.length,
    stopsCount: totalStopsCount.value,
    startDate: state.value.startDate,
  });
}

// 登入後自動把這份行程存進帳號（新增／複製來的都算）：
// 還沒建雲端行程就先建，之後換手機登入就找得到。訪客不擋，只提示。
let autoAccountSaveTried = false;
watch(
  [authUser, totalStopsCount],
  () => {
    if (autoAccountSaveTried || isReadonly.value) return;
    if (!authUser.value || totalStopsCount.value === 0) return;
    autoAccountSaveTried = true;
    if (cloudTripId.value && cloudEditKey.value) {
      syncCurrentTripToGoogleAccount();
    } else if (!cloudTripId.value) {
      void ensureCloudTrip();
    }
  },
);
const guestSavePromptDismissed = ref(false);

function toggleTripsSwitcher() {
  if (!showTripsSwitcher.value) {
    refreshSavedTripsList();
  }
  showTripsSwitcher.value = !showTripsSwitcher.value;
}

function createBrandNewTrip() {
  showTripsSwitcher.value = false;
  // 已有一份 0 站草稿就重用它，不要每按一次新增就多一份空白
  const reusableId = findReusableBlankDraftId();
  router.push(reusableId ? `/planner/${reusableId}` : "/planner/new");
}

function switchToSavedTrip(targetId: string) {
  showTripsSwitcher.value = false;
  if (targetId === (cloudTripId.value || plannerId.value)) return;
  const matched = savedTripsList.value.find((t) => t.id === targetId);
  if (matched?.editKey) {
    try {
      localStorage.setItem(`tripfly_edit_key_${targetId}`, matched.editKey);
    } catch {
      // 忽略
    }
    router.push(`/planner/${targetId}#key=${encodeURIComponent(matched.editKey)}`);
    return;
  }
  router.push(`/planner/${targetId}`);
}

function deleteSavedTrip(targetId: string) {
  if (!import.meta.client) return;
  const target = savedTripsList.value.find((t) => t.id === targetId);
  const title = target?.title || "未命名行程";
  askConfirm(
    "刪除這份行程？",
    `「${title}」${target ? `（${target.daysCount} 天・${target.stopsCount} 站）` : ""}會從這台裝置和你的帳號清單移除，之後就找不回來了。`,
    "刪除",
    () => doDeleteSavedTrip(targetId),
    { scrollTopAfter: true },
  );
}

function doDeleteSavedTrip(targetId: string) {
  if (!import.meta.client) return;
  try {
    localStorage.removeItem(`tripfly_planner_v2_${targetId}`);
    localStorage.removeItem(`tripfly_edit_key_${targetId}`);
  } catch {
    // 忽略
  }
  void removeTripFromAccount(targetId);
  refreshSavedTripsList();
  const activeId = cloudTripId.value || plannerId.value;
  if (targetId === activeId) {
    showTripsSwitcher.value = false;
    const nextTrip = savedTripsList.value[0];
    if (nextTrip) {
      router.push(`/planner/${nextTrip.id}`);
    } else {
      createBrandNewTrip();
    }
  }
}

// 雲端免登入共編與同步狀態
const cloudTripId = ref("");
const cloudEditKey = ref("");
const cloudVersion = ref<number | null>(null);
const cloudSyncStatus = ref<"local" | "syncing" | "synced" | "conflict">("local");
const cloudStorageMode = ref<"cloudflare-kv" | "memory">("memory");
const cloudConflictLatest = ref<PlannerState | null>(null);
const cloudConflictVersion = ref<number | null>(null);
const showShareCollabModal = ref(false);
const creatingCloudTrip = ref(false);
// 開既有行程時先蓋住半成品時間軸，等雲端／本機資料載完才顯示；全新空白行程不用等
const isInitialLoading = ref(plannerId.value !== "new");
const copiedLinkType = ref<"" | "trip" | "collab">("");
let cloudSyncTimer: ReturnType<typeof setTimeout> | null = null;
let skipNextCloudSync = false;

// 延遲存檔：空白開始先不寫本機、不計入「我的行程」份數；
// 第一個實質編輯（加第 1 站／改標題／改日期／選目的地等）才正式存檔。
// 自動排產生的行程內容已實質，載入時直接啟用，照常存。
const draftSaveActivated = ref(false);
let draftBaseline: string | null = null;

function draftFingerprint(s: PlannerState): string {
  return JSON.stringify({
    title: s.title,
    startDate: s.startDate,
    cityId: s.cityId,
    customDestination: s.customDestination || "",
    days: s.days.length,
    transportMode: s.transportMode,
    hotels: s.hotels?.length || 0,
    flight: s.flight?.arrivalTime || s.flight?.departureTime || "",
    styles: s.travelStyles?.length || 0,
    // 預設成員（2 位大人）被畫面補上不算實質編輯，與未填等同
    members:
      s.members &&
      (s.members.adults !== 2 ||
        s.members.seniors ||
        s.members.teens ||
        s.members.kids ||
        s.members.toddlers)
        ? s.members
        : null,
  });
}

// 載入完成後呼叫：已有內容的行程直接啟用存檔；空白草稿記下 baseline 等實質編輯
function initDraftSaveGate() {
  if (cloudTripId.value || !isPristineBlankTrip(state.value)) {
    draftSaveActivated.value = true;
    draftBaseline = null;
    return;
  }
  draftSaveActivated.value = false;
  draftBaseline = draftFingerprint(state.value);
}

// 自動排／複製帶入的行程內容已實質，載入就存進我的行程，不等使用者再編輯
function persistLocalNow() {
  if (!draftSaveActivated.value || isReadonly.value) return;
  try {
    localStorage.setItem(
      `tripfly_planner_v2_${cloudTripId.value || plannerId.value}`,
      JSON.stringify(state.value),
    );
    refreshSavedTripsList();
  } catch {
    // 忽略容量限制錯誤
  }
}

function hasMeaningfulEdit(s: PlannerState): boolean {
  if (totalStopsCount.value > 0) return true;
  if (draftBaseline === null) return false;
  return draftFingerprint(s) !== draftBaseline;
}

const tripGuideShareUrl = computed(() => {
  const origin = import.meta.client ? window.location.origin : "https://tripfly.pages.dev";
  if (cloudTripId.value) {
    return `${origin}/trip/${cloudTripId.value}`;
  }
  const token = encodePlannerSharePayload(state.value);
  return `${origin}/trip/${plannerId.value}?data=${token}`;
});

const collabEditShareUrl = computed(() => {
  const origin = import.meta.client ? window.location.origin : "https://tripfly.pages.dev";
  if (cloudTripId.value && cloudEditKey.value) {
    // 共編金鑰放在 URL Hash（#key=），瀏覽器永不傳給伺服器也不會透過 Referer 外洩
    return `${origin}/planner/${cloudTripId.value}#key=${encodeURIComponent(cloudEditKey.value)}`;
  }
  return "";
});

async function ensureCloudTrip(explicit = true): Promise<boolean> {
  if (cloudTripId.value && cloudEditKey.value) return true;
  // 只是滑到 STEP4 看一眼的空白草稿不建雲端；分享／開手冊等明確動作才算實質使用
  if (!explicit && !draftSaveActivated.value) return false;
  draftSaveActivated.value = true;
  state.value.draftTouched = true;
  creatingCloudTrip.value = true;
  try {
    const res = await $fetch<{
      id: string;
      editKey: string;
      version: number;
      storageMode: "cloudflare-kv" | "memory";
    }>("/api/trips", {
      method: "POST",
      body: { plan: state.value },
    });
    cloudTripId.value = res.id;
    cloudEditKey.value = res.editKey;
    cloudVersion.value = res.version;
    cloudStorageMode.value = res.storageMode;
    cloudSyncStatus.value = "synced";
    skipNextCloudSync = true;
    state.value = { ...state.value, id: res.id };
    if (import.meta.client) {
      try {
        localStorage.setItem(`tripfly_edit_key_${res.id}`, res.editKey);
        localStorage.setItem(`tripfly_planner_v2_${res.id}`, JSON.stringify(state.value));
        window.history.replaceState(null, "", `/planner/${res.id}`);
      } catch {
        // 忽略瀏覽器儲存限制
      }
    }
    syncCurrentTripToGoogleAccount();
    return true;
  } catch {
    return false;
  } finally {
    creatingCloudTrip.value = false;
  }
}

async function syncStateToCloud() {
  if (!cloudTripId.value || !cloudEditKey.value || isReadonly.value) return;
  cloudSyncStatus.value = "syncing";
  try {
    const res = await $fetch<{
      conflict: boolean;
      trip?: { version: number; storageMode: "cloudflare-kv" | "memory" };
      latest?: { version: number; plan: PlannerState };
    }>(`/api/trips/${encodeURIComponent(cloudTripId.value)}`, {
      method: "PUT",
      body: {
        editKey: cloudEditKey.value,
        version: cloudVersion.value ?? undefined,
        plan: state.value,
      },
      ignoreResponseError: true,
    });
    if (res?.conflict && res.latest) {
      cloudSyncStatus.value = "conflict";
      cloudConflictLatest.value = res.latest.plan;
      cloudConflictVersion.value = res.latest.version;
      return;
    }
    if (res?.trip) {
      cloudVersion.value = res.trip.version;
      cloudStorageMode.value = res.trip.storageMode;
      cloudSyncStatus.value = "synced";
      syncCurrentTripToGoogleAccount();
    }
  } catch {
    cloudSyncStatus.value = "local";
  }
}

function applyConflictLatest() {
  if (!cloudConflictLatest.value) return;
  skipNextCloudSync = true;
  state.value = cloudConflictLatest.value;
  cloudVersion.value = cloudConflictVersion.value;
  cloudConflictLatest.value = null;
  cloudConflictVersion.value = null;
  cloudSyncStatus.value = "synced";
}

onMounted(async () => {
  window.addEventListener("keydown", handleGlobalUndoKeydown);
  refreshSavedTripsList();
  // 優先從 URL Hash（#key=）讀取共編金鑰，同時向下相容舊的 ?key=，讀取後立刻從網址列清除
  const hashStr = import.meta.client ? window.location.hash : "";
  const hashKeyMatch = hashStr.match(/(?:^#|&)key=([^&]+)/);
  const keyFromHash = hashKeyMatch ? decodeURIComponent(hashKeyMatch[1]).trim() : "";
  const keyFromQuery = typeof route.query.key === "string" ? route.query.key.trim() : "";
  const incomingKey = keyFromHash || keyFromQuery;
  const storedKey =
    plannerId.value !== "new"
      ? (() => {
          try {
            return localStorage.getItem(`tripfly_edit_key_${plannerId.value}`) || "";
          } catch {
            return "";
          }
        })()
      : "";
  const activeKey = incomingKey || storedKey;

  if (incomingKey && import.meta.client && plannerId.value !== "new") {
    try {
      window.history.replaceState(null, "", `/planner/${plannerId.value}`);
    } catch {
      // 忽略
    }
  }

  if (plannerId.value !== "new" && !route.query.data) {
    try {
      const res = await $fetch<{
        id: string;
        version: number;
        updatedAt?: string;
        plan: PlannerState;
        storageMode: "cloudflare-kv" | "memory";
      }>(`/api/trips/${encodeURIComponent(plannerId.value)}`);
      if (res?.plan && Array.isArray(res.plan.days)) {
        // 最後編輯時間以伺服器紀錄為準，本機副本才不會顯示舊站數／尚無編輯紀錄
        if (res.updatedAt) res.plan.updatedAt = res.updatedAt;
        skipNextCloudSync = true;
        deduplicateSharedPlaceIds(res.plan);
        state.value = res.plan;
        cloudTripId.value = res.id;
        cloudVersion.value = res.version;
        cloudStorageMode.value = res.storageMode;
        if (activeKey) {
          cloudEditKey.value = activeKey;
          cloudSyncStatus.value = "synced";
          isCloudReadonly.value = false;
          try {
            localStorage.setItem(`tripfly_edit_key_${res.id}`, activeKey);
            localStorage.setItem(`tripfly_planner_v2_${res.id}`, JSON.stringify(res.plan));
          } catch {
            // 忽略本機儲存限制
          }
          void fetchAuthMe().then(() => {
            syncCurrentTripToGoogleAccount();
          });
        } else {
          // 沒帶共編金鑰時先切換為唯讀；若登入者帳號裡存有這份行程的編輯金鑰，自動還原編輯權限
          isCloudReadonly.value = true;
          void fetchAuthMe().then(() => {
            const owned = accountTrips.value.find((t) => t.id === res.id && t.editKey);
            if (owned?.editKey) {
              cloudEditKey.value = owned.editKey;
              cloudSyncStatus.value = "synced";
              isCloudReadonly.value = false;
              try {
                localStorage.setItem(`tripfly_edit_key_${res.id}`, owned.editKey);
                localStorage.setItem(`tripfly_planner_v2_${res.id}`, JSON.stringify(res.plan));
              } catch {
                // 忽略本機儲存限制
              }
            }
          });
        }
        plannerStep.value = totalStopsCount.value > 0 ? 3 : 1;
        initDraftSaveGate();
        isInitialLoading.value = false;
        return;
      }
    } catch {
      // 雲端找不到時回退本機草稿
    }
  }

  const encoded = typeof route.query.data === "string" ? route.query.data : "";
  if (encoded) {
    const decoded = decodePlannerSharePayload(encoded, plannerId.value);
    if (decoded) {
      skipNextCloudSync = true;
      deduplicateSharedPlaceIds(decoded);
      state.value = decoded;
      // 首頁／建立彈窗帶入：從 STEP1 開始走，不跳步；既有行程直接進時間軸
      plannerStep.value =
        route.query.step === "1" ? 1 : totalStopsCount.value > 0 ? 3 : 1;
      initDraftSaveGate();
      persistLocalNow();
      isInitialLoading.value = false;
      return;
    }
  }

  try {
    const saved = localStorage.getItem(`tripfly_planner_v2_${plannerId.value}`);
    if (saved) {
      const parsed = JSON.parse(saved) as PlannerState;
      if (parsed && Array.isArray(parsed.days)) {
        skipNextCloudSync = true;
        deduplicateSharedPlaceIds(parsed);
        state.value = parsed;
      }
    }
  } catch {
    // 忽略本機儲存讀取失敗
  }
  plannerStep.value = totalStopsCount.value > 0 ? 3 : 1;
  initDraftSaveGate();
  isInitialLoading.value = false;
  if (route.query.publish === "1" && !isReadonly.value) {
    showPublishPanel.value = true;
  }
});

watch(
  state,
  (val) => {
    if (import.meta.client && !isReadonly.value) {
      // 延遲存檔閘門：空白草稿還沒實質編輯前不寫本機、不計份數，
      // 只是點進來看一眼就離開，什麼都不會留下
      if (!draftSaveActivated.value) {
        if (!hasMeaningfulEdit(val)) return;
        draftSaveActivated.value = true;
        val.draftTouched = true;
      }
      // 蓋最後編輯時間供「我的行程」列表排序；載入既有資料（skipNextCloudSync）不算編輯，
      // 5 秒內不重複蓋，避免 deep watch 迴圈
      const nowMs = Date.now();
      if (
        !skipNextCloudSync &&
        (!val.updatedAt || nowMs - Date.parse(val.updatedAt) > 5000)
      ) {
        val.updatedAt = new Date(nowMs).toISOString();
      }
      const storageId = cloudTripId.value || plannerId.value;
      try {
        localStorage.setItem(
          `tripfly_planner_v2_${storageId}`,
          JSON.stringify(val),
        );
        lastSavedAt.value = formatNowHhmm();
        refreshSavedTripsList();
      } catch {
        // 忽略容量限制錯誤
      }

      if (skipNextCloudSync) {
        skipNextCloudSync = false;
        return;
      }

      if (cloudTripId.value && cloudEditKey.value && cloudSyncStatus.value !== "conflict") {
        if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
        cloudSyncStatus.value = "syncing";
        cloudSyncTimer = setTimeout(() => {
          void syncStateToCloud();
        }, 1200);
      }
    }
  },
  { deep: true },
);

const currentDay = computed(
  () => state.value.days[activeDayIndex.value] || state.value.days[0],
);

// 當日開跑時間預設值：D1 有填去程抵達時間時自動帶入落地時間（如 06:10），其餘天數預設 09:30
const effectiveCurrentDayStartTime = computed<string>({
  get() {
    if (!currentDay.value) return "09:30";
    if (currentDay.value.startTime) return currentDay.value.startTime;
    if (currentDay.value.dayNumber === 1 && state.value.flight?.arrivalTime) {
      return state.value.flight.arrivalTime;
    }
    return "09:30";
  },
  set(val: string) {
    if (isReadonly.value || !currentDay.value) return;
    currentDay.value.startTime = val || undefined;
  },
});

function onDayStartTimeChange(e: Event) {
  const v = (e.target as HTMLInputElement).value.trim();
  const m = v.match(/^(\d{1,2}):?(\d{2})$/);
  if (m && Number(m[1]) < 24 && Number(m[2]) < 60) {
    effectiveCurrentDayStartTime.value = `${m[1].padStart(2, "0")}:${m[2]}`;
  }
  (e.target as HTMLInputElement).value = effectiveCurrentDayStartTime.value;
}

// 產生單站專屬獨立 ID 並複製一份地點資料存入 customPlaces，徹底杜絕多站共用同一物件互相覆蓋
let stopCloneSeq = 0;
function clonePlaceAsIndependentStop(
  basePlace: Place,
  targetPlan: PlannerState = state.value,
): Place {
  if (!Array.isArray(targetPlan.customPlaces)) {
    targetPlan.customPlaces = [];
  }
  stopCloneSeq += 1;
  const uniqueId = `stop-${basePlace.cityId}-${Date.now().toString(36)}-${stopCloneSeq.toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const cloned: Place = {
    ...basePlace,
    id: uniqueId,
    tags: [...(basePlace.tags || [])],
  };
  targetPlan.customPlaces.push(cloned);
  return cloned;
}

// 載入舊行程時自動去重：同一個地點 ID 出現第二次（含以上）就複製成獨立自訂地點，避免舊資料繼續互相覆蓋
function deduplicateSharedPlaceIds(plan: PlannerState): boolean {
  if (!plan || !Array.isArray(plan.days)) return false;
  const seenIds = new Set<string>();
  let mutated = false;

  const lookupInPlan = (id: string): Place | undefined => {
    if (plan.hotel && plan.hotel.id === id) return plan.hotel;
    const matchedStay = plan.hotels?.find((h) => h.place.id === id);
    if (matchedStay) return matchedStay.place;
    return plan.customPlaces?.find((p) => p.id === id) || getPlaceById(id);
  };

  for (const day of plan.days) {
    if (!Array.isArray(day.placeIds)) continue;
    for (let i = 0; i < day.placeIds.length; i++) {
      const pid = day.placeIds[i];
      if (!pid) continue;
      if (seenIds.has(pid)) {
        const src = lookupInPlan(pid);
        if (src) {
          const cloned = clonePlaceAsIndependentStop(src, plan);
          day.placeIds[i] = cloned.id;
          seenIds.add(cloned.id);
          mutated = true;
        }
      } else {
        seenIds.add(pid);
      }
    }
  }
  return mutated;
}

// 計算某地點 ID 在整趟行程所有天中出現幾次
function countPlaceIdUsages(placeId: string): number {
  let count = 0;
  for (const d of state.value.days) {
    for (const id of d.placeIds) {
      if (id === placeId) count += 1;
    }
  }
  return count;
}

// 同時支援查詢內建地點庫、使用者自訂景點與本趟多間下榻飯店（自訂覆寫優先，支援原地補定位）
function resolvePlaceById(id: string): Place | undefined {
  if (state.value.hotel && state.value.hotel.id === id) {
    return state.value.hotel;
  }
  const matchedStay = state.value.hotels?.find((h) => h.place.id === id);
  if (matchedStay) return matchedStay.place;
  return (
    state.value.customPlaces?.find((p) => p.id === id) || getPlaceById(id)
  );
}

const currentDayPlaces = computed<Place[]>(() => {
  if (!currentDay.value) return [];
  const nameOverrides = currentDay.value.stopNameOverrides || {};
  return currentDay.value.placeIds
    .map((id, idx) => {
      const base = resolvePlaceById(id);
      if (!base) return undefined;
      const customName = nameOverrides[idx]?.trim();
      return customName ? { ...base, name: customName } : base;
    })
    .filter((p): p is Place => Boolean(p));
});

// 計算當日實際日期與星期，並檢查某景點是否剛好撞上公休日
const currentDayDateInfo = computed(() =>
  formatTripDayDate(state.value.startDate, currentDay.value?.dayNumber || 1),
);

function getClosedDayWarning(place: Place): string | null {
  const wd = currentDayDateInfo.value?.weekdayChar;
  if (!wd || !place.openHours) return null;
  if (place.openHours.includes(`週${wd}公休`) || place.openHours.includes(`星期${wd}公休`)) {
    return `注意：當日為週${wd}，此景點可能公休`;
  }
  return null;
}

// 檢核排到的抵達／離開時間是否與景點營業時間衝突（尚未開門或已打烊）
function getOpenHoursConflict(place: Place, idx: number): string | null {
  const stop = delayedStops.value[idx];
  const rawHours = (place.openHours || "").trim();
  if (!stop || !rawHours) return null;
  if (/24\s*小時|全天|全日|outdoor/i.test(rawHours)) return null;
  const match = rawHours.match(/(\d{1,2}):(\d{2})\s*[-–—~至]\s*(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const openMin = Number(match[1]) * 60 + Number(match[2]);
  const closeMin = Number(match[3]) * 60 + Number(match[4]);
  // 跨午夜營業（例如 18:00 - 02:00）不誤報
  if (closeMin <= openMin) return null;
  if (stop.actualStartMin < openMin) {
    return `尚未開門：此處 ${minutesToHhmm(openMin)} 才營業（目前排 ${minutesToHhmm(stop.actualStartMin)} 抵達）`;
  }
  if (stop.actualEndMin > closeMin) {
    return `超過營業時間：此處 ${minutesToHhmm(closeMin)} 打烊（目前排到 ${minutesToHhmm(stop.actualEndMin)}）`;
  }
  return null;
}

interface LiveTransitStep {
  type: "subway" | "bus" | "rail" | "walk";
  lineName: string;
  fromStop?: string;
  toStop?: string;
  stopCount?: number;
  exitNo?: string;
  headsign?: string;
  minutes?: number;
}

interface LiveTransitResult {
  minutes: number;
  distanceKm: number;
  summaryLabel: string;
  steps: LiveTransitStep[];
  provider: "google_routes" | "odsay" | "kakao_navi";
  taxiFareKrw?: number;
  tollFareKrw?: number;
  cached?: boolean;
}

const liveTransitMap = ref<Record<string, LiveTransitResult>>({});

function buildLiveSegmentKey(from: Place, to: Place, mode: "transit" | "car"): string {
  return `${mode}:${from.lat.toFixed(4)},${from.lng.toFixed(4)}->${to.lat.toFixed(4)},${to.lng.toFixed(4)}`;
}

// 即時推算當日每一站的預估抵達與離開時間（穩定錨定基準與手動覆寫，不隨背景即時路況 API 自動飄移推歪行程）
const currentDayTimeline = computed(() =>
  computeDayTimeline(
    currentDayPlaces.value,
    currentDay.value?.dayNumber || 1,
    state.value.transportMode,
    state.value.flight,
    currentDay.value?.stayOverrides,
    currentDay.value?.startTime,
    currentDay.value?.stopStartOverrides,
    currentDay.value?.segmentOverrides,
  ),
);

function setStopStartOverride(index: number, rawTime: string) {
  if (isReadonly.value || !currentDay.value) return;
  if (!currentDay.value.stopStartOverrides) {
    currentDay.value.stopStartOverrides = {};
  }
  const trimmed = rawTime.trim();
  if (!trimmed) {
    delete currentDay.value.stopStartOverrides[index];
  } else {
    currentDay.value.stopStartOverrides[index] = trimmed;
  }
}

// 單段交通「調整」面板狀態：預設收合，只留主線與一個「調整」按鈕，
// 導航／套票／插入／移動分鐘／插空檔／恢復自動都收在面板裡，資訊不一次全攤開。
const editingSegmentIdx = ref<number | null>(null);

// 即時路況提示可先不用：以「天-段-即時分鐘」為 key 記住，路況分鐘變了會再出現。
// 只存在畫面狀態，不寫進行程資料。
const dismissedLiveWarnings = ref<Record<string, boolean>>({});

function liveWarningKey(index: number) {
  return `${activeDayIndex.value}-${index}-${getSegmentBetween(index)?.liveMinutes ?? ""}`;
}
function isLiveWarningDismissed(index: number) {
  return Boolean(dismissedLiveWarnings.value[liveWarningKey(index)]);
}
function dismissLiveWarning(index: number) {
  dismissedLiveWarnings.value = {
    ...dismissedLiveWarnings.value,
    [liveWarningKey(index)]: true,
  };
}

function toggleSegmentAdjust(index: number) {
  if (editingSegmentIdx.value === index) {
    editingSegmentIdx.value = null;
    // 收合時一併收起面板裡開的套票選擇與插入區，回到乾淨的預設畫面
    if (openSegmentPickerIdx.value === index) openSegmentPickerIdx.value = null;
    if (openInsertAtIdx.value === index + 1) openInsertAtIdx.value = null;
  } else {
    editingSegmentIdx.value = index;
  }
}

function getSegmentOverride(index: number): SegmentOverride {
  return currentDay.value?.segmentOverrides?.[index] || {};
}

function updateSegmentOverride(index: number, patch: Partial<SegmentOverride>) {
  if (isReadonly.value || !currentDay.value) return;
  if (!currentDay.value.segmentOverrides) {
    currentDay.value.segmentOverrides = {};
  }
  const next: SegmentOverride = {
    ...(currentDay.value.segmentOverrides[index] || {}),
    ...patch,
  };
  if (next.minutes !== undefined && (Number.isNaN(next.minutes) || next.minutes < 0)) {
    delete next.minutes;
  }
  if (next.bufferMinutes !== undefined && (Number.isNaN(next.bufferMinutes) || next.bufferMinutes <= 0)) {
    delete next.bufferMinutes;
  }
  if (!next.mode) delete next.mode;
  if (!next.bufferLabel?.trim()) delete next.bufferLabel;

  if (Object.keys(next).length === 0) {
    delete currentDay.value.segmentOverrides[index];
  } else {
    currentDay.value.segmentOverrides[index] = next;
  }
}

// 直接在交通段主線改方式：存成單段覆寫（跟「調整」面板同一份資料），
// 並清掉舊的自訂分鐘，讓分鐘／pill／後面站點時間依新方式立刻重算。
// 覆寫存在 state 裡，會跟著本機儲存與雲端同步走，重新整理後還在。
function setSegmentMode(index: number, mode: SegmentOverride["mode"] | undefined) {
  if (isReadonly.value) return;
  updateSegmentOverride(index, { mode, minutes: undefined });
}

function getStopStayMinutes(index: number): number {
  const override = currentDay.value?.stayOverrides?.[index];
  if (typeof override === "number" && override > 0) return override;
  const place = currentDayPlaces.value[index];
  if (!place) return 60;
  if (isAirportPlace(place)) return index === 0 ? 60 : 150;
  return place.stayMinutes;
}

// 站點停留標籤：首站機場是入境＋前往市區，不寫「停留」；末站機場寫「在機場等飛機」
// 分鐘數以時間軸（delayedStops，含順延與返程機場封頂）為準，與上方區間同一來源
function getStopStayLabel(index: number): string {
  const place = currentDayPlaces.value[index];
  if (!place) return "";
  const mins =
    delayedStops.value[index]?.stayMinutes ?? getStopStayMinutes(index);
  return stopStayLabel(
    place,
    index,
    mins,
    currentDayPlaces.value.length,
    Boolean(lastAirportWait.value),
    currentDay.value?.dayNumber || 1,
  );
}

function adjustStopStay(index: number, deltaMinutes: number) {
  if (isReadonly.value || !currentDay.value) return;
  pushUndoSnapshot();
  if (!currentDay.value.stayOverrides) {
    currentDay.value.stayOverrides = {};
  }
  const current = getStopStayMinutes(index);
  const next = Math.max(5, Math.min(600, current + deltaMinutes));
  currentDay.value.stayOverrides[index] = next;
}

function setStopStayExact(index: number, rawMinutes: string) {
  if (isReadonly.value || !currentDay.value) return;
  const parsed = Number(rawMinutes);
  if (Number.isNaN(parsed) || parsed < 1) return;
  if (!currentDay.value.stayOverrides) {
    currentDay.value.stayOverrides = {};
  }
  currentDay.value.stayOverrides[index] = Math.max(5, Math.min(600, Math.round(parsed)));
}

function getStopDisplayName(place: Place, index: number): string {
  return currentDay.value?.stopNameOverrides?.[index]?.trim() || place.name;
}

function updateStopDisplayName(index: number, value: string) {
  if (isReadonly.value || !currentDay.value) return;
  if (!currentDay.value.stopNameOverrides) {
    currentDay.value.stopNameOverrides = {};
  }
  const trimmed = value.trim();
  if (!trimmed) {
    delete currentDay.value.stopNameOverrides[index];
  } else {
    currentDay.value.stopNameOverrides[index] = value;
  }
}

function getStopNote(index: number): string {
  return currentDay.value?.stopNotes?.[index]?.trim() || "";
}

const GOOGLE_MAPS_URL_RE =
  /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.|maps\.)?google\.[a-z.]+\/maps)[^\s]*/i;

function extractGoogleMapsUrlFromText(text: string): string | null {
  const match = text.match(GOOGLE_MAPS_URL_RE);
  return match ? match[0].replace(/[),.。，]+$/, "") : null;
}

const relocatingStopIdx = ref<number | null>(null);
const stopNoteRelocateTimers = new Map<number, ReturnType<typeof setTimeout>>();
const lastRelocatedUrlByStop = new Map<string, string>();

// 單站專屬「補 Google Maps 連結／店名／地址」定位面板狀態
const relocatePanelIdx = ref<number | null>(null);
const relocateInputText = ref("");
const relocateAddressFallbackIdx = ref<number | null>(null);
const relocateAddressInput = ref("");
const relocateErrorMsg = ref("");

// 判斷該站是否尚未取得真實座標（與前一站座標重疊 0 km，或 summary 標記為暫設座標）
function isStopUnlocated(index: number): boolean {
  const places = currentDayPlaces.value;
  const place = places[index];
  if (!place) return false;
  if (place.summary.includes("座標暫設") || place.summary.includes("尚未定位")) {
    return true;
  }
  if (index > 0) {
    const prev = places[index - 1];
    if (prev && prev.id !== place.id) {
      const seg = getSegmentBetween(index - 1);
      if (seg && seg.distanceKm === 0 && seg.minutes === 0) {
        return true;
      }
    }
  }
  return false;
}

function openRelocatePanel(index: number) {
  if (isReadonly.value) return;
  if (relocatePanelIdx.value === index) {
    relocatePanelIdx.value = null;
    relocateAddressFallbackIdx.value = null;
    relocateErrorMsg.value = "";
    return;
  }
  relocatePanelIdx.value = index;
  relocateAddressFallbackIdx.value = null;
  relocateAddressInput.value = "";
  relocateErrorMsg.value = "";
  // 若該站備註裡已經貼了 Google Maps 連結，直接幫使用者帶入輸入框
  const existingNoteUrl = extractGoogleMapsUrlFromText(getStopNote(index));
  relocateInputText.value = existingNoteUrl || "";
  if (import.meta.client) {
    const el = document.getElementById(`planner-stop-${index}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

// 原地補定位：支援三種格式（Google Maps 短連結／完整連結／店名＋城市），查不到時自動展開地址欄位備援
async function relocateStopFromQuery(
  index: number,
  rawText: string,
  mode: "auto" | "address" = "auto",
) {
  if (isReadonly.value || !currentDay.value) return;
  const trimmed = rawText.trim();
  const place = currentDayPlaces.value[index];
  if (!trimmed || !place) return;

  // 若輸入含 Google Maps 連結就抽出網址，否則整段視為「店名＋城市」或「地址」交給 /api/geocode
  const queryValue =
    mode === "address"
      ? trimmed
      : extractGoogleMapsUrlFromText(trimmed) || trimmed;

  relocatingStopIdx.value = index;
  relocateErrorMsg.value = "";
  try {
    const res = await $fetch<{
      found: boolean;
      name?: string;
      displayName?: string;
      lat?: number;
      lng?: number;
      summary?: string;
      category?: Place["category"];
      openHours?: string;
      mapsUrl?: string;
      googlePlaceId?: string;
      message?: string;
    }>("/api/geocode", {
      query: {
        q: queryValue,
        city: state.value.cityId,
        customCity: state.value.customDestination?.trim() || "",
        limit: 1,
      },
    });

    if (res?.found && typeof res.lat === "number" && typeof res.lng === "number") {
      if (!state.value.customPlaces) {
        state.value.customPlaces = [];
      }
      // 若該站是內建共用 ID，或在整趟行程出現超過 1 次，先拆成這一站專屬的獨立複本再改座標，絕不影響其他站
      const isSharedOrBuiltin =
        Boolean(getPlaceById(place.id)) || countPlaceIdUsages(place.id) > 1;
      let targetId = place.id;
      if (isSharedOrBuiltin) {
        const isolated = clonePlaceAsIndependentStop(place);
        currentDay.value.placeIds.splice(index, 1, isolated.id);
        targetId = isolated.id;
      }

      const existingIdx = state.value.customPlaces.findIndex((p) => p.id === targetId);
      const updatedPlace: Place = {
        ...place,
        id: targetId,
        tags: [...(place.tags || [])],
        lat: res.lat,
        lng: res.lng,
        summary:
          place.summary.includes("座標暫設") || place.summary.includes("尚未定位") || place.summary.includes("還沒定位") || res.summary
            ? res.summary || `已對齊座標：${res.displayName || place.name}`
            : place.summary,
        // 營業時間：查得到就寫回站點，查不到就留空（不塞占位字眼）
        openHours: cleanOpenHours(res.openHours) || cleanOpenHours(place.openHours),
        mapsUrl: res.mapsUrl || extractGoogleMapsUrlFromText(queryValue) || place.mapsUrl,
        googlePlaceId: res.googlePlaceId || place.googlePlaceId,
      };
      if (existingIdx >= 0) {
        state.value.customPlaces.splice(existingIdx, 1, updatedPlace);
      } else {
        state.value.customPlaces.push(updatedPlace);
      }
      lastRelocatedUrlByStop.set(`${currentDay.value.dayNumber}:${index}:${targetId}`, queryValue);
      // 若備註裡只是為了補定位而貼的 Google Maps 連結，定位成功後自動清掉該網址，保持卡片乾淨
      const currentNote = currentDay.value.stopNotes?.[index];
      if (currentNote && extractGoogleMapsUrlFromText(currentNote)) {
        const cleanedNote = currentNote
          .replace(GOOGLE_MAPS_URL_RE, "")
          .replace(/^[\s·・,，-]+|[\s·・,，-]+$/g, "")
          .trim();
        if (!cleanedNote) {
          delete currentDay.value.stopNotes![index];
        } else {
          currentDay.value.stopNotes![index] = cleanedNote;
        }
      }
      // 定位成功後關閉補定位面板與地址備援欄
      if (relocatePanelIdx.value === index) {
        relocatePanelIdx.value = null;
      }
      if (relocateAddressFallbackIdx.value === index) {
        relocateAddressFallbackIdx.value = null;
      }
      relocateInputText.value = "";
      relocateAddressInput.value = "";
      relocateErrorMsg.value = "";
      showActionToast(
        `已定位「${getStopDisplayName(place, index)}」，交通時間與距離已重算`,
        false,
      );
    } else {
      // 第 3 層備援：連結與店名皆查不到座標時，自動顯示該站的地址欄位讓使用者補地址再查
      relocatePanelIdx.value = index;
      relocateAddressFallbackIdx.value = index;
      relocateErrorMsg.value =
        res?.message ||
        (mode === "address"
          ? "查不到這個地址。建議改貼 Google Maps 分享連結，或簡化成「店名＋城市」再試一次。"
          : "查不到這個地點。請在下方補上地址，或改貼 Google Maps 分享連結再試一次。");
    }
  } catch {
    relocatePanelIdx.value = index;
    relocateAddressFallbackIdx.value = index;
    relocateErrorMsg.value = "定位連線逾時，請稍後重試或補填地址查詢。";
  } finally {
    if (relocatingStopIdx.value === index) {
      relocatingStopIdx.value = null;
    }
  }
}

// 既有站點補營業時間：以前貼 Maps 連結只對齊座標、沒抓營業時間，
// 載入後對「有連結但沒營業時間」的自訂站自動補查一次（查不到就維持空白，不編時間）
let openHoursRefreshDone = false;
async function refreshMissingOpenHours() {
  if (openHoursRefreshDone || isReadonly.value) return;
  openHoursRefreshDone = true;
  const targets = (state.value.customPlaces || [])
    .filter((place) => !cleanOpenHours(place.openHours))
    .slice(0, 10);
  for (const place of targets) {
    // 找這站備註裡的 Maps 連結（舊資料連結只存在備註）
    let noteUrl = "";
    for (const day of state.value.days) {
      const idx = day.placeIds.indexOf(place.id);
      if (idx >= 0 && day.stopNotes?.[idx]) {
        noteUrl = extractGoogleMapsUrlFromText(day.stopNotes[idx]) || "";
        if (noteUrl) break;
      }
    }
    const queryValue = place.mapsUrl || noteUrl;
    if (!queryValue) continue;
    try {
      const res = await $fetch<{
        found: boolean;
        openHours?: string;
        mapsUrl?: string;
        googlePlaceId?: string;
      }>("/api/geocode", {
        query: {
          q: queryValue,
          city: state.value.cityId,
          customCity: state.value.customDestination?.trim() || "",
          limit: 1,
        },
      });
      const hours = cleanOpenHours(res?.openHours);
      if (res?.found && hours) {
        place.openHours = hours;
        place.mapsUrl = res.mapsUrl || queryValue;
        if (res.googlePlaceId) place.googlePlaceId = res.googlePlaceId;
      }
    } catch {
      // 補查失敗就維持空白，不影響行程
    }
  }
}
watch(isInitialLoading, (loading) => {
  if (!loading) void refreshMissingOpenHours();
});

// 向下相容舊呼叫名稱（備註欄貼連結自動觸發）
async function relocateStopFromGoogleMaps(index: number, rawText: string) {
  await relocateStopFromQuery(index, rawText, "auto");
}

function updateStopNote(index: number, value: string) {
  if (isReadonly.value || !currentDay.value) return;
  if (!currentDay.value.stopNotes) {
    currentDay.value.stopNotes = {};
  }
  if (!value.trim()) {
    delete currentDay.value.stopNotes[index];
  } else {
    currentDay.value.stopNotes[index] = value;
  }

  // 若使用者在備註貼入 Google Maps 連結，防抖 350ms 後自動原地解析真實座標
  const detectedUrl = extractGoogleMapsUrlFromText(value);
  const place = currentDayPlaces.value[index];
  const prevTimer = stopNoteRelocateTimers.get(index);
  if (prevTimer) clearTimeout(prevTimer);
  if (detectedUrl && place) {
    const cacheKey = `${currentDay.value.dayNumber}:${index}:${place.id}`;
    if (lastRelocatedUrlByStop.get(cacheKey) !== detectedUrl) {
      const timer = setTimeout(() => {
        void relocateStopFromGoogleMaps(index, detectedUrl);
      }, 350);
      stopNoteRelocateTimers.set(index, timer);
    }
  }
}

// 行程合理性即時健檢：有不合理處直接在時間軸上方醒目飆出警告（沒有問題時完全隱藏）
interface SanityAlert {
  id: string;
  level: "error" | "warn";
  title: string;
  detail: string;
  stopIdx?: number;
  removeStopIdx?: number;
}

const daySanityAlerts = computed<SanityAlert[]>(() => {
  const alerts: SanityAlert[] = [];
  const places = currentDayPlaces.value;
  const stops = delayedStops.value;
  if (places.length === 0 || stops.length === 0) return alerts;

  const isLastDay =
    (currentDay.value?.dayNumber || 1) === state.value.days.length;
  const lastStop = stops[stops.length - 1];
  const lastPlace = places[places.length - 1];

  // 1. 趕不上回程班機或報到時間不足
  if (isLastDay && state.value.flight?.departureTime) {
    const [dh, dm] = state.value.flight.departureTime.split(":").map(Number);
    if (!Number.isNaN(dh) && !Number.isNaN(dm)) {
      const depMin = dh * 60 + dm;
      const arriveAirportMin = isAirportPlace(lastPlace)
        ? lastStop.actualStartMin
        : lastStop.actualEndMin;
      const bufferMin = depMin - arriveAirportMin;
      if (bufferMin <= 0) {
        alerts.push({
          id: "flight-missed",
          level: "error",
          title: "趕不上回程班機！",
          detail: `行程排到 ${minutesToHhmm(arriveAirportMin)}，已經超過或撞上 ${state.value.flight.departureTime} 起飛時間，請立刻刪減站點或縮短停留。`,
          stopIdx: stops.length - 1,
        });
      } else if (bufferMin < 120) {
        alerts.push({
          id: "flight-tight",
          level: "error",
          title: `機場報到緩衝不足（僅剩 ${bufferMin} 分鐘）`,
          detail: `預計 ${minutesToHhmm(arriveAirportMin)} 才結束／抵達機場，距離 ${state.value.flight.departureTime} 起飛不到 2 小時，國際線有極高趕機風險。`,
          stopIdx: stops.length - 1,
        });
      }
    }
  }

  // 2. 行程排到深夜（23:30 後）或跨午夜
  if (lastStop.actualEndMin >= 23 * 60 + 30) {
    const overMidnight = lastStop.actualEndMin >= 24 * 60;
    alerts.push({
      id: "too-late",
      level: "error",
      title: overMidnight ? "行程已爆到隔天凌晨！" : "行程排到深夜（超過 23:30）",
      detail: `最後一站「${getStopDisplayName(lastPlace, places.length - 1)}」結束時間為 ${minutesToHhmm(lastStop.actualEndMin)}，建議減少 1–2 站或提早出發。`,
      stopIdx: stops.length - 1,
    });
  }

  // 2b. 有阿公阿嬤同行卻排了階梯／爬坡重的站（金刀比羅宮 785 階這類）
  if ((state.value.members?.seniors || 0) > 0) {
    const stairsIdx = places.findIndex((p) => isStairsHeavyPlace(p));
    if (stairsIdx >= 0) {
      alerts.push({
        id: "stairs-seniors",
        level: "warn",
        title: `階梯多，長輩量力：「${getStopDisplayName(places[stairsIdx], stairsIdx)}」`,
        detail: "這站階梯／爬坡較多，有阿公阿嬤同行建議改走平坦路線、只逛表參道，或換一站。",
        stopIdx: stairsIdx,
      });
    }
  }

  // 3. 營業時間衝突或當日公休（彙總直接點名）
  const hoursConflictNames: string[] = [];
  let firstConflictIdx: number | undefined;
  places.forEach((p, idx) => {
    const conflict = getOpenHoursConflict(p, idx) || getClosedDayWarning(p);
    if (conflict) {
      hoursConflictNames.push(getStopDisplayName(p, idx));
      if (firstConflictIdx === undefined) firstConflictIdx = idx;
    }
  });
  if (hoursConflictNames.length > 0) {
    alerts.push({
      id: "open-hours",
      level: "warn",
      title: `有 ${hoursConflictNames.length} 站時間與營業時間／公休衝突`,
      detail: `「${hoursConflictNames.slice(0, 3).join("、")}${hoursConflictNames.length > 3 ? "…" : ""}」排到的時段可能尚未開門、已打烊或公休，請調整順序。`,
      stopIdx: firstConflictIdx,
    });
  }

  // 4. 單日景點塞太滿（扣掉機場／飯店／純交通假站超過 7 站，或總停留超過 12 小時）
  const sightCount = places.filter(
    (p) => !isAirportPlace(p) && !isHotelNode(p) && !isTransitPlaceholderPlace(p),
  ).length;
  if (sightCount >= 8 || Number(dayTimeSummary.value.stayHours) >= 12) {
    alerts.push({
      id: "overpacked",
      level: "warn",
      title: `本日行程塞太滿（${sightCount} 站・停留 ${dayTimeSummary.value.stayHours} 小時）`,
      detail: "單日超過 7 個行程或總停留超過 12 小時，實走時排隊與找路很容易一路延誤，建議拆成兩天。",
    });
  }

  // 4b. 偵測舊資料裡把「交通移動」誤建成景點站點（例如「西面前往南浦」）
  const transitFakeIdx = places.findIndex((p) => isTransitPlaceholderPlace(p));
  if (transitFakeIdx >= 0) {
    const fakeName = getStopDisplayName(places[transitFakeIdx], transitFakeIdx);
    alerts.push({
      id: "transit-as-stop",
      level: "warn",
      title: `「${fakeName}」屬於交通移動，不需當成景點站點`,
      detail: "點右側「移除此站」即可刪掉，改用站間「調整」或在下一站指定開始時間。",
      stopIdx: transitFakeIdx,
      removeStopIdx: isReadonly.value ? undefined : transitFakeIdx,
    });
  }

  // 5. 拉車太久或明顯繞路
  if (places.length >= 2 && (dayTimeSummary.value.travelMinutes >= 180 || efficiency.value.score < 65)) {
    alerts.push({
      id: "detour",
      level: "warn",
      title: `本日拉車過久或明顯繞路（移動 ${dayTimeSummary.value.travelMinutes} 分・順路 ${efficiency.value.score} 分）`,
      detail: "建議點下方「一鍵順路重排」或把遠距離景點移到不同天。",
    });
  }

  // 6. 有未定位的手動站點（座標與前一站重疊 0 km）
  let unlocatedCount = 0;
  let firstUnlocatedIdx: number | undefined;
  for (let i = 0; i < places.length - 1; i++) {
    const seg = getSegmentBetween(i);
    if (seg && seg.distanceKm === 0 && seg.minutes === 0 && places[i].id !== places[i + 1].id) {
      unlocatedCount += 1;
      if (firstUnlocatedIdx === undefined) firstUnlocatedIdx = i + 1;
    }
  }
  if (unlocatedCount > 0) {
    alerts.push({
      id: "unlocated",
      level: "warn",
      title: `有 ${unlocatedCount} 段站點尚未取得真實座標`,
      detail: "手動自訂地點目前暫套前一站座標，導致移動時間顯示 0 分鐘；建議重新貼該地點的 Google Maps 分享連結以取得精準路線。",
      stopIdx: firstUnlocatedIdx,
    });
  }

  return alerts;
});

function jumpToAlertStop(idx?: number) {
  if (typeof idx !== "number") return;
  expandedStopIdx.value = idx;
  highlightedStopIndex.value = idx;
  if (import.meta.client) {
    const el = document.getElementById(`planner-stop-${idx}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

const efficiency = computed(() =>
  evaluateDayEfficiency(currentDayPlaces.value),
);

// 即時檢核當日是否符合已知班機的入境／報到時間窗（與時間軸同一份計算基準，100% 同步）
const flightWindowCheck = computed(() =>
  evaluateDayFlightWindow(
    currentDay.value?.dayNumber || 1,
    state.value.days.length,
    currentDayPlaces.value,
    state.value.transportMode,
    state.value.flight,
    currentDay.value?.stayOverrides,
    currentDay.value?.startTime,
    currentDay.value?.stopStartOverrides,
    currentDay.value?.segmentOverrides,
  ),
);

// 固定行程鎖定與延誤順延狀態（提前宣告，供順路推薦演算法與時間軸共用，避免初始化順序錯誤）
const lockedStopIndices = ref<number[]>([]);
const manualStopDelays = ref<Record<number, number>>({});

// 即時計算是否能透過調整順序減少回頭路與移動距離（納入營業時間窗、餐別時段與固定鎖定站點）
const routeSuggestion = computed(() =>
  suggestOptimizedDayOrder(currentDayPlaces.value, state.value.transportMode, {
    dayNumber: currentDay.value?.dayNumber || 1,
    flight: state.value.flight,
    stayOverrides: currentDay.value?.stayOverrides,
    startTime: currentDay.value?.startTime,
    lockedIndices: new Set(lockedStopIndices.value),
    mealOverrides: currentDay.value?.stopMealOverrides,
  }),
);

const previousOrderBackup = ref<string[] | null>(null);
const previewOptimizedOnMap = ref(true);

// 當偵測到可優化路線時，預設直接開啟右側地圖雙線對比，減少額外點擊步驟
watch(
  () => routeSuggestion.value.hasImprovement,
  (has) => {
    previewOptimizedOnMap.value = has;
  },
  { immediate: true },
);

// 計算「原本路線」每一站與往下一站的距離，並標出造成回頭折返的那一段
const originalRouteSegments = computed(() => {
  const list = currentDayPlaces.value;
  return list.map((place, idx) => {
    const next = list[idx + 1];
    const seg = next
      ? estimateTravelMinutes(place, next, state.value.transportMode)
      : null;

    // 判斷往下一站是否出現明顯折返（排除機場進城與最後回機場的必要聯外段）
    let isBacktrack = false;
    const isAirportTransition =
      (idx === 1 && isAirportPlace(list[0])) ||
      (idx === list.length - 2 && isAirportPlace(next));
    if (idx > 0 && next && !isAirportTransition) {
      const prev = list[idx - 1];
      const v1x = place.lng - prev.lng;
      const v1y = place.lat - prev.lat;
      const v2x = next.lng - place.lng;
      const v2y = next.lat - place.lat;
      const m1 = Math.hypot(v1x, v1y);
      const m2 = Math.hypot(v2x, v2y);
      if (m1 > 0.005 && m2 > 0.005) {
        isBacktrack = (v1x * v2x + v1y * v2y) / (m1 * m2) < -0.25;
      }
    }

    return { place, index: idx + 1, seg, isBacktrack };
  });
});

// 計算「建議更順路線」每一站與往下一站的距離，並標出與原本相比有換位置的站點
const optimizedRouteSegments = computed(() => {
  const list = routeSuggestion.value.optimizedPlaces;
  return list.map((place, idx) => {
    const next = list[idx + 1];
    const seg = next
      ? estimateTravelMinutes(place, next, state.value.transportMode)
      : null;
    const origIdx = currentDayPlaces.value.findIndex((p) => p.id === place.id);
    return {
      place,
      index: idx + 1,
      seg,
      moved: origIdx !== -1 && origIdx !== idx,
    };
  });
});

// 計算距離縮減比例（用於視覺化長條對比）
const distanceBarPercent = computed(() => {
  const orig = routeSuggestion.value.originalKm;
  const opt = routeSuggestion.value.optimizedKm;
  if (orig <= 0) return { savedPercent: 0, optimizedWidth: 100 };
  const ratio = Math.max(15, Math.min(100, Math.round((opt / orig) * 100)));
  return {
    savedPercent: Math.max(0, 100 - ratio),
    optimizedWidth: ratio,
  };
});

function applyOptimizedOrder() {
  if (
    isReadonly.value ||
    !currentDay.value ||
    !routeSuggestion.value.hasImprovement
  )
    return;
  const oldIds = [...currentDay.value.placeIds];
  const newIds = routeSuggestion.value.optimizedPlaces.map((p) => p.id);
  previousOrderBackup.value = oldIds;

  // 依站點原本位置同步搬移「自訂顯示名稱」、「地點備註」與「自訂停留」，避免重排後中文名稱錯位
  const usedOldIndices = new Set<number>();
  const oldToNewIndex: Array<number> = newIds.map((id) => {
    const foundIdx = oldIds.findIndex(
      (oldId, i) => oldId === id && !usedOldIndices.has(i),
    );
    if (foundIdx >= 0) usedOldIndices.add(foundIdx);
    return foundIdx;
  });

  const remapRecord = <T>(rec?: Record<number, T>): Record<number, T> | undefined => {
    if (!rec) return undefined;
    const next: Record<number, T> = {};
    oldToNewIndex.forEach((oldIdx, newIdx) => {
      if (oldIdx >= 0 && rec[oldIdx] !== undefined) {
        next[newIdx] = rec[oldIdx];
      }
    });
    return Object.keys(next).length > 0 ? next : undefined;
  };

  currentDay.value.placeIds = newIds;
  currentDay.value.stopNameOverrides = remapRecord(currentDay.value.stopNameOverrides);
  currentDay.value.stopNotes = remapRecord(currentDay.value.stopNotes);
  currentDay.value.stayOverrides = remapRecord(currentDay.value.stayOverrides);
  currentDay.value.stopMealOverrides = remapRecord(currentDay.value.stopMealOverrides);
  previewOptimizedOnMap.value = false;
}

function undoOptimizedOrder() {
  if (isReadonly.value || !currentDay.value || !previousOrderBackup.value)
    return;
  currentDay.value.placeIds = [...previousOrderBackup.value];
  previousOrderBackup.value = null;
}

function getNaverSegmentUrl(index: number) {
  if (index >= currentDayPlaces.value.length - 1) return "";
  const from = currentDayPlaces.value[index];
  const to = currentDayPlaces.value[index + 1];
  if (from.country !== "韓國") return "";
  return buildNaverMapDirectionsUrl(from, to, state.value.transportMode);
}

const dayTimeSummary = computed(() => {
  // 頁首總計必須跟時間軸上看到的數字加得起來，同一份來源、同一口徑：
  // - 移動距離／分鐘：逐段加總 getSegmentBetween 顯示的 distanceKm／minutes
  //   （含即時路況實測路程），不再用另一套直線估算，否則總計永遠對不上各段。
  // - 空檔分鐘：逐段「到達 − 出發 − 移動」的差額加總，與段上寫的空檔同一筆帳。
  // - 景點停留：逐站加總卡片上的停留分鐘（delayedStops），排除純交通假站、
  //   首站機場入境與末站機場等飛機——標籤也明寫「景點停留」，不讓人自己猜。
  const places = currentDayPlaces.value;
  const stayMinutes = places.reduce((sum, p, idx) => {
    if (isTransitPlaceholderPlace(p)) return sum;
    if (isAirportPlace(p) && (idx === 0 || idx === places.length - 1)) return sum;
    return sum + (delayedStops.value[idx]?.stayMinutes ?? getStopStayMinutes(idx));
  }, 0);
  let travelMinutes = 0;
  let totalKm = 0;
  let gapMinutes = 0;
  for (let i = 0; i < places.length - 1; i++) {
    const seg = getSegmentBetween(i);
    if (!seg) continue;
    travelMinutes += seg.minutes || 0;
    totalKm += seg.distanceKm || 0;
    const depart = delayedStops.value[i]?.actualEndMin;
    const arrive = delayedStops.value[i + 1]?.actualStartMin;
    if (typeof depart === "number" && typeof arrive === "number") {
      gapMinutes += segmentTimeAccounting(depart, arrive, seg.minutes).gapMinutes;
    }
  }
  return {
    stayHours: (stayMinutes / 60).toFixed(1),
    travelMinutes,
    totalKm: Number(totalKm.toFixed(1)),
    gapMinutes,
  };
});

const cityNameMap: Record<Place["cityId"], string> = {
  busan: "釜山",
  seoul: "首爾",
  kansai: "京阪神",
  tokyo: "東京",
  okinawa: "沖繩",
  shikoku: "四國",
};

// 各城市在地早・午・晚餐快速推薦範本（可一鍵填入並自由修改）
const CITY_MEAL_SUGGESTIONS: Record<
  Place["cityId"],
  { breakfast: string; lunch: string; dinner: string }
> = {
  busan: {
    breakfast: "西面豬肉湯飯一條街",
    lunch: "札嘎其海鮮市場 / BIFF 廣場黑糖餅",
    dinner: "廣安里海景烤肉或海鮮鍋",
  },
  seoul: {
    breakfast: "明洞 ISAAC 吐司 / 廣藏市場綠豆餅",
    lunch: "景福宮周邊土俗村蔘雞湯",
    dinner: "弘大韓式烤肉 / 橋村炸雞",
  },
  kansai: {
    breakfast: "黑門市場海鮮早午餐 / 日式喫茶店",
    lunch: "京都清水坂湯豆腐或抹茶蕎麥麵",
    dinner: "道頓堀章魚燒・大阪燒・串炸",
  },
  tokyo: {
    breakfast: "築地場外市場海鮮丼與玉子燒",
    lunch: "淺草炸牛排 / 銀座拉麵名店",
    dinner: "新宿燒肉或居酒屋",
  },
  okinawa: {
    breakfast: "牧志市場豬肉蛋飯糰",
    lunch: "古宇利島蒜香蝦蝦飯",
    dinner: "國際通石垣牛燒肉 / 阿古豬涮涮鍋",
  },
  shikoku: {
    breakfast: "日式旅館早餐 / 高松早起烏龍麵",
    lunch: "琴平讃岐手打烏龍麵",
    dinner: "高松名物骨付鳥或道後溫泉會席",
  },
};

function isMealNode(place: Place): boolean {
  return place.id.startsWith("meal-");
}

const STOP_MEAL_OPTIONS: Array<{ value: StopMealTag | "auto"; label: string }> = [
  { value: "auto", label: "自動" },
  { value: "breakfast", label: "早餐" },
  { value: "lunch", label: "午餐" },
  { value: "tea", label: "下午茶" },
  { value: "dinner", label: "晚餐" },
  { value: "supper", label: "宵夜" },
  { value: "none", label: "無" },
];

function getMealTypeLabel(place: Place, idx?: number): string | null {
  const startMin = typeof idx === "number" ? delayedStops.value[idx]?.actualStartMin : undefined;
  const override = typeof idx === "number" ? currentDay.value?.stopMealOverrides?.[idx] : undefined;
  return inferStopMealLabel(place, startMin, override);
}

function getStopMealOverride(idx: number): StopMealTag | "auto" {
  return currentDay.value?.stopMealOverrides?.[idx] || "auto";
}

function setStopMealOverride(idx: number, val: StopMealTag | "auto") {
  if (isReadonly.value || !currentDay.value) return;
  if (!currentDay.value.stopMealOverrides) {
    currentDay.value.stopMealOverrides = {};
  }
  if (val === "auto") {
    delete currentDay.value.stopMealOverrides[idx];
  } else {
    currentDay.value.stopMealOverrides[idx] = val;
  }
}

// Funliday 風格：控制哪一個兩站之間的插入點正展開就地新增面板，以及要插入的節點類型
const openInsertAtIdx = ref<number | null>(null);
const inlineInsertKind = ref<"spot" | "breakfast" | "lunch" | "dinner" | "hotel">("spot");
// 切換編輯哪一項行前預訂資訊（機票 / 住宿 / 租車）
const showFlightEditor = ref(false);
const showHotelEditor = ref(false);
const showCarEditor = ref(false);

// 各城市 Trip.com 高分潤訂房、機票與租車導購連結（僅在「尚未填寫」該項目時才出現推薦）
const CITY_TRIP_HOTEL_URLS: Record<Place["cityId"], string> = {
  busan: "https://tw.trip.com/hotels/busan-hotels-list-252/",
  seoul: "https://tw.trip.com/hotels/seoul-hotels-list-234/",
  kansai: "https://tw.trip.com/hotels/osaka-hotels-list-219/",
  tokyo: "https://tw.trip.com/hotels/tokyo-hotels-list-228/",
  okinawa: "https://tw.trip.com/hotels/naha-hotels-list-240/",
  shikoku: "https://tw.trip.com/hotels/matsuyama-hotels-list-1071/",
};

const cityHotelAffiliateUrl = computed(() => {
  // 自訂目的地沒有內建釜山飯店清單，改連通用訂房搜尋
  if (state.value.customDestination?.trim()) {
    return buildAffiliateUrl(
      "Trip.com",
      "https://tw.trip.com/hotels/",
      "planner_hotel_custom",
    );
  }
  return buildAffiliateUrl(
    "Trip.com",
    CITY_TRIP_HOTEL_URLS[state.value.cityId] || "https://tw.trip.com/hotels/",
    `planner_hotel_${state.value.cityId}`,
  );
});

const cityFlightAffiliateUrl = computed(() =>
  buildAffiliateUrl(
    "Trip.com",
    "https://tw.trip.com/flights/",
    `planner_flight_${state.value.cityId}`,
  ),
);

const cityCarAffiliateUrl = computed(() =>
  buildAffiliateUrl(
    "Trip.com",
    "https://tw.trip.com/carhire/",
    `planner_car_${state.value.cityId}`,
  ),
);

// 大眾運輸模式下，自動對應各城市的機場快線／專車接送推薦
const CITY_AIRPORT_TRANSIT_OFFER: Record<
  Place["cityId"],
  { title: string; subtitle: string; url: string }
> = {
  busan: {
    title: "金海機場 ⇄ 市區專車接送 / 輕軌",
    subtitle: "紅眼班機或多人同行建議預約直達飯店專車",
    url: "https://tw.trip.com/airport-transfers/",
  },
  seoul: {
    title: "仁川機場 AREX 直達列車 / 機場接送",
    subtitle: "43 分鐘直達首爾站，或多人同行預約專車",
    url: "https://tw.trip.com/airport-transfers/",
  },
  kansai: {
    title: "關西機場南海電鐵 Rapi:t / HARUKA",
    subtitle: "34 分鐘直達難波，免現場排隊購票",
    url: "https://www.klook.com/zh-TW/activity/599-nankai-line-airport-express-osaka/",
  },
  tokyo: {
    title: "成田機場 Skyliner 特急 / 機場接送",
    subtitle: "36 分鐘直達上野，大件行李直達最省力",
    url: "https://www.klook.com/",
  },
  okinawa: {
    title: "那霸機場單軌電車 / 專車接送",
    subtitle: "不自駕可搭單軌進國際通，或預約觀光包車",
    url: "https://tw.trip.com/airport-transfers/",
  },
  shikoku: {
    title: "高松機場利木津巴士 / JR 四國周遊券",
    subtitle: "不自駕暢遊高松、琴平與道後溫泉必備",
    url: "https://www.kkday.com/zh-tw/product/22003",
  },
};

const cityAirportTransitUrl = computed(() => {
  const offer = CITY_AIRPORT_TRANSIT_OFFER[state.value.cityId];
  const provider = offer.url.includes("klook")
    ? "Klook"
    : offer.url.includes("kkday")
      ? "KKday"
      : "Trip.com";
  return buildAffiliateUrl(
    provider,
    offer.url,
    `planner_airport_transit_${state.value.cityId}`,
  );
});

function ensureFlightTime(field: "arrivalTime" | "departureTime", value: string) {
  if (isReadonly.value) return;
  if (!state.value.flight) state.value.flight = { arrivalTime: "", departureTime: "" };
  state.value.flight[field] = value;
}

function startEditFlight() {
  if (isReadonly.value) return;
  if (!state.value.flight) {
    state.value.flight = {
      outboundAirline: "",
      outboundFlightNo: "",
      outboundDepartTime: "",
      arrivalTime: "",
      returnFlightNo: "",
      departureTime: "",
      returnArrivalTime: "",
      baggageNote: "",
    };
  }
  showFlightEditor.value = true;
}

function clearFlight() {
  if (isReadonly.value) return;
  askConfirm(
    "清除航班資訊？",
    "你填的去程和回程航班會被清掉，時間軸上的航班也會消失。",
    "清除",
    () => {
      state.value.flight = undefined;
      showFlightEditor.value = false;
    },
  );
}

function startEditCarRental() {
  if (isReadonly.value) return;
  if (!state.value.carRental) {
    state.value.carRental = {
      company: "",
      pickupLocation: cityAirportPlace.value?.name || `${currentCityLabel.value}機場`,
      pickupTime: "11:30",
      returnTime: "14:00",
      note: "",
    };
    state.value.transportMode = "car";
  }
  showCarEditor.value = true;
}

function clearCarRental() {
  if (isReadonly.value) return;
  askConfirm(
    "清除租車資訊？",
    "你填的租車公司、取車和還車資訊會被清掉。",
    "清除",
    () => {
      state.value.carRental = undefined;
      showCarEditor.value = false;
    },
  );
}

// 整合多間飯店清單（自動相容舊版單一 hotel 欄位）
const allHotels = computed<HotelStayItem[]>(() => {
  if (state.value.hotels && state.value.hotels.length > 0) {
    return state.value.hotels;
  }
  if (state.value.hotel) {
    return [
      {
        id: state.value.hotel.id,
        place: state.value.hotel,
        checkInDay: 1,
        checkOutDay: Math.max(2, state.value.days.length),
        note: state.value.hotelNote,
      },
    ];
  }
  return [];
});

// 新增多間飯店時的暫存天數與備註
const newHotelCheckInDay = ref(1);
const newHotelCheckOutDay = ref(2);
const newHotelNote = ref("");

// 依目前切換的天數，找出「今晚下榻」與「今日退房」的飯店
const tonightHotel = computed<HotelStayItem | undefined>(() => {
  const d = currentDay.value?.dayNumber || 1;
  return (
    allHotels.value.find((h) => d >= h.checkInDay && d < h.checkOutDay) ||
    allHotels.value.find((h) => d === h.checkInDay) ||
    allHotels.value[0]
  );
});

function setTripHotel(place: Place) {
  if (isReadonly.value) return;
  if (!Array.isArray(state.value.hotels)) {
    state.value.hotels = [...allHotels.value];
  }
  const hotelPlace: Place = {
    ...place,
    id: `hotel-${state.value.cityId}-${Date.now().toString(36)}`,
    category: "住宿區域",
    stayMinutes: 45,
    openHours: "Check-in 15:00 / Check-out 11:00",
  };
  const checkIn = Math.max(1, Math.min(state.value.days.length, newHotelCheckInDay.value));
  const checkOut = Math.max(checkIn + 1, newHotelCheckOutDay.value);
  state.value.hotels.push({
    id: hotelPlace.id,
    place: hotelPlace,
    checkInDay: checkIn,
    checkOutDay: checkOut,
    note: newHotelNote.value.trim() || undefined,
  });
  state.value.hotel = undefined;
  state.value.hotelNote = undefined;
  newHotelNote.value = "";
  newHotelCheckInDay.value = Math.min(state.value.days.length, checkOut);
  newHotelCheckOutDay.value = Math.min(state.value.days.length + 1, checkOut + 1);
  showHotelEditor.value = false;
}

function removeHotelStay(stayId: string) {
  if (isReadonly.value) return;
  const stayName =
    allHotels.value.find((h) => h.id === stayId)?.place.name || "這間飯店";
  askConfirm(
    "移除這間飯店？",
    `「${stayName}」的住宿安排會從行程裡移除。`,
    "移除",
    () => doRemoveHotelStay(stayId),
  );
}

function doRemoveHotelStay(stayId: string) {
  if (isReadonly.value) return;
  if (state.value.hotels) {
    state.value.hotels = state.value.hotels.filter((h) => h.id !== stayId);
  }
  if (state.value.hotel?.id === stayId) {
    state.value.hotel = undefined;
    state.value.hotelNote = undefined;
  }
}

function addHotelToCurrentDay(position: "start" | "end", targetPlace?: Place) {
  const hotelToUse = targetPlace || tonightHotel.value?.place;
  if (isReadonly.value || !currentDay.value || !hotelToUse) return;
  if (position === "start") {
    currentDay.value.placeIds.unshift(hotelToUse.id);
  } else {
    currentDay.value.placeIds.push(hotelToUse.id);
  }
}

function isHotelNode(place: Place): boolean {
  return place.id.startsWith("hotel-") || place.category === "住宿區域";
}

// 在指定位置 insertIdx 插入早餐／午餐／晚餐節點
function insertMealAt(
  insertIdx: number,
  mealType: "breakfast" | "lunch" | "dinner",
) {
  if (isReadonly.value || !currentDay.value) return;

  const defaultStay = mealType === "breakfast" ? 60 : 75;
  const mealLabel =
    mealType === "breakfast" ? "早餐" : mealType === "lunch" ? "午餐" : "晚餐";
  const presetName =
    CITY_MEAL_SUGGESTIONS[state.value.cityId]?.[mealType] ||
    `${currentCityLabel.value}${mealLabel}`;

  const places = currentDayPlaces.value;
  const anchorPlace =
    places[Math.max(0, Math.min(places.length - 1, insertIdx - 1))] ||
    places[0] ||
    getPlacesByCity(state.value.cityId)[0];

  const mealPlace: Place = {
    id: `meal-${mealType}-${Date.now().toString(36)}`,
    name: presetName,
    cityId: state.value.cityId,
    cityName: currentCityLabel.value,
    country:
      resolveDestinationCountry(state.value.cityId, state.value.customDestination) ||
      state.value.customDestination?.trim() ||
      "", 
    category: "美食商圈",
    lat: anchorPlace?.lat || 0,
    lng: anchorPlace?.lng || 0,
    stayMinutes: defaultStay,
    openHours: `${mealLabel}用餐時段`,
    summary: "可直接修改餐廳名稱、上下拖曳調整順序或微調用餐時間。",
    estimatedCostTwd: mealType === "breakfast" ? 250 : 600,
    tags: ["美食", mealLabel],
  };

  if (!Array.isArray(state.value.customPlaces)) {
    state.value.customPlaces = [];
  }
  state.value.customPlaces.push(mealPlace);
  currentDay.value.placeIds.splice(insertIdx, 0, mealPlace.id);
  openInsertAtIdx.value = null;
}

// 在指定位置 insertIdx 直接插入從 Google Maps 風格搜尋框選取的景點、餐廳或住宿飯店
function insertPlaceAt(insertIdx: number, place: Place, isCustom: boolean) {
  if (isReadonly.value || !currentDay.value) return;

  const kind = inlineInsertKind.value;
  if (kind === "hotel") {
    const hotelPlace: Place = {
      ...place,
      id: `hotel-${state.value.cityId}-${Date.now().toString(36)}`,
      category: "住宿區域",
      stayMinutes: 45,
      openHours: "Check-in 15:00 / Check-out 11:00",
      tags: Array.from(new Set([...(place.tags || []), "住宿"])),
    };
    if (!state.value.hotel) {
      state.value.hotel = hotelPlace;
    }
    if (!Array.isArray(state.value.customPlaces)) {
      state.value.customPlaces = [];
    }
    state.value.customPlaces.push(hotelPlace);
    currentDay.value.placeIds.splice(insertIdx, 0, hotelPlace.id);
    openInsertAtIdx.value = null;
    inlineInsertKind.value = "spot";
    return;
  }

  if (kind !== "spot") {
    const mealLabel =
      kind === "breakfast" ? "早餐" : kind === "lunch" ? "午餐" : "晚餐";
    const mealTaggedPlace: Place = {
      ...place,
      id: `meal-${kind}-${Date.now().toString(36)}`,
      stayMinutes: kind === "breakfast" ? 60 : 75,
      tags: Array.from(new Set([...(place.tags || []), "美食", mealLabel])),
    };
    if (!Array.isArray(state.value.customPlaces)) {
      state.value.customPlaces = [];
    }
    state.value.customPlaces.push(mealTaggedPlace);
    currentDay.value.placeIds.splice(insertIdx, 0, mealTaggedPlace.id);
    openInsertAtIdx.value = null;
    inlineInsertKind.value = "spot";
    return;
  }

  const cloned = clonePlaceAsIndependentStop(place);
  const oldLen = currentDay.value.placeIds.length;
  currentDay.value.placeIds.splice(insertIdx, 0, cloned.id);
  const newOrderOldIndices: number[] = [];
  for (let i = 0; i < oldLen; i++) {
    if (i === insertIdx) newOrderOldIndices.push(-1);
    newOrderOldIndices.push(i);
  }
  if (insertIdx >= oldLen) newOrderOldIndices.push(-1);
  remapDayIndexMaps(currentDay.value, newOrderOldIndices);
  openInsertAtIdx.value = null;
}

function updateCustomPlaceName(placeId: string, nextName: string) {
  if (isReadonly.value || !state.value.customPlaces) return;
  const target = state.value.customPlaces.find((p) => p.id === placeId);
  if (target) target.name = nextName;
}

const currentCityLabel = computed(
  () => state.value.customDestination?.trim() || cityNameMap[state.value.cityId] || "當地",
);

const activePlaceCategory = ref<string>("all");

const cityPlaceCategories = computed(() => {
  // 自訂目的地沒有內建地點庫，不顯示釜山分類
  if (state.value.customDestination?.trim()) return ["all"];
  const cats = new Set(
    getPlacesByCity(state.value.cityId).map((p) => p.category),
  );
  return ["all", ...Array.from(cats)];
});

const availablePlaces = computed(() => {
  // 自訂目的地沒有內建地點庫：只顯示使用者自訂／地圖搜尋的地點，
  // 絕不把釜山景點混進紐西蘭等自訂行程
  if (state.value.customDestination?.trim()) return [];
  let cityPlaces = getPlacesByCity(state.value.cityId);
  if (activePlaceCategory.value !== "all") {
    cityPlaces = cityPlaces.filter(
      (p) => p.category === activePlaceCategory.value,
    );
  }
  const kw = searchQuery.value.trim();
  if (!kw) return cityPlaces;
  return cityPlaces.filter(
    (p) =>
      p.name.includes(kw) ||
      p.category.includes(kw) ||
      p.tags.some((t) => t.includes(kw)),
  );
});

// 清除指定索引位置上可能殘留的孤兒覆寫資料（防止新加入的站點意外吃到先前刪站殘留的名稱／備註／停留時間）
function clearStopMetadataAt(day: PlannerState["days"][number], idx: number) {
  if (day.stopNameOverrides && idx in day.stopNameOverrides) {
    delete day.stopNameOverrides[idx];
  }
  if (day.stopNotes && idx in day.stopNotes) {
    delete day.stopNotes[idx];
  }
  if (day.stayOverrides && idx in day.stayOverrides) {
    delete day.stayOverrides[idx];
  }
  if (day.stopStartOverrides && idx in day.stopStartOverrides) {
    delete day.stopStartOverrides[idx];
  }
  if (day.stopMealOverrides && idx in day.stopMealOverrides) {
    delete day.stopMealOverrides[idx];
  }
  if (day.tickets && idx in day.tickets) {
    delete day.tickets[idx];
  }
}

function addPlaceToCurrentDay(placeId: string) {
  if (isReadonly.value || !currentDay.value) return;
  const base = resolvePlaceById(placeId);
  if (!base) return;
  pushUndoSnapshot();
  const cloned = clonePlaceAsIndependentStop(base);
  const newIdx = currentDay.value.placeIds.length;
  clearStopMetadataAt(currentDay.value, newIdx);
  currentDay.value.placeIds.push(cloned.id);
  showActionToast(`已加入「${cloned.name}」至本日行程`, true);
}

function handleAutocompleteSelect(place: Place, _isCustom: boolean) {
  if (isReadonly.value || !currentDay.value) return;
  pushUndoSnapshot();
  const cloned = clonePlaceAsIndependentStop(place);
  const newIdx = currentDay.value.placeIds.length;
  clearStopMetadataAt(currentDay.value, newIdx);
  currentDay.value.placeIds.push(cloned.id);
  geocodeFeedback.value = `已加入「${cloned.name}」至本日行程！`;
  setTimeout(() => {
    geocodeFeedback.value = "";
  }, 3000);
}

// ── 從 IG 連結／攻略文字複製匯入口袋站點（UI 已抽離至 PlannerIgImportPanel.vue） ──
function handleImportIgCandidates(chosen: IgImportCandidate[]) {
  if (isReadonly.value || !currentDay.value || chosen.length === 0) return;

  pushUndoSnapshot();
  if (!Array.isArray(state.value.customPlaces)) {
    state.value.customPlaces = [];
  }
  const anchor = sidebarAnchorPlace.value;
  const cityLabel = currentCityLabel.value;
  const countryLabel = resolveDestinationCountry(state.value.cityId, state.value.customDestination);

  chosen.forEach((item, i) => {
    const placeId = `ig-${state.value.cityId}-${Date.now().toString(36)}-${i}`;
    const newPlace: Place = {
      id: placeId,
      name: item.name.trim(),
      cityId: state.value.cityId,
      cityName: cityLabel,
      country: countryLabel,
      category: "景點",
      lat: item.located && typeof item.lat === "number" ? item.lat : anchor?.lat || 35.1795,
      lng: item.located && typeof item.lng === "number" ? item.lng : anchor?.lng || 128.9382,
      stayMinutes: 75,
      openHours: "",
      summary: item.located
        ? `從 IG 靈感匯入：${item.displayAddress || item.name}`
        : "從 IG 靈感匯入（尚未定位，可補貼 Google Maps 連結取得精準路線）。",
      estimatedCostTwd: 500,
      tags: ["IG 匯入"],
    };
    state.value.customPlaces!.push(newPlace);
    const newIdx = currentDay.value!.placeIds.length;
    clearStopMetadataAt(currentDay.value!, newIdx);
    currentDay.value!.placeIds.push(placeId);

    const noteParts = [item.note?.trim(), item.sourceUrl?.trim()].filter(Boolean);
    if (noteParts.length > 0) {
      if (!currentDay.value!.stopNotes) currentDay.value!.stopNotes = {};
      currentDay.value!.stopNotes[newIdx] = noteParts.join(" · ");
    }
  });

  showActionToast(`已從 IG 靈感匯入 ${chosen.length} 個站點`, true);
}

// 取得當日最後一個非機場景點作為右側地點搜尋的距離參考點
const sidebarAnchorPlace = computed(() => {
  const nonAirports = currentDayPlaces.value.filter((p) => !isAirportPlace(p));
  return (
    nonAirports[nonAirports.length - 1] || currentDayPlaces.value[0] || null
  );
});

// 搜尋不到本地景點時，直接呼叫免費 /api/geocode 抓取真實經緯度並加入當日行程
const geocodingCustom = ref(false);
const geocodeFeedback = ref("");

async function searchAndAddCustomPlace() {
  const kw = searchQuery.value.trim();
  if (!kw || isReadonly.value || !currentDay.value) return;
  geocodingCustom.value = true;
  geocodeFeedback.value = "";
  try {
    const geo = await $fetch<{
      found: boolean;
      lat?: number;
      lng?: number;
      displayName?: string;
    }>("/api/geocode", {
      query: {
        q: kw,
        city: state.value.cityId,
        // 自訂目的地要把名稱傳給 geocode，否則搜尋會被鎖在釜山 viewbox 內
        ...(state.value.customDestination?.trim()
          ? { customCity: state.value.customDestination.trim() }
          : {}),
      },
    });

    if (geo?.found && typeof geo.lat === "number" && typeof geo.lng === "number") {
      const newPlace: Place = {
        id: `custom-${state.value.cityId}-${Date.now().toString(36)}`,
        name: kw,
        cityId: state.value.cityId,
        cityName: currentCityLabel.value,
        country:
          resolveDestinationCountry(state.value.cityId, state.value.customDestination) ||
          state.value.customDestination?.trim() ||
          "", 
        category: "景點",
        lat: geo.lat,
        lng: geo.lng,
        stayMinutes: 90,
        openHours: "",
        summary: `已定位：${geo.displayName?.split(",").slice(0, 2).join(" ") || kw}`,
        estimatedCostTwd: 500,
        tags: ["自訂", "必去"],
      };
      if (!Array.isArray(state.value.customPlaces)) {
        state.value.customPlaces = [];
      }
      state.value.customPlaces.push(newPlace);
      currentDay.value.placeIds.push(newPlace.id);
      searchQuery.value = "";
      geocodeFeedback.value = `已真實定位「${kw}」並加入本日行程！`;
    } else {
      geocodeFeedback.value = `找不到「${kw}」的精準座標，建議改輸入完整地標或英文名再試。`;
    }
  } catch {
    geocodeFeedback.value = "定位服務暫時無回應，請稍後再試。";
  } finally {
    geocodingCustom.value = false;
  }
}

// 取得目前城市機場，方便於最後一天一鍵補回返程機場；
// 自訂目的地沒有內建機場，回傳 null，絕不補回釜山金海機場
const cityAirportPlace = computed(() => {
  if (state.value.customDestination?.trim()) return undefined;
  return getPlacesByCity(state.value.cityId).find((p) => isAirportPlace(p));
});

const isLastDayMissingAirport = computed(() => {
  if (!cityAirportPlace.value) return false;
  const isLastDay = activeDayIndex.value === state.value.days.length - 1;
  if (!isLastDay) return false;
  const lastPlace = currentDayPlaces.value[currentDayPlaces.value.length - 1];
  return !isAirportPlace(lastPlace);
});

function appendReturnAirport() {
  if (isReadonly.value || !cityAirportPlace.value || !currentDay.value) return;
  pushUndoSnapshot();
  const cloned = clonePlaceAsIndependentStop(cityAirportPlace.value);
  const newIdx = currentDay.value.placeIds.length;
  clearStopMetadataAt(currentDay.value, newIdx);
  currentDay.value.placeIds.push(cloned.id);
}

// 刪除、上移／下移或拖曳站點時，同步重映所有以站點索引為鍵的附屬欄位，避免自訂名稱／備註／停留時間錯位
function remapDayIndexMaps(
  day: PlannerState["days"][number],
  newOrderOldIndices: number[],
) {
  const remap = <T>(rec?: Record<number, T>): Record<number, T> | undefined => {
    if (!rec) return undefined;
    const next: Record<number, T> = {};
    newOrderOldIndices.forEach((oldIdx, newIdx) => {
      if (oldIdx >= 0 && rec[oldIdx] !== undefined) {
        next[newIdx] = rec[oldIdx];
      }
    });
    return Object.keys(next).length > 0 ? next : undefined;
  };
  day.stopNameOverrides = remap(day.stopNameOverrides);
  day.stopNotes = remap(day.stopNotes);
  day.stayOverrides = remap(day.stayOverrides);
  day.stopStartOverrides = remap(day.stopStartOverrides);
  day.stopMealOverrides = remap(day.stopMealOverrides);
  day.tickets = remap(day.tickets);
}

function removePlaceAt(index: number) {
  if (isReadonly.value || !currentDay.value) return;
  const place = currentDayPlaces.value[index];
  const removedName = place ? getStopDisplayName(place, index) : "這一站";
  askConfirm(
    `移除「${removedName}」？`,
    `「${removedName}」會從這天的行程移除，後面的時間會自動往前接。`,
    "移除",
    () => doRemovePlaceAt(index),
  );
}

function doRemovePlaceAt(index: number) {
  if (isReadonly.value || !currentDay.value) return;
  const place = currentDayPlaces.value[index];
  const removedName = place ? getStopDisplayName(place, index) : "這一站";
  const oldLen = currentDay.value.placeIds.length;
  pushUndoSnapshot();
  currentDay.value.placeIds.splice(index, 1);
  const remainingOldIndices = Array.from({ length: oldLen }, (_, i) => i).filter(
    (i) => i !== index,
  );
  remapDayIndexMaps(currentDay.value, remainingOldIndices);
  if (expandedStopIdx.value === index) {
    expandedStopIdx.value = null;
  } else if (expandedStopIdx.value !== null && expandedStopIdx.value > index) {
    expandedStopIdx.value -= 1;
  }
  showActionToast(`已移除「${removedName}」`, true);
}

function movePlace(index: number, direction: -1 | 1) {
  if (isReadonly.value || !currentDay.value) return;
  const target = index + direction;
  const oldLen = currentDay.value.placeIds.length;
  if (target < 0 || target >= oldLen) return;
  pushUndoSnapshot();
  const list = currentDay.value.placeIds;
  const [moved] = list.splice(index, 1);
  list.splice(target, 0, moved);
  const oldIndices = Array.from({ length: oldLen }, (_, i) => i);
  const [movedIdx] = oldIndices.splice(index, 1);
  oldIndices.splice(target, 0, movedIdx);
  remapDayIndexMaps(currentDay.value, oldIndices);
  if (expandedStopIdx.value === index) {
    expandedStopIdx.value = target;
  } else if (expandedStopIdx.value === target) {
    expandedStopIdx.value = index;
  }
  showActionToast(`已調整順序 · 順路程度 ${efficiency.value.score} 分`, true);
}

const dragOverIndex = ref<number | null>(null);
const dragOverPosition = ref<"before" | "after">("before");

function onDragStart(index: number, e?: DragEvent) {
  if (isReadonly.value || expandedStopIdx.value === index || relocatePanelIdx.value === index) {
    e?.preventDefault();
    return;
  }
  draggingIndex.value = index;
  if (e?.dataTransfer) {
    e.dataTransfer.effectAllowed = "move";
    try {
      e.dataTransfer.setData("text/plain", String(index));
    } catch {
      // 忽略部分瀏覽器限制
    }
  }
}

function onDragOver(index: number, e: DragEvent) {
  if (isReadonly.value || draggingIndex.value === null) return;
  if (draggingIndex.value === index) {
    dragOverIndex.value = null;
    return;
  }
  const el = e.currentTarget as HTMLElement | null;
  if (el) {
    const rect = el.getBoundingClientRect();
    dragOverPosition.value = e.clientY - rect.top < rect.height / 2 ? "before" : "after";
  }
  dragOverIndex.value = index;
  if (e.dataTransfer) {
    e.dataTransfer.dropEffect = "move";
  }
}

function onDragEnd() {
  draggingIndex.value = null;
  dragOverIndex.value = null;
}

function onDrop(targetIndex: number) {
  if (isReadonly.value || draggingIndex.value === null || !currentDay.value) {
    onDragEnd();
    return;
  }
  const fromIndex = draggingIndex.value;
  let insertIndex = dragOverPosition.value === "after" ? targetIndex + 1 : targetIndex;
  if (fromIndex < insertIndex) {
    insertIndex -= 1;
  }
  if (fromIndex !== insertIndex) {
    const oldLen = currentDay.value.placeIds.length;
    pushUndoSnapshot();
    const list = currentDay.value.placeIds;
    const [moved] = list.splice(fromIndex, 1);
    list.splice(insertIndex, 0, moved);
    const oldIndices = Array.from({ length: oldLen }, (_, i) => i);
    const [movedIdx] = oldIndices.splice(fromIndex, 1);
    oldIndices.splice(insertIndex, 0, movedIdx);
    remapDayIndexMaps(currentDay.value, oldIndices);
    showActionToast(`已調整順序 · 順路程度 ${efficiency.value.score} 分`, true);
  }
  onDragEnd();
}

function addDay() {
  if (isReadonly.value) return;
  pushUndoSnapshot();
  const nextNum = state.value.days.length + 1;
  state.value.days.push({
    dayNumber: nextNum,
    title: `第 ${nextNum} 天探索路線`,
    placeIds: [],
  });
  activeDayIndex.value = state.value.days.length - 1;
  scrollStep3Top();
}

function duplicateCurrentDay() {
  if (isReadonly.value || !currentDay.value) return;
  pushUndoSnapshot();
  const src = currentDay.value;
  const nextNum = state.value.days.length + 1;
  // 複製整天時每站皆建立獨立複本，避免日後修改其中一天影響另一天
  const clonedIds = src.placeIds.map((pid) => {
    const base = resolvePlaceById(pid);
    return base ? clonePlaceAsIndependentStop(base).id : pid;
  });
  state.value.days.push({
    dayNumber: nextNum,
    title: `第 ${nextNum} 天（複製自 D${src.dayNumber}）`,
    placeIds: clonedIds,
    stayOverrides: src.stayOverrides ? { ...src.stayOverrides } : undefined,
    passIds: src.passIds ? [...src.passIds] : undefined,
    segmentPasses: src.segmentPasses ? { ...src.segmentPasses } : undefined,
  });
  activeDayIndex.value = state.value.days.length - 1;
  showActionToast(`已複製 D${src.dayNumber} 到 D${nextNum}`, true);
}

function switchCity(cityId: Place["cityId"]) {
  if (isReadonly.value) return;
  state.value.cityId = cityId;
  state.value.customDestination = undefined;
  showCustomDestinationInput.value = false;
}

const showCustomDestinationInput = ref(false);
const isCustomDestination = computed(
  () => showCustomDestinationInput.value || Boolean(state.value.customDestination?.trim()),
);

function enableCustomDestination() {
  if (isReadonly.value) return;
  showCustomDestinationInput.value = true;
  if (!state.value.customDestination) {
    state.value.customDestination = "";
  }
}

async function handleShareReadonly() {
  showShareCollabModal.value = true;
  copiedLinkType.value = "";
  trackEvent("click_share_link", {
    city: state.value.cityId,
    days_count: state.value.days.length,
  });
  await ensureCloudTrip();
}

async function copyCloudLink(type: "trip" | "collab") {
  const url = type === "trip" ? tripGuideShareUrl.value : collabEditShareUrl.value;
  if (!url) return;
  if (import.meta.client && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(url);
      copiedLinkType.value = type;
      setTimeout(() => {
        if (copiedLinkType.value === type) copiedLinkType.value = "";
      }, 3000);
    } catch {
      // 忽略剪貼簿權限錯誤
    }
  }
}

async function handleOpenTripGuide() {
  if (import.meta.client) {
    const storageId = cloudTripId.value || plannerId.value;
    try {
      localStorage.setItem(`tripfly_planner_v2_${storageId}`, JSON.stringify(state.value));
    } catch {
      // 忽略本機儲存限制
    }
  }
  await ensureCloudTrip();
  const targetId = cloudTripId.value || plannerId.value;
  router.push(`/trip/${targetId}`);
}

function handleForkReadonly() {
  const token = encodePlannerSharePayload(state.value);
  router.push(`/planner/fork-${Date.now().toString(36)}?data=${token}`);
}

// 依目前工作台所選城市，自動帶出適用的交通套票清單（支援全部 6 大城市）。
// 自訂目的地沒有內建套票庫，回傳空陣列，絕不顯示釜山套票。
const cityRecommendedPasses = computed<ItineraryPassItem[]>(() => {
  return getRecommendedPassesFor(state.value.cityId, state.value.customDestination);
});

// 自訂目的地解析結果（時區／機場／國家），供 Step 1 顯示與登機證使用
const customDestinationInfo = computed(() => {
  const raw = state.value.customDestination?.trim() || "";
  if (!raw) return null;
  const profile = resolveDestinationProfile(raw);
  const tz = getDestinationTimezoneInfo(
    state.value.cityId,
    raw,
    state.value.startDate ? new Date(`${state.value.startDate}T12:00:00`) : new Date(),
  );
  const airport = resolveDestinationAirport(state.value.cityId, raw);
  return { raw, profile, tz, airport };
});

// 路段級套票直接標記（唯一資料源：左側移動線、上方摘要條、右側套票卡 100% 同步）
const openSegmentPickerIdx = ref<number | null>(null);

function getSegmentPass(index: number): ItineraryPassItem | undefined {
  const passId = currentDay.value?.segmentPasses?.[index];
  if (!passId) return undefined;
  return cityRecommendedPasses.value.find((p) => p.id === passId);
}

function setSegmentPass(index: number, passId: string | null) {
  if (isReadonly.value || !currentDay.value) return;
  if (!currentDay.value.segmentPasses) {
    currentDay.value.segmentPasses = {};
  }
  if (!passId) {
    delete currentDay.value.segmentPasses[index];
  } else {
    currentDay.value.segmentPasses[index] = passId;
  }
  openSegmentPickerIdx.value = null;
}

// 計算某張套票在當日已標記的移動段數
function getPassUsedSegmentCount(passId: string): number {
  const segMap = currentDay.value?.segmentPasses || {};
  return Object.values(segMap).filter((id) => id === passId).length;
}

// 當日所有已標記使用的套票（由各移動段自動彙總去重）
const currentDayPasses = computed<ItineraryPassItem[]>(() => {
  const idSet = new Set<string>(
    Object.values(currentDay.value?.segmentPasses || {}).filter(Boolean),
  );
  // 相容舊資料 passIds
  (currentDay.value?.passIds || []).forEach((id) => idSet.add(id));
  return cityRecommendedPasses.value.filter((p) => idSet.has(p.id));
});

function getDayPassCount(day: PlannerState["days"][number]): number {
  const idSet = new Set<string>(day.passIds || []);
  Object.values(day.segmentPasses || {}).forEach((id) => {
    if (id) idSet.add(id);
  });
  return idSet.size;
}

function isPassMarkedOnCurrentDay(passId: string): boolean {
  return (
    getPassUsedSegmentCount(passId) > 0 ||
    Boolean(currentDay.value?.passIds?.includes(passId))
  );
}

// 從右側卡片點擊：若尚未套用，直接套用到當日所有移動段；若已套用，則一次移除當日此套票
function togglePassOnCurrentDay(passId: string) {
  if (isReadonly.value || !currentDay.value) return;
  if (!currentDay.value.segmentPasses) {
    currentDay.value.segmentPasses = {};
  }

  if (isPassMarkedOnCurrentDay(passId)) {
    // 移除當日所有路段與舊 passIds 中的此套票
    Object.keys(currentDay.value.segmentPasses).forEach((key) => {
      const idx = Number(key);
      if (currentDay.value?.segmentPasses?.[idx] === passId) {
        delete currentDay.value.segmentPasses[idx];
      }
    });
    if (currentDay.value.passIds) {
      currentDay.value.passIds = currentDay.value.passIds.filter(
        (id) => id !== passId,
      );
    }
    return;
  }

  // 套用到當日所有移動段（至少有 2 個景點時）
  const segCount = Math.max(0, currentDayPlaces.value.length - 1);
  if (segCount > 0) {
    for (let i = 0; i < segCount; i++) {
      currentDay.value.segmentPasses[i] = passId;
    }
  } else {
    if (!Array.isArray(currentDay.value.passIds)) {
      currentDay.value.passIds = [];
    }
    currentDay.value.passIds.push(passId);
  }
}

function getPlannerPassUrl(pass: ItineraryPassItem) {
  return buildTicketSearchUrl(
    pass.provider,
    pass.name,
    `planner_${state.value.cityId}`,
  );
}

const transitApiConfigured = ref(true);
let transitFetchTimer: ReturnType<typeof setTimeout> | null = null;

async function fetchLiveTransitForCurrentDay() {
  if (!import.meta.client || !transitApiConfigured.value) return;
  const list = currentDayPlaces.value;
  if (list.length < 2) return;

  // 每段用它實際生效的方式查即時路況：使用者單段覆寫優先，沒覆寫才跟隨全天；
  // 步行段不查。API 一次只吃一種 mode，所以依 mode 分組送。
  const pendingByMode: Record<
    "transit" | "car",
    Array<{ key: string; fromLat: number; fromLng: number; toLat: number; toLng: number }>
  > = { transit: [], car: [] };

  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i];
    const b = list[i + 1];
    if (!a || !b) continue;
    if (Math.abs(a.lat - b.lat) < 0.0001 && Math.abs(a.lng - b.lng) < 0.0001) continue;
    const segOv = currentDay.value?.segmentOverrides?.[i];
    if (segOv?.mode === "walk") continue;
    const mode: "transit" | "car" =
      segOv?.mode === "car" ? "car" : segOv?.mode === "transit" ? "transit" : state.value.transportMode;
    const key = buildLiveSegmentKey(a, b, mode);
    if (liveTransitMap.value[key]) continue;
    pendingByMode[mode].push({ key, fromLat: a.lat, fromLng: a.lng, toLat: b.lat, toLng: b.lng });
  }

  for (const mode of ["transit", "car"] as const) {
    const pending = pendingByMode[mode];
    if (pending.length === 0) continue;
    try {
      const res = await $fetch<{
        configured: boolean;
        results?: Record<string, LiveTransitResult>;
      }>("/api/transit-route", {
        method: "POST",
        body: { mode, segments: pending },
      });
      if (res && res.configured === false) {
        transitApiConfigured.value = false;
        return;
      }
      if (res?.results) {
        liveTransitMap.value = { ...liveTransitMap.value, ...res.results };
      }
    } catch {
      // 靜默降級回內建實測表與估算
    }
  }
}

watch(
  [
    () => currentDayPlaces.value.map((p) => `${p.id}:${p.lat.toFixed(4)},${p.lng.toFixed(4)}`).join("|"),
    () => state.value.transportMode,
    () => JSON.stringify(currentDay.value?.segmentOverrides || {}),
  ],
  () => {
    if (!import.meta.client || !transitApiConfigured.value) return;
    if (transitFetchTimer) clearTimeout(transitFetchTimer);
    transitFetchTimer = setTimeout(() => {
      void fetchLiveTransitForCurrentDay();
    }, 500);
  },
  { immediate: true },
);

function getSegmentBetween(index: number) {
  if (index >= currentDayPlaces.value.length - 1) return null;
  const from = currentDayPlaces.value[index];
  const to = currentDayPlaces.value[index + 1];
  const segOv = currentDay.value?.segmentOverrides?.[index];
  const effectiveMode: "transit" | "car" =
    segOv?.mode === "car"
      ? "car"
      : segOv?.mode === "transit"
        ? "transit"
        : state.value.transportMode;

  const base = estimateTravelMinutes(from, to, effectiveMode);
  const segKey = buildLiveSegmentKey(from, to, effectiveMode);
  const live = segOv?.mode === "walk" ? undefined : liveTransitMap.value[segKey];

  // 時間軸採用穩定基準分鐘（或使用者手動覆寫），即時路況分鐘另外顯示並提供一鍵套用，避免背景 API 回來把整天時間推跑
  let modeLabel = live ? live.summaryLabel : base.modeLabel;
  let minutes = base.minutes;
  const distanceKm = live && live.distanceKm > 0 ? live.distanceKm : base.distanceKm;

  if (segOv?.mode === "walk") {
    modeLabel = "步行";
    // distanceKm 已是路程（直線 × 1.35；即時路況回傳時是實測路程），不再另乘迂迴係數
    minutes = Math.max(3, Math.round((Math.max(0.2, distanceKm) / 4.2) * 60));
  } else if (segOv?.mode === "car" && !live) {
    modeLabel = "計程車 / 自駕";
  } else if (segOv?.mode === "transit" && !live) {
    modeLabel = base.isVerified ? base.modeLabel : "地鐵 / 大眾運輸";
  }

  if (typeof segOv?.minutes === "number" && segOv.minutes >= 0) {
    const sane = sanitizeSegmentMinutes(segOv.minutes, distanceKm, segOv.mode || effectiveMode);
    minutes = sane.minutes;
    if (sane.corrected) modeLabel = `${modeLabel}（距離異常，時間待確認）`;
  }

  const liveMinutes = live?.minutes;
  // 即時路況比原本排的多／少幾分鐘（正數＝要更久，負數＝更快，0＝一樣）
  const liveDiffMinutes =
    typeof liveMinutes === "number" ? liveMinutes - minutes : undefined;
  // 今天的路況對未來日期（例如 12/17 早上出發）沒有意義：不是行程當天就
  // 不跳警告、不提供套用，只保留車資當參考。沒填出發日期時也視為非當天。
  const showLiveDiff =
    isCurrentDayToday.value &&
    typeof liveDiffMinutes === "number" &&
    liveDiffMinutes !== 0 &&
    typeof segOv?.minutes !== "number" &&
    Math.abs(liveDiffMinutes) >= 5;

  // 主線只放短方式名（例如「計程車 / 自駕」）；即時路況括號裡的車資等細節
  // 拆到 liveDetail，放第二行小字，主線才不會被車資塞爆看不清出發→到達時間
  const parenMatch = modeLabel.match(/（([^）]*)）/);
  const modeShort = parenMatch ? modeLabel.slice(0, parenMatch.index).trim() : modeLabel;
  const rawLiveDetail = live && parenMatch ? parenMatch[1] : undefined;
  const liveDetail =
    rawLiveDetail && !isCurrentDayToday.value
      ? rawLiveDetail === "即時路況"
        ? undefined
        : rawLiveDetail.replace("即時路況・", "車資參考：")
      : rawLiveDetail;
  // 車資只留金額當行尾小字（例如「約 ₩25,000」），不把整串即時路況文字塞進主線
  const fareMatch = liveDetail?.match(/₩\s?[\d,]+/);
  const fareText = fareMatch ? `約 ${fareMatch[0].replace(/\s/g, "")}` : undefined;

  const gapMinutes = currentDayTimeline.value[index + 1]?.gapMinutesBefore || 0;
  // 目前實際顯示的方式（給段上選擇器標示用）：覆寫優先，其次看顯示標籤，最後跟隨全天
  const displayMode: "walk" | "transit" | "car" =
    segOv?.mode ||
    (modeShort.startsWith("步行")
      ? "walk"
      : modeShort.includes("計程車") || modeShort.includes("自駕")
        ? "car"
        : effectiveMode);

  return {
    ...base,
    distanceKm,
    minutes,
    liveMinutes,
    liveDiffMinutes,
    showLiveDiff,
    modeLabel,
    modeShort,
    displayMode,
    overrideMode: segOv?.mode,
    liveDetail,
    fareText,
    isVerified: Boolean(live) || typeof segOv?.minutes === "number" || base.isVerified,
    isCapped: false,
    liveSteps: live?.steps || ([] as LiveTransitStep[]),
    liveProvider: live?.provider as LiveTransitResult["provider"] | undefined,
    gapMinutes,
    // 白話句：從哪站搭什麼到哪站（分鐘／公里主線已顯示，不重複）；
    // 即時路線已寫明上車站→下車站時不另外加一行，避免重複
    plainText:
      live && /下車/.test(modeLabel)
        ? ""
        : describeSegmentPlain({
            fromName: from.name,
            toName: to.name,
            modeLabel: modeShort,
            includeTotals: false,
          }),
    bufferLabel: segOv?.bufferLabel,
    hasOverride: Boolean(segOv && Object.keys(segOv).length > 0),
  };
}

// ── 已購票 / 預約票券與購買網址管理 ──
const editingTicketIdx = ref<number | null>(null);

watch(activeDayIndex, () => {
  editingTicketIdx.value = null;
});

function normalizeTicketUrl(raw?: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(candidate);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    return u.toString();
  } catch {
    return "";
  }
}

function getStopTicket(index: number): PlaceTicketInfo | undefined {
  return currentDay.value?.tickets?.[index];
}

function toggleStopTicketEditor(index: number) {
  if (isReadonly.value || !currentDay.value) return;
  if (editingTicketIdx.value === index) {
    editingTicketIdx.value = null;
    return;
  }
  if (!currentDay.value.tickets) {
    currentDay.value.tickets = {};
  }
  if (!currentDay.value.tickets[index]) {
    currentDay.value.tickets[index] = {
      purchased: true,
      entryTime: "",
      note: "",
      ticketUrl: "",
    };
  }
  editingTicketIdx.value = index;
}

function updateStopTicket(index: number, patch: Partial<PlaceTicketInfo>) {
  if (isReadonly.value || !currentDay.value) return;
  if (!currentDay.value.tickets) {
    currentDay.value.tickets = {};
  }
  const prev = currentDay.value.tickets[index] || { purchased: true };
  currentDay.value.tickets[index] = {
    ...prev,
    ...patch,
  };
}

function clearStopTicket(index: number) {
  if (isReadonly.value || !currentDay.value?.tickets) return;
  delete currentDay.value.tickets[index];
  if (editingTicketIdx.value === index) {
    editingTicketIdx.value = null;
  }
}

// ── 交通套票「我已購買」與憑證網址管理 ──
function isPassOwned(passId: string): boolean {
  return Boolean(state.value.ownedPassIds?.includes(passId));
}

function togglePassOwned(passId: string) {
  if (isReadonly.value) return;
  const list = state.value.ownedPassIds || [];
  if (list.includes(passId)) {
    state.value.ownedPassIds = list.filter((id) => id !== passId);
  } else {
    state.value.ownedPassIds = [...list, passId];
  }
}

function getOwnedPassLink(passId: string): string {
  return state.value.ownedPassLinks?.[passId] || "";
}

function updateOwnedPassLink(passId: string, url: string) {
  if (isReadonly.value) return;
  if (!state.value.ownedPassLinks) {
    state.value.ownedPassLinks = {};
  }
  state.value.ownedPassLinks[passId] = url;
}

// 彙整整趟已購門票與已持有交通套票（顯示於頂部隨身票券夾）
const ownedTicketsSummary = computed(() => {
  const items: Array<{
    key: string;
    kind: "place" | "pass";
    dayNumber?: number;
    title: string;
    entryTime?: string;
    note?: string;
    ticketUrl?: string;
  }> = [];

  (state.value.ownedPassIds || []).forEach((passId) => {
    const pass = cityRecommendedPasses.value.find((p) => p.id === passId);
    if (pass) {
      items.push({
        key: `pass-${passId}`,
        kind: "pass",
        title: pass.name.split("（")[0],
        note: pass.useDays,
        ticketUrl: normalizeTicketUrl(state.value.ownedPassLinks?.[passId]),
      });
    }
  });

  state.value.days.forEach((day) => {
    if (!day.tickets) return;
    Object.entries(day.tickets).forEach(([idxStr, ticket]) => {
      if (!ticket?.purchased) return;
      const placeId = day.placeIds[Number(idxStr)];
      const place = placeId ? resolvePlaceById(placeId) : undefined;
      if (!place) return;
      items.push({
        key: `d${day.dayNumber}-${idxStr}`,
        kind: "place",
        dayNumber: day.dayNumber,
        title: place.name,
        entryTime: ticket.entryTime,
        note: ticket.note,
        ticketUrl: normalizeTicketUrl(ticket.ticketUrl),
      });
    });
  });

  return items;
});

// ── 雙模式切換：行前規劃（planning）vs. 出發後旅途模式（ontrip） ──
const workbenchMode = ref<"planning" | "ontrip">("planning");

// ── 功能①②③ 連動核心：當地即時時間、時間滑桿預覽、延誤順延與固定行程鎖定（存入 localStorage） ──
const destNowTick = ref(Date.now());
let destNowTimer: ReturnType<typeof setInterval> | null = null;

const previewTimeMinutes = ref<number | null>(null);

const delayStorageKey = computed(
  () => `tripfly_delay_${state.value.id}_d${currentDay.value?.dayNumber || 1}`,
);

function syncDelayStateFromStorage() {
  const saved = loadDelayStateFromStorage(delayStorageKey.value);
  lockedStopIndices.value = saved.lockedIndices;
  manualStopDelays.value = saved.manualDelays;
}

function persistDelayState() {
  saveDelayStateToStorage(delayStorageKey.value, {
    lockedIndices: lockedStopIndices.value,
    manualDelays: manualStopDelays.value,
  });
}

onMounted(() => {
  syncDelayStateFromStorage();
  if (import.meta.client) {
    destNowTimer = setInterval(() => {
      destNowTick.value = Date.now();
    }, 30000);
  }
});

onBeforeUnmount(() => {
  if (destNowTimer) clearInterval(destNowTimer);
  if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
  if (actionToastTimer) clearTimeout(actionToastTimer);
  if (import.meta.client) {
    window.removeEventListener("keydown", handleGlobalUndoKeydown);
  }
});

watch(delayStorageKey, () => {
  previewTimeMinutes.value = null;
  syncDelayStateFromStorage();
});

const destinationNow = computed(() => {
  // 依賴 destNowTick 讓當地時間每 30 秒自動刷新；
  // 自訂目的地（例如紐西蘭）用解析出的 IANA 時區，絕不沿用釜山 UTC+9
  void destNowTick.value;
  return getDestinationNow(state.value.cityId, undefined, state.value.customDestination);
});

const activeJourneyMinutes = computed(() =>
  previewTimeMinutes.value !== null
    ? previewTimeMinutes.value
    : destinationNow.value.minutes,
);

const journeyContext = computed(() =>
  resolveJourneyDateContext({
    startDate: state.value.startDate,
    dayNumber: currentDay.value?.dayNumber || 1,
    totalDays: state.value.days.length || 1,
    todayDateStr: destinationNow.value.dateStr,
  }),
);

// 這一天是不是目的地當地的今天：即時路況警告只在當天成立。
// 沒填出發日期 → 無法證明是今天，一律不跳即時路況警告。
const isCurrentDayToday = computed(() => {
  const dayDate = tripDayDateString(
    state.value.startDate,
    currentDay.value?.dayNumber || 1,
  );
  return Boolean(dayDate) && dayDate === destinationNow.value.dateStr;
});

// 站間時間帳（預設畫面就要交代清楚，不藏在調整面板裡）：
// 上下站卡片已寫了離開／抵達時間，連接線不重複那兩個時間；
// 主線只寫「方式 · 移動分鐘」，這裡只補主線沒寫的差額：
// 有空檔就明寫空檔幾分鐘（移動＋空檔＝離開到抵達），移動比可用時間長就明寫會晚到。
function getSegmentAccounting(index: number) {
  const seg = getSegmentBetween(index);
  const depart = delayedStops.value[index]?.actualEndMin;
  const arrive = delayedStops.value[index + 1]?.actualStartMin;
  if (!seg || typeof depart !== "number" || typeof arrive !== "number") {
    return null;
  }
  const { gapMinutes, overlapMinutes } = segmentTimeAccounting(
    depart,
    arrive,
    seg.minutes,
  );
  const distanceText = seg.liveProvider ? `路程 ${seg.distanceKm.toFixed(1)} 公里（即時路況）` : `路程約 ${seg.distanceKm.toFixed(1)} 公里`;
  let suffix = "";
  if (overlapMinutes > 0) {
    suffix = `，照這樣排會晚到 ${overlapMinutes} 分鐘`;
  } else if (gapMinutes > 0) {
    suffix = `，中間空出 ${gapMinutes} 分鐘`;
  }
  return { gapMinutes, overlapMinutes, suffix, distanceText };
}

const delayedStops = computed(() => {
  const baseStops = buildBaseStopsFromTimeline(
    currentDayPlaces.value,
    currentDayTimeline.value,
    state.value.transportMode,
  );
  return computeDelayedSchedule(
    baseStops,
    new Set(lockedStopIndices.value),
    manualStopDelays.value,
  );
});

const hasAnyDayDelay = computed(() =>
  delayedStops.value.some((s) => s.delayAddedMin > 0 || s.manualDelayMin > 0),
);

// 回程機場等待只在最後一站講一次（僅最後一天、末站是機場時）：
// 以「抵達機場」（末站開始）到起飛的總時長為準，不再切成停留 90 分＋等待 152 分兩段。
const lastAirportWait = computed(() => {
  if (!state.value.flight?.departureTime) return null;
  const dayNum = currentDay.value?.dayNumber || 1;
  if (dayNum !== state.value.days.length) return null;
  const last = delayedStops.value[delayedStops.value.length - 1];
  if (!last || !isAirportPlace(last.place)) return null;
  return airportWaitSummary(last.actualStartMin, state.value.flight.departureTime);
});

// 航班併入當日時間序：第 1 天去程在站點之前、最後一天回程在站點之後，
// 不編號、不算站數，也不跟機場站重複（機場站是入境／等飛機，航班是飛行本身）
const currentFlightEvents = computed(() =>
  flightEventsForDay(
    state.value.flight,
    currentDay.value?.dayNumber || 1,
    state.value.days.length,
    currentCityLabel.value,
  ),
);
const outboundFlightEvent = computed(() =>
  currentFlightEvents.value.find((e) => e.kind === "outbound"),
);
const returnFlightEvent = computed(() =>
  currentFlightEvents.value.find((e) => e.kind === "return"),
);

function toggleStopLock(index: number) {
  if (isReadonly.value) return;
  const stopName = currentDayPlaces.value[index]
    ? getStopDisplayName(currentDayPlaces.value[index], index)
    : "此站";
  if (lockedStopIndices.value.includes(index)) {
    lockedStopIndices.value = lockedStopIndices.value.filter((i) => i !== index);
    showActionToast(`已解除鎖定「${stopName}」`, false);
  } else {
    lockedStopIndices.value = [...lockedStopIndices.value, index];
    // 鎖定後移除該站的手動延誤，維持原訂時間
    if (manualStopDelays.value[index]) {
      const next = { ...manualStopDelays.value };
      delete next[index];
      manualStopDelays.value = next;
    }
    showActionToast(`已鎖定「${stopName}」，順路重排與延誤時會固定不動`, false);
  }
  persistDelayState();
}

function addStopDelay(index: number, deltaMinutes: number) {
  if (isReadonly.value) return;
  if (lockedStopIndices.value.includes(index)) return;
  const current = manualStopDelays.value[index] || 0;
  manualStopDelays.value = {
    ...manualStopDelays.value,
    [index]: current + deltaMinutes,
  };
  persistDelayState();
}

// 恢復原訂時間：僅清空延誤，保留所有固定行程鎖定設定
function resetDayDelays() {
  if (isReadonly.value) return;
  manualStopDelays.value = {};
  persistDelayState();
}

function handleSelectHandDrawnStop(index: number) {
  highlightedStopIndex.value = index;
  if (import.meta.client) {
    const el = document.getElementById(`planner-stop-${index}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }
  setTimeout(() => {
    if (highlightedStopIndex.value === index) {
      highlightedStopIndex.value = null;
    }
  }, 1800);
}
</script>

<template>
  <div
    class="max-w-6xl mx-auto px-3.5 sm:px-8 pt-6 sm:pt-8 pb-3 sm:pb-4 space-y-5 sm:space-y-6 overflow-x-clip"
    :aria-busy="isInitialLoading"
  >
    <!-- 初始載入：雲端行程還沒回來前不要露出預設的半成品時間軸 -->
    <LoadingSpinner v-if="isInitialLoading" overlay size="lg" label="正在載入行程…" />
    <!-- 多人共編版本衝突提醒條（不靜默覆蓋旅伴修改） -->
    <div
      v-if="cloudSyncStatus === 'conflict'"
      class="rounded-2xl bg-[#FDF2EC] border border-[#C97355] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
    >
      <p class="text-[#9A3E20] font-medium">
        ⚠ 另一位旅伴剛剛更新了這份行程（v{{ cloudConflictVersion }}）。為避免覆蓋對方修改，請先載入最新版本。
      </p>
      <button
        type="button"
        class="shrink-0 rounded-full bg-[#B84A27] hover:bg-[#9A3E20] text-white px-4 font-medium btn-h-sm"
        @click="applyConflictLatest"
      >
        載入旅伴最新版
      </button>
    </div>

    <!-- 唯讀分享模式提示條 -->
    <div
      v-if="isReadonly"
      class="bg-[#E3ECE6] border border-[#4A6B5D]/30 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <p class="text-xs sm:text-sm text-[#4A6B5D] font-medium">
        這是旅伴分享給你的行程表（目前僅供瀏覽）。想調整順序或加景點，點旁邊就能存一份自己改。
      </p>
      <button
        type="button"
        class="shrink-0 bg-[#4A6B5D] hover:bg-[#3A574B] text-[#F4F7F9] font-medium px-4 transition-colors btn-h-sm"
        @click="handleForkReadonly"
      >
        複製一份自己改
      </button>
    </div>

    <!-- 頂部標頭：切換器在標題上方靠右、標題全寬可換行、副標全寬不碎行 -->
    <section class="paper-panel p-5 sm:p-6 space-y-4">
      <div class="flex flex-col gap-1.5">
        <div class="order-2 w-full min-w-0 space-y-1.5">
          <h1 class="sr-only">{{ state.title }} — 我的行程</h1>
          <label for="trip-title" class="sr-only">行程名稱</label>
          <textarea
            id="trip-title"
            v-model="state.title"
            :disabled="isReadonly"
            rows="1"
            class="w-full resize-none overflow-hidden [field-sizing:content] font-editorial text-2xl sm:text-3xl font-bold leading-snug text-[#1E3240] bg-transparent border-b border-transparent hover:border-[#C9D6DF] focus:border-[#4A6B5D] focus:outline-none pb-1 disabled:opacity-90"
            @keydown.enter.prevent
          />
          <p class="flex w-full flex-wrap items-center gap-x-1 text-xs leading-relaxed text-[#7B91A1]">
            <span class="whitespace-nowrap">{{ currentCityLabel }}</span><span aria-hidden="true">・</span><span class="whitespace-nowrap">{{ state.days.length }} 天</span><span aria-hidden="true">・</span><span class="whitespace-nowrap">{{ totalStopsCount }} 站</span><template v-if="travelStyleLabels.length"><span aria-hidden="true">・</span><span class="whitespace-nowrap">{{ travelStyleLabels.join('、') }}</span></template><span aria-hidden="true">・</span><span class="whitespace-nowrap">{{ state.transportMode === 'car' ? '自駕 / 計程車' : '大眾運輸' }}</span><span aria-hidden="true">・</span><span class="whitespace-nowrap">{{ isReadonly ? '只能看' : '可編輯' }}</span><template v-if="!isReadonly && cloudTripId && cloudEditKey"><span aria-hidden="true">・</span><span class="whitespace-nowrap">可共編</span></template><template v-if="cloudSyncStatus === 'synced'"><span aria-hidden="true">・</span><span class="whitespace-nowrap">已同步</span></template><template v-else-if="cloudSyncStatus === 'syncing'"><span aria-hidden="true">・</span><span class="whitespace-nowrap">同步中…</span></template><template v-else-if="lastSavedAt"><span aria-hidden="true">・</span><span class="whitespace-nowrap">已自動儲存 {{ lastSavedAt }}</span></template>
          </p>
        </div>

        <!-- 多行程切換：標題上方靠右的安靜小按鈕，不擠壓標題 -->
        <div v-if="!isReadonly" class="relative order-1 self-end">
          <button
            type="button"
            class="inline-flex items-center gap-1 rounded-full border border-[#D7E1E8] bg-white hover:border-[#1E3240] px-3 text-xs font-medium text-[#3C5464] hover:text-[#1E3240] transition-colors btn-h-sm whitespace-nowrap"
            :aria-expanded="showTripsSwitcher"
            @click="toggleTripsSwitcher"
          >
            切換行程（{{ savedTripsList.length }} 份）
            <ChevronIcon :open="showTripsSwitcher" />
          </button>

          <div
            v-if="showTripsSwitcher"
            class="absolute right-0 top-full mt-2 w-[min(20rem,calc(100vw-2.5rem))] rounded-2xl bg-white border border-[#D7E1E8] shadow-xl py-2 z-40 text-xs"
          >
            <div class="px-3.5 py-1.5 flex items-center justify-between border-b border-[#E6EEF3]">
              <span class="font-semibold text-[#1E3240]">這台裝置儲存的行程</span>
              <button
                type="button"
                class="text-[#7B91A1] hover:text-[#1E3240] btn-h-sm btn-icon-sm"
                aria-label="關閉行程切換"
                @click="showTripsSwitcher = false"
              >
                ×
              </button>
            </div>

            <ul class="max-h-64 overflow-y-auto divide-y divide-[#F0F4F7]">
              <li
                v-for="trip in savedTripsList"
                :key="`saved-trip-${trip.id}`"
                class="px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-[#F4F7F9] transition-colors"
                :class="
                  trip.id === (cloudTripId || plannerId)
                    ? 'bg-[#E3ECE6]/45'
                    : ''
                "
              >
                <button
                  type="button"
                  class="flex-1 min-w-0 text-left space-y-0.5"
                  @click="switchToSavedTrip(trip.id)"
                >
                  <p class="font-semibold text-[#1E3240] truncate flex items-center gap-1.5">
                    <span class="truncate">{{ trip.title }}</span>
                    <span
                      v-if="trip.id === (cloudTripId || plannerId)"
                      class="shrink-0 rounded-full bg-[#4A6B5D] text-white px-1.5 py-0.5 text-[9.5px]"
                    >
                      目前
                    </span>
                  </p>
                  <p class="font-mono-num text-[10.5px] text-[#7B91A1]">
                    {{ trip.daysCount }} 天 · {{ trip.stopsCount }} 站
                    <span v-if="trip.startDate"> · {{ trip.startDate }}</span>
                    <span v-if="trip.isCloud" class="text-[#4A6B5D] ml-1">☁</span>
                  </p>
                </button>
                <button
                  type="button"
                  class="text-[#8FA4B3] hover:text-[#B84A27] btn-h-sm btn-icon-sm"
                  aria-label="刪除此行程草稿"
                  title="刪除草稿"
                  @click.stop="deleteSavedTrip(trip.id)"
                >
                  ×
                </button>
              </li>
            </ul>

            <div class="px-3 pt-2 mt-1 border-t border-[#E6EEF3] space-y-2">
              <NuxtLink
                to="/my-trips"
                class="flex w-full items-center justify-center rounded-full border border-[#1E3240] font-semibold text-[#1E3240] transition-colors hover:bg-[#1E3240] hover:text-white btn-h-md"
                @click="showTripsSwitcher = false"
              >
                查看全部我的行程 <ArrowRightIcon />
              </NuxtLink>
              <button
                type="button"
                class="btn btn-brand btn-pill w-full font-medium btn-sm btn-h-sm"
                @click="createBrandNewTrip"
              >
                ＋ 新增一份全新空白行程
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 動作列：等高 44px，手冊主、分享次、更多安靜 -->
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-full bg-[#4A6B5D] hover:bg-[#3A574B] disabled:opacity-60 text-white font-medium px-5 transition-colors btn-h-md whitespace-nowrap"
          :disabled="creatingCloudTrip"
          :aria-busy="creatingCloudTrip"
          @click="handleOpenTripGuide"
        >
          <LoadingSpinner v-if="creatingCloudTrip" size="sm" label="" />
          {{ creatingCloudTrip ? "準備中…" : "出門手冊" }} <ExternalIcon v-if="!creatingCloudTrip" />
        </button>

        <button
          type="button"
          class="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-full border border-[#1E3240]/25 bg-white hover:border-[#1E3240] disabled:opacity-60 text-[#1E3240] font-medium px-5 transition-colors btn-h-md whitespace-nowrap"
          :disabled="creatingCloudTrip"
          :aria-busy="creatingCloudTrip"
          @click="handleShareReadonly"
        >
          <LoadingSpinner v-if="creatingCloudTrip" size="sm" label="" />
          {{ creatingCloudTrip ? "準備中…" : "分享與共編" }}
        </button>

        <button
          v-if="!isReadonly && undoStack.length > 0"
          type="button"
          title="復原上一步（Ctrl+Z）"
          class="shrink-0 rounded-full border border-[#D7E1E8] bg-white hover:border-[#1E3240] text-[#5D7485] hover:text-[#1E3240] px-3.5 transition-colors btn-h-md whitespace-nowrap"
          @click="handleUndo"
        >
          ↶ 復原
        </button>

        <div class="relative shrink-0">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border border-[#D7E1E8] bg-[#F4F7F9] hover:border-[#1E3240] text-[#5D7485] hover:text-[#1E3240] font-medium px-3.5 transition-colors btn-h-md whitespace-nowrap"
            :aria-expanded="showMoreActions"
            @click="showMoreActions = !showMoreActions"
          >
            更多
            <ChevronIcon :open="showMoreActions" />
          </button>

          <div
            v-if="showMoreActions"
            class="absolute right-0 mt-2 w-52 rounded-xl bg-white border border-[#D7E1E8] shadow-lg py-1.5 z-30 text-xs"
          >
            <button
              type="button"
              class="w-full px-3.5 py-2 text-left text-[#1E3240] hover:bg-[#F4F7F9] flex items-center justify-between"
              @click="showMoreActions = false; showExportModal = true"
            >
              <span>匯出 Excel / 手冊</span>
              <ExternalIcon />
            </button>
            <button
              v-if="!isReadonly"
              type="button"
              class="w-full px-3.5 py-2 text-left text-[#1E3240] hover:bg-[#F4F7F9] flex items-center justify-between"
              @click="state.transportMode = state.transportMode === 'transit' ? 'car' : 'transit'; showMoreActions = false"
            >
              <span>改為{{ state.transportMode === 'transit' ? '自駕 / 計程車' : '大眾運輸' }}</span>
            </button>
            <button
              v-if="!isReadonly"
              type="button"
              class="w-full px-3.5 py-2 text-left text-[#385347] hover:bg-[#E3ECE6]/50 border-t border-[#E6EEF3] mt-1 pt-2"
              @click="showMoreActions = false; togglePublishPanel()"
            >
              {{ showPublishPanel ? '收合公開分享' : '公開分享這份行程' }}
            </button>
          </div>
        </div>
      </div>

      <div
        v-if="authLoaded && !authUser && !isReadonly && totalStopsCount > 0 && !guestSavePromptDismissed"
        class="relative flex flex-wrap items-center gap-2 rounded-2xl border border-[#E1EAF0] bg-[#F8FAFB] px-3.5 py-2.5 pr-10 text-xs text-[#5D7485]"
      >
        <span class="flex-1 min-w-[200px]">登入後這份行程會存進你的帳號，換手機也找得到。</span>
        <button
          type="button"
          class="shrink-0 rounded-full border border-[#D7E1E8] bg-white px-4 font-medium text-[#5D7485] transition-colors hover:border-[#1E3240] hover:text-[#1E3240] btn-h-sm"
          @click="loginWithGoogle()"
        >
          用 Google 登入保存
        </button>
        <button
          type="button"
          aria-label="關閉提示"
          class="absolute right-1.5 top-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full text-[#A9BCC8] transition-colors hover:text-[#1E3240]"
          @click="guestSavePromptDismissed = true"
        >
          ✕
        </button>
      </div>

      <!-- 公開分享投稿成功通知 -->
      <div
        v-if="publishedSlug"
        class="bg-[#E3ECE6] border border-[#4A6B5D]/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
      >
        <span class="text-[#4A6B5D] font-medium">
          已公開刊登至「行程攻略」，其他旅人現在可以瀏覽並複製你的路線！
        </span>
        <div class="flex items-center gap-3 shrink-0">
          <NuxtLink
            :to="`/itinerary/${publishedSlug}`"
            class="font-semibold text-[#1E3240] underline underline-offset-4 hover:text-[#4A6B5D]"
          >
            查看公開頁面 →
          </NuxtLink>
          <NuxtLink
            to="/itinerary"
            class="text-[#5D7485] underline underline-offset-4 hover:text-[#1E3240]"
          >
            看全部行程
          </NuxtLink>
        </div>
      </div>

      <!-- 作者自願公開分享表單 -->
      <div
        v-if="showPublishPanel && !isReadonly"
        id="publish-panel"
        class="border border-[#D7E1E8] border-l-[3px] border-l-[#4A6B5D] bg-[#F4F7F9] p-5 space-y-4 scroll-mt-32"
      >
        <div class="flex items-baseline justify-between gap-2">
          <div>
            <h2 class="font-editorial text-base font-bold text-[#1E3240] mt-0.5">
              公開分享這份行程到首頁行程攻略
            </h2>
          </div>
          <span class="text-[11px] text-[#7B91A1]">不用登入也能發布</span>
        </div>

        <!-- 軟提示：不登入也能發布，登入只是之後能更新／下架、暱稱會記住 -->
        <div
          v-if="authLoaded && !authUser"
          class="flex flex-wrap items-center gap-2 bg-white border border-[#D7E1E8] px-3.5 py-2.5 text-xs text-[#3C5464]"
        >
          <span class="flex-1 min-w-[200px]">
            登入後可以之後更新或下架這篇，暱稱也會記住。不登入也可以直接發布。
          </span>
          <button
            type="button"
            class="shrink-0 rounded-full border border-[#D7E1E8] bg-white px-4 font-medium text-[#5D7485] transition-colors hover:border-[#1E3240] hover:text-[#1E3240] btn-h-sm"
            @click="loginForPublish"
          >
            用 Google 登入
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label class="block font-mono-num text-[10px] text-[#7B91A1] mb-1">
              作者署名（暱稱）<span class="text-[#B84A27]">＊必填</span>
              <span v-if="authUser" class="normal-case">・已記住，下次自動帶入</span>
            </label>
            <input
            aria-label="作者署名（暱稱）"
              v-model="publishAuthor"
              type="text"
              required
              placeholder="例如：JJJ（公開頁會顯示這個名字）"
              class="input input-sm w-full text-xs"
            />
          </div>
          <div>
            <label class="block font-mono-num text-[10px] text-[#7B91A1] mb-1">
              旅遊風格標籤（可多個，用、分隔）
            </label>
            <input
            aria-label="旅遊風格標籤"
              v-model="publishStyle"
              type="text"
              placeholder="例如：一日快閃、醫美、購物、西面南浦"
              class="input input-sm w-full text-xs"
            />
          </div>
        </div>

        <div class="text-xs">
          <label class="block font-mono-num text-[10px] text-[#7B91A1] mb-1">
            一句話推薦心得或亮點（選填）
          </label>
          <input
            aria-label="一句話推薦心得或亮點（選填）"
            v-model="publishSummary"
            type="text"
            placeholder="例如：帶爸媽實測完全不趕路，下午剛好銜接海景夕陽！"
            class="input input-sm w-full text-xs"
          />
        </div>

        <label class="flex items-start gap-2.5 cursor-pointer text-xs text-[#3C5464]">
          <input
            v-model="publishConsent"
            type="checkbox"
            class="mt-0.5 accent-[#4A6B5D] h-4 w-4 shrink-0"
          />
          <span>我願意公開分享這份行程，並同意刊登於首頁「行程攻略」供其他旅人瀏覽與一鍵複製修改。</span>
        </label>

        <p v-if="publishError" class="text-xs text-[#B84A27] font-medium">
          {{ publishError }}
        </p>

        <div class="flex flex-wrap items-center justify-end gap-2">
          <button
            v-if="authUser && ownPublishedSlug"
            type="button"
            :disabled="unpublishing"
            class="mr-auto rounded-full border border-[#E3C4B8] bg-white px-4 font-medium text-[#B84A27] hover:border-[#B84A27] disabled:opacity-60 btn-h-sm"
            @click="handleUnpublish"
          >
            {{ unpublishing ? "下架中…" : "下架這篇公開行程" }}
          </button>
          <button
            type="button"
            class="border border-[#C9D6DF] bg-white px-3.5 text-[#5D7485] hover:border-[#1E3240] btn-h-sm"
            @click="showPublishPanel = false"
          >
            取消
          </button>
          <button
            type="button"
            :disabled="!publishConsent || !publishAuthor.trim() || publishing"
            class="btn btn-brand btn-pill inline-flex items-center gap-1.5 font-medium disabled:opacity-60 btn-sm btn-h-sm"
            :aria-busy="publishing"
            @click="handlePublishPublic"
          >
            <LoadingSpinner v-if="publishing" size="sm" label="" />
            {{ publishing ? "刊登中…" : "確認公開刊登" }}
          </button>
        </div>
      </div>

      <p
        v-if="shareMessage"
        class="text-xs text-[#4A6B5D] bg-[#E3ECE6] border border-[#4A6B5D]/25 px-3.5 py-2"
      >
        {{ shareMessage }}
      </p>

      <!-- 4 步驟引導頁籤列（一次只專注一步，隨時可前後切換） -->
      <nav
        ref="plannerStepsRef"
        aria-label="行程規劃步驟"
        class="pt-3 border-t border-[#E6EEF3] grid grid-cols-2 sm:grid-cols-4 gap-2 scroll-mt-32"
      >
        <button
          v-for="item in PLANNER_STEPS"
          :key="`step-tab-${item.step}`"
          type="button"
          class="rounded-xl border px-3 py-2.5 text-left transition-all flex items-center justify-between gap-2"
          :class="
            plannerStep === item.step
              ? 'bg-[#1E3240] text-white border-[#1E3240] shadow-xs'
              : 'bg-[#F4F7F9]/70 text-[#5D7485] border-[#D7E1E8] hover:border-[#7B91A1] hover:bg-white'
          "
          @click="goToPlannerStep(item.step)"
        >
          <div class="min-w-0">
            <p
              class="font-mono-num text-[10px]"
              :class="plannerStep === item.step ? 'text-[#A8C4D4]' : 'text-[#8FA4B3]'"
            >
              STEP 0{{ item.step }}
            </p>
            <p class="text-xs font-semibold truncate mt-0.5">
              {{ item.title }}
            </p>
          </div>
          <span
            v-if="
              (item.step === 1 && state.flight) ||
              (item.step === 2 && allHotels.length > 0) ||
              (item.step === 3 && totalStopsCount > 0)
            "
            class="shrink-0 h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold"
            :class="
              plannerStep === item.step
                ? 'bg-[#4A6B5D] text-white'
                : 'bg-[#E3ECE6] text-[#4A6B5D]'
            "
          >
            ✓
          </span>
        </button>
      </nav>
    </section>

    <!-- ==================== STEP 1：基本設定與去回程航班 ==================== -->
    <section v-if="plannerStep === 1" class="space-y-5">
      <div class="paper-panel p-5 sm:p-6 space-y-5">
        <div>
          <p class="font-mono-num text-[11px] text-[#4A6B5D] font-semibold">STEP 01</p>
          <h2 class="text-lg font-bold text-[#1E3240] mt-0.5">選擇目的地、日期與移動方式</h2>
          <p class="text-xs text-[#7B91A1] mt-1">
            先決定要去哪裡玩幾天，系統會自動套用對應的時差與交通計算規則。
          </p>
        </div>

        <!-- 旅遊風格：建立時選的帶進來，這裡可改，不用重選 -->
        <div class="space-y-2.5">
          <p class="text-xs font-medium text-[#1E3240]">旅遊風格（可複選）</p>
          <div class="flex flex-wrap gap-2">
            <label v-for="style in TRAVEL_STYLES" :key="style.id" class="chip">
              <input type="checkbox" :checked="state.travelStyles?.includes(style.id)" :disabled="isReadonly" class="chip-input" @change="toggleTravelStyle(style.id)" />
              <span>{{ state.travelStyles?.includes(style.id) ? '✓' : '+' }}</span>
              <span class="chip-label">{{ style.label }}</span>
            </label>
          </div>
        </div>

        <!-- 6 大熱門日韓城市 ＋ 自訂全球任何國家／城市 -->
        <div class="space-y-2.5">
          <p class="text-xs font-medium text-[#1E3240]">目的地城市（支援全世界任何國家）</p>
          <div class="grid grid-cols-3 sm:grid-cols-7 gap-2">
            <button
              v-for="city in [
                { id: 'busan', label: '釜山' },
                { id: 'seoul', label: '首爾' },
                { id: 'kansai', label: '京阪神' },
                { id: 'tokyo', label: '東京' },
                { id: 'okinawa', label: '沖繩' },
                { id: 'shikoku', label: '四國' },
              ]"
              :key="`step1-city-${city.id}`"
              type="button"
              :disabled="isReadonly"
              class="btn-h-md btn-h-rect whitespace-nowrap border font-medium transition-colors"
              :class="
                !isCustomDestination && state.cityId === city.id
                  ? 'bg-[#1E3240] text-white border-[#1E3240]'
                  : 'bg-[#F4F7F9] text-[#5D7485] border-[#D7E1E8] hover:border-[#1E3240]'
              "
              @click="switchCity(city.id as Place['cityId'])"
            >
              {{ city.label }}
            </button>
            <button
              type="button"
              :disabled="isReadonly"
              class="col-span-3 sm:col-span-1 border px-2 font-medium transition-colors btn-h-md"
              :class="
                isCustomDestination
                  ? 'bg-[#4A6B5D] text-white border-[#4A6B5D]'
                  : 'bg-white border-dashed border-[#4A6B5D]/60 text-[#4A6B5D] hover:bg-[#E3ECE6]/50'
              "
              @click="enableCustomDestination"
            >
              ＋ 其他國家
            </button>
          </div>

          <div
            v-if="isCustomDestination"
            class="rounded-xl bg-[#E3ECE6]/45 border border-[#4A6B5D]/30 p-3 space-y-1.5 text-xs"
          >
            <label for="custom-dest-input" class="block font-medium text-[#385347]">
              輸入任何想去的國家或城市（全球搜尋與 Google Maps 連結皆支援）
            </label>
            <input
              id="custom-dest-input"
              v-model="state.customDestination"
              :disabled="isReadonly"
              type="text"
              placeholder="例如：泰國曼谷、越南峴港、法國巴黎、冰島、台南..."
              class="input input-sm w-full text-xs"
            />
            <p
              v-if="customDestinationInfo && customDestinationInfo.profile"
              class="text-[11px] text-[#385347] leading-relaxed"
            >
              已解析：{{ customDestinationInfo.profile.label }} ·
              {{ customDestinationInfo.tz.label }} ·
              {{ customDestinationInfo.airport?.name }}（{{ customDestinationInfo.airport?.code }}）
            </p>
            <p
              v-else-if="customDestinationInfo"
              class="text-[11px] text-[#B84A27] leading-relaxed"
            >
              查無「{{ customDestinationInfo.raw }}」的時區與機場，時差與登機證將顯示「待確認」，不會沿用釜山設定；可改填國家或主要城市名（例如「紐西蘭」）。
            </p>
          </div>
        </div>

        <!-- 出發日期、天數、交通方式 -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div class="space-y-1.5">
            <label class="block font-medium text-[#1E3240]">出發日期</label>
            <input
            aria-label="出發日期"
              v-model="state.startDate"
              :disabled="isReadonly"
              type="date"
              class="input input-sm w-full"
            />
          </div>

          <div class="space-y-1.5">
            <label class="block font-medium text-[#1E3240]">旅遊天數</label>
            <div class="flex items-center gap-2">
              <button
                type="button"
                :disabled="isReadonly || state.days.length <= 1"
                class="border border-[#C9D6DF] bg-white hover:border-[#1E3240] disabled:opacity-30 btn-h-sm btn-icon-sm"
                @click="removeLastDay"
              >
                −
              </button>
              <span class="flex-1 text-center font-mono-num font-semibold text-sm text-[#1E3240]">
                {{ state.days.length }} 天
              </span>
              <button
                type="button"
                :disabled="isReadonly || state.days.length >= 14"
                class="border border-[#C9D6DF] bg-white hover:border-[#1E3240] disabled:opacity-30 btn-h-sm btn-icon-sm"
                @click="addDay"
              >
                +
              </button>
            </div>
          </div>

          <div class="space-y-1.5">
            <label class="block font-medium text-[#1E3240]">主要移動方式</label>
            <div class="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                :disabled="isReadonly"
                class="btn-h-md btn-h-rect whitespace-nowrap border font-medium transition-colors"
                :class="
                  state.transportMode === 'transit'
                    ? 'bg-[#1E3240] text-white border-[#1E3240]'
                    : 'bg-[#F4F7F9] text-[#5D7485] border-[#D7E1E8]'
                "
                @click="state.transportMode = 'transit'"
              >
                大眾運輸
              </button>
              <button
                type="button"
                :disabled="isReadonly"
                class="btn-h-md btn-h-rect border font-medium transition-colors"
                :class="
                  state.transportMode === 'car'
                    ? 'bg-[#1E3240] text-white border-[#1E3240]'
                    : 'bg-[#F4F7F9] text-[#5D7485] border-[#D7E1E8]'
                "
                @click="state.transportMode = 'car'"
              >
                自駕 / 計程車
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 去回程航班設定與即時登機證預覽（選填，可略過） -->
      <div class="paper-panel p-5 sm:p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-base font-bold text-[#1E3240]">去回程航班（選填，可略過）</h3>
            <p class="text-xs text-[#7B91A1] mt-0.5">
              填入後自動產生登機證、換算台日韓時差，並幫你檢核最後一天去機場是否來得及。
            </p>
          </div>
          <div class="flex items-center gap-2">
            <a
              v-if="!state.flight"
              :href="cityFlightAffiliateUrl"
              target="_blank"
              rel="noopener noreferrer sponsored"
              class="rounded-full border border-[#B84A27] bg-white hover:bg-[#B84A27] text-[#B84A27] hover:text-white font-medium px-3.5 transition-colors btn-h-sm"
              @click="trackEvent('click_affiliate', { offer_id: `flight_${state.cityId}`, provider: 'Trip.com', source_page: `planner:${state.cityId}` })"
            >
              查詢便宜機票 <ExternalIcon />
            </a>
            <button
              v-if="!state.flight && !isReadonly"
              type="button"
              class="btn btn-brand btn-pill font-medium btn-sm btn-h-sm"
              @click="startEditFlight"
            >
              ＋ 填寫我的班機
            </button>
            <button
              v-else-if="state.flight && !isReadonly"
              type="button"
              class="text-xs text-[#7B91A1] hover:text-[#B84A27]"
              @click="clearFlight"
            >
              清除航班
            </button>
          </div>
        </div>

        <div v-if="state.flight && !isReadonly" class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2 border-t border-[#E6EEF3]">
          <div class="space-y-2.5">
            <div>
              <label class="block text-[11px] text-[#5D7485] mb-1">航空公司（留空依班號自動帶出，如 7C 濟州航空）</label>
              <input
            aria-label="航空公司（留空依班號自動帶出，如 7C 濟州航空）"
                v-model="state.flight.outboundAirline"
                type="text"
                placeholder="例如 濟州航空"
                class="input input-sm w-full text-xs"
              />
            </div>
            <div>
              <label class="block text-[11px] text-[#5D7485] mb-1">去程（班號 / 台灣起飛 → 當地抵達）</label>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                <input
            aria-label="去程（班號 / 台灣起飛 → 當地抵達）"
                  v-model="state.flight.outboundFlightNo"
                  type="text"
                  placeholder="7C6164"
                  class="input input-sm col-span-2 sm:col-span-1 min-w-0 w-full text-xs"
                />
                <input
                  v-model="state.flight.outboundDepartTime"
                  type="time"
                  title="台灣起飛"
                  class="input input-sm min-w-0 w-full text-xs"
                />
                <input
                  v-model="state.flight.arrivalTime"
                  type="time"
                  title="當地抵達"
                  class="input input-sm min-w-0 w-full text-xs"
                />
              </div>
            </div>
          </div>

          <div class="space-y-2.5">
            <div>
              <label class="block text-[11px] text-[#5D7485] mb-1">托運行李額度備註（選填）</label>
              <textarea
                aria-label="托運行李額度備註（選填）"
                v-model="state.flight.baggageNote"
                rows="3"
                placeholder="例如：托運行李 20 公斤&#10;訂位代號：ABC123"
                class="input input-sm w-full text-xs leading-relaxed resize-y"
              />
            </div>
            <div>
              <label class="block text-[11px] text-[#5D7485] mb-1">回程（班號 / 當地起飛 → 台灣抵達）</label>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                <input
            aria-label="回程（班號 / 當地起飛 → 台灣抵達）"
                  v-model="state.flight.returnFlightNo"
                  type="text"
                  placeholder="7C6163"
                  class="input input-sm col-span-2 sm:col-span-1 min-w-0 w-full text-xs"
                />
                <input
                  v-model="state.flight.departureTime"
                  type="time"
                  title="當地起飛"
                  class="input input-sm min-w-0 w-full text-xs"
                />
                <input
                  v-model="state.flight.returnArrivalTime"
                  type="time"
                  title="台灣抵達"
                  class="input input-sm min-w-0 w-full text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        <BoardingPassCards
          v-if="state.flight"
          :city-id="state.cityId"
          :flight="state.flight"
          :custom-destination="state.customDestination"
          :start-date="state.startDate"
          :days-count="state.days.length"
        />
      </div>

      <!-- Step 1 底部步驟導覽 -->
      <div class="flex items-center justify-end gap-3">
        <button
          type="button"
          class="btn btn-brand btn-pill font-medium btn-h-md flex-1 sm:flex-none min-w-0 px-3 whitespace-nowrap"
          @click="goToPlannerStep(2)"
        >
          下一步：喜好・班機・住宿 →
        </button>
      </div>
    </section>

    <!-- ==================== STEP 2：住宿與租車（選填，支援多間飯店） ==================== -->
    <section v-if="plannerStep === 2" class="space-y-5">
      <div class="paper-panel p-5 sm:p-6 space-y-4">
        <div>
          <p class="font-mono-num text-[11px] text-[#4A6B5D] font-semibold">STEP 02</p>
          <h2 class="text-lg font-bold text-[#1E3240] mt-0.5">喜好・班機・住宿（選填，可略過）</h2>
          <p class="text-xs text-[#7B91A1] mt-1">
            支援填入一間或多間飯店（可直接貼 Google Maps 分享連結），也能先略過直接去排景點。
          </p>
        </div>

        <!-- 同行成員＋班機時間：建立時帶入，這裡確認／補填 -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div class="paper-panel p-3.5 space-y-2.5">
            <p class="text-sm font-bold text-[#1E3240]">同行成員 <span class="ml-1 text-xs font-normal text-[#7B91A1]">影響步調；有阿公阿嬤會避開階梯多的站</span></p>
            <div class="divide-y divide-[#EDF2F5] overflow-hidden rounded-xl border border-[#DCE5EC] bg-white">
              <div v-for="row in MEMBER_ROWS" :key="row.key" class="flex h-11 items-center justify-between gap-3 px-3.5">
                <p class="whitespace-nowrap text-[13px] text-[#1E3240]">{{ row.label }}</p>
                <div class="flex shrink-0 items-center gap-1.5">
                  <button type="button" class="btn-h-sm btn-icon-sm rounded-full border border-[#D7E1E8] bg-[#F4F7F9] font-mono-num disabled:opacity-30" :disabled="isReadonly || (state.members?.[row.key] ?? (row.key === 'adults' ? 2 : 0)) === 0" :aria-label="`減少${row.label}`" @click="adjustMember(row.key, -1)">−</button>
                  <span class="font-mono-num w-5 text-center text-[13px] text-[#1E3240]">{{ state.members?.[row.key] ?? (row.key === 'adults' ? 2 : 0) }}</span>
                  <button type="button" class="btn-h-sm btn-icon-sm rounded-full border border-[#D7E1E8] bg-[#F4F7F9] font-mono-num disabled:opacity-30" :disabled="isReadonly" :aria-label="`增加${row.label}`" @click="adjustMember(row.key, 1)">+</button>
                </div>
              </div>
            </div>
          </div>
          <div class="paper-panel p-3.5 space-y-2.5">
            <p class="text-sm font-bold text-[#1E3240]">班機時間 <span class="ml-1 text-xs font-normal text-[#7B91A1]">選填，排首尾日用</span></p>
            <div class="grid grid-cols-2 gap-2">
              <label class="block">
                <span class="mb-1 block text-[11px] text-[#7B91A1]">去程抵達</span>
                <input type="time" class="input input-sm w-full" :disabled="isReadonly" :value="state.flight?.arrivalTime || ''" aria-label="去程抵達時間" @input="ensureFlightTime('arrivalTime', ($event.target as HTMLInputElement).value)" />
              </label>
              <label class="block">
                <span class="mb-1 block text-[11px] text-[#7B91A1]">回程起飛</span>
                <input type="time" class="input input-sm w-full" :disabled="isReadonly" :value="state.flight?.departureTime || ''" aria-label="回程起飛時間" @input="ensureFlightTime('departureTime', ($event.target as HTMLInputElement).value)" />
              </label>
            </div>
            <p class="text-[11px] leading-relaxed text-[#7B91A1]">
              {{ state.flight?.arrivalTime || state.flight?.departureTime ? '已帶入時間軸首尾日；班號等細節在 STEP1 班機區補。' : '還沒訂沒關係，時間待填，不會亂猜；訂好再回來補。' }}
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">

          <!-- ② 住宿（支援多間飯店與各自入住／退房天數） -->
          <div class="paper-panel p-3.5 flex flex-col justify-between gap-2.5">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#7B91A1] font-semibold">
                  住宿
                </span>
                <span
                  v-if="allHotels.length > 0"
                  class="font-mono-num text-[10px] text-[#4A6B5D] font-semibold"
                >
                  共 {{ allHotels.length }} 間
                </span>
              </div>

              <!-- 多間飯店列表 -->
              <ul v-if="allHotels.length > 0" class="space-y-2">
                <li
                  v-for="stay in allHotels"
                  :key="stay.id"
                  class="border px-2.5 py-2 space-y-1 transition-colors"
                  :class="
                    tonightHotel?.id === stay.id
                      ? 'border-[#4A6B5D]/40 bg-[#E3ECE6]'
                      : 'border-[#D7E1E8] bg-[#F4F7F9]'
                  "
                >
                  <div class="flex items-start justify-between gap-1.5">
                    <div class="flex-1 min-w-0">
                      <p class="font-semibold text-[#1E3240] truncate">
                        {{ stay.place.name }}
                      </p>
                      <p class="font-mono-num text-[10px] text-[#5D7485]">
                        D{{ stay.checkInDay }} 入住 → D{{ stay.checkOutDay }} 退房
                        <span
                          v-if="(currentDay?.dayNumber || 1) === stay.checkOutDay"
                          class="text-[#B84A27] font-semibold ml-1"
                        >
                          · 今日退房
                        </span>
                        <span
                          v-else-if="
                            (currentDay?.dayNumber || 1) >= stay.checkInDay &&
                            (currentDay?.dayNumber || 1) < stay.checkOutDay
                          "
                          class="text-[#4A6B5D] font-semibold ml-1"
                        >
                          · 今晚下榻
                        </span>
                      </p>
                      <p v-if="stay.note" class="text-[10px] text-[#7B91A1] truncate">
                        {{ stay.note }}
                      </p>
                    </div>
                    <button
                      v-if="!isReadonly"
                      type="button"
                      class="text-[#7B91A1] hover:text-[#B84A27] btn-h-sm btn-icon-sm"
                      aria-label="移除此飯店"
                      @click="removeHotelStay(stay.id)"
                    >
                      ×
                    </button>
                  </div>
                  <div v-if="!isReadonly" class="flex gap-1.5 pt-0.5">
                    <button
                      type="button"
                      class="text-[10px] text-[#4A6B5D] hover:underline underline-offset-2"
                      @click="addHotelToCurrentDay('start', stay.place)"
                    >
                      + 排本日開頭
                    </button>
                    <span class="text-[#C9D6DF]">|</span>
                    <button
                      type="button"
                      class="text-[10px] text-[#4A6B5D] hover:underline underline-offset-2"
                      @click="addHotelToCurrentDay('end', stay.place)"
                    >
                      + 排本日結尾
                    </button>
                  </div>
                </li>
              </ul>

              <p v-else-if="!showHotelEditor" class="text-[11px] text-[#7B91A1] leading-snug">
                尚未訂房？先比價高評價飯店，或填入一間／多間已訂住宿。
              </p>

              <!-- 新增一間飯店表單 -->
              <div v-if="showHotelEditor && !isReadonly" class="space-y-2 pt-1 border-t border-[#D7E1E8]">
                <div class="grid grid-cols-2 gap-1.5 font-mono-num text-[10px]">
                  <label class="flex items-center justify-between border border-[#C9D6DF] bg-[#F4F7F9] px-2 py-1 text-[#5D7485]">
                    <span>入住</span>
                    <select v-model.number="newHotelCheckInDay" class="bg-transparent text-[#1E3240] font-semibold focus:outline-none">
                      <option v-for="d in state.days" :key="`ci-${d.dayNumber}`" :value="d.dayNumber">
                        D{{ d.dayNumber }}
                      </option>
                    </select>
                  </label>
                  <label class="flex items-center justify-between border border-[#C9D6DF] bg-[#F4F7F9] px-2 py-1 text-[#5D7485]">
                    <span>退房</span>
                    <select v-model.number="newHotelCheckOutDay" class="bg-transparent text-[#1E3240] font-semibold focus:outline-none">
                      <option v-for="n in state.days.length" :key="`co-${n + 1}`" :value="n + 1">
                        D{{ n + 1 }}
                      </option>
                    </select>
                  </label>
                </div>
                <input
            aria-label="房型／訂房確認碼備註"
                  v-model="newHotelNote"
                  type="text"
                  placeholder="房型／訂房確認碼備註（選填）"
                  class="input input-sm w-full text-[11px]"
                />
                <PlaceAutocomplete
                  :city-id="state.cityId"
                  :city-label="currentCityLabel"
                  :custom-city="state.customDestination"
                  :placeholder="`搜尋${currentCityLabel}飯店或貼上 Google Maps 連結...`"
                  @select="(p) => setTripHotel(p)"
                />
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E6EEF3]">
              <template v-if="allHotels.length === 0">
                <a
                  :href="cityHotelAffiliateUrl"
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  class="border border-[#B84A27] bg-white hover:bg-[#B84A27] text-[#B84A27] hover:text-[#F4F7F9] font-medium px-2.5 transition-colors btn-h-sm"
                  @click="trackEvent('click_affiliate', { offer_id: `hotel_${state.cityId}`, provider: 'Trip.com', source_page: `planner:${state.cityId}` })"
                >
                  查詢附近飯店 <ExternalIcon />
                </a>
                <button
                  v-if="!isReadonly"
                  type="button"
                  class="border border-[#C9D6DF] bg-[#F4F7F9] hover:border-[#1E3240] text-[#1E3240] px-2.5 btn-h-sm"
                  @click="showHotelEditor = !showHotelEditor"
                >
                  {{ showHotelEditor ? "收合" : "＋ 填寫飯店" }} <ChevronIcon v-if="showHotelEditor" :open="true" />
                </button>
              </template>
              <template v-else-if="!isReadonly">
                <button
                  type="button"
                  class="border border-[#C9D6DF] bg-white hover:border-[#4A6B5D] hover:text-[#4A6B5D] text-[#5D7485] px-2.5 btn-h-sm"
                  @click="showHotelEditor = !showHotelEditor"
                >
                  {{ showHotelEditor ? "收合表單" : "＋ 再加一間飯店" }}
                </button>
              </template>
            </div>
          </div>

          <!-- ③ 依移動模式智慧切換：自駕模式顯示「租車」，大眾運輸模式顯示「機場交通／接送」 -->
          <div class="paper-panel p-3.5 flex flex-col justify-between gap-2.5">
            <!-- 情境 A：大眾運輸模式且未填租車 → 顯示實用的機場快線／接送（自訂目的地無內建機場交通，不顯示釜山方案） -->
            <template v-if="state.transportMode === 'transit' && !state.carRental && !showCarEditor && !isCustomDestination">
              <div class="space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#7B91A1] font-semibold">
                    機場進城
                  </span>
                  <span class="font-mono-num text-[10px] text-[#4A6B5D]">
                    大眾運輸模式
                  </span>
                </div>
                <p class="font-semibold text-[#1E3240] leading-snug">
                  {{ CITY_AIRPORT_TRANSIT_OFFER[state.cityId]?.title }}
                </p>
                <p class="text-[11px] text-[#7B91A1] leading-snug">
                  {{ CITY_AIRPORT_TRANSIT_OFFER[state.cityId]?.subtitle }}
                </p>
              </div>

              <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E6EEF3]">
                <a
                  :href="cityAirportTransitUrl"
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  class="border border-[#B84A27] bg-white hover:bg-[#B84A27] text-[#B84A27] hover:text-[#F4F7F9] font-medium px-2.5 transition-colors btn-h-sm"
                  @click="trackEvent('click_affiliate', { offer_id: `airport_transit_${state.cityId}`, provider: 'Trip.com', source_page: `planner:${state.cityId}` })"
                >
                  查詢機場交通 <ExternalIcon />
                </a>
                <button
                  v-if="!isReadonly"
                  type="button"
                  class="text-[11px] text-[#7B91A1] hover:text-[#1E3240] underline underline-offset-4 px-1"
                  @click="startEditCarRental"
                >
                  改成填寫租車
                </button>
              </div>
            </template>

            <!-- 情境 B：自駕模式或已填寫租車 → 顯示租車管理／比價 -->
            <template v-else>
              <div class="space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#7B91A1] font-semibold">
                    租車
                  </span>
                  <span
                    v-if="state.carRental"
                    class="font-mono-num text-[10px] text-[#4A6B5D] font-semibold"
                  >
                    已填寫
                  </span>
                </div>

                <div v-if="state.carRental && !showCarEditor" class="space-y-0.5 text-[#1E3240]">
                  <p class="font-semibold truncate">
                    {{ state.carRental.company || "自駕租車" }}
                  </p>
                  <p class="font-mono-num text-[11px] text-[#5D7485] truncate">
                    {{ state.carRental.pickupLocation }} · {{ state.carRental.pickupTime }}–{{ state.carRental.returnTime }}
                  </p>
                  <p v-if="state.carRental.note" class="text-[11px] text-[#7B91A1] truncate">
                    {{ state.carRental.note }}
                  </p>
                </div>
                <p v-else-if="!state.carRental" class="text-[11px] text-[#7B91A1] leading-snug">
                  尚未填寫租車資訊，可直接查詢機場取車或填入已預訂資料。
                </p>

                <!-- 租車自填表單 -->
                <div v-if="showCarEditor && state.carRental && !isReadonly" class="space-y-1.5 pt-1">
                  <input
            aria-label="租車公司 e.g. Toyota / OTS"
                    v-model="state.carRental.company"
                    type="text"
                    placeholder="租車公司 e.g. Toyota / OTS"
                    class="input input-sm w-full text-[11px]"
                  />
                  <input
                    v-model="state.carRental.pickupLocation"
                    aria-label="取還車地點"
                    type="text"
                    placeholder="取還車地點"
                    class="input input-sm w-full text-[11px]"
                  />
                  <div class="grid grid-cols-2 gap-1.5">
                    <input
            aria-label="取車時間"
                      v-model="state.carRental.pickupTime"
                      type="time"
                      class="input input-sm text-[11px]"
                    />
                    <input
                      v-model="state.carRental.returnTime"
                      aria-label="還車時間"
                      type="time"
                      class="input input-sm text-[11px]"
                    />
                  </div>
                  <input
            aria-label="車型／預約編號（選填）"
                    v-model="state.carRental.note"
                    type="text"
                    placeholder="車型／預約編號（選填）"
                    class="input input-sm w-full text-[11px]"
                  />
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E6EEF3]">
                <template v-if="!state.carRental">
                  <a
                    :href="cityCarAffiliateUrl"
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    class="border border-[#B84A27] bg-white hover:bg-[#B84A27] text-[#B84A27] hover:text-[#F4F7F9] font-medium px-2.5 transition-colors btn-h-sm"
                    @click="trackEvent('click_affiliate', { offer_id: `car_${state.cityId}`, provider: 'Trip.com', source_page: `planner:${state.cityId}` })"
                  >
                    查詢機場租車 <ExternalIcon />
                  </a>
                  <button
                    v-if="!isReadonly"
                    type="button"
                    class="border border-[#C9D6DF] bg-[#F4F7F9] hover:border-[#1E3240] text-[#1E3240] px-2.5 btn-h-sm"
                    @click="startEditCarRental"
                  >
                    ＋ 填寫租車
                  </button>
                </template>
                <template v-else-if="!isReadonly">
                  <button
                    type="button"
                    class="border border-[#C9D6DF] bg-white hover:border-[#1E3240] text-[#5D7485] px-2.5 btn-h-sm"
                    @click="showCarEditor = !showCarEditor"
                  >
                    {{ showCarEditor ? "完成" : "編輯" }}
                  </button>
                  <button
                    type="button"
                    class="text-[#7B91A1] hover:text-[#B84A27] px-1.5 btn-h-sm"
                    @click="clearCarRental"
                  >
                    清除
                  </button>
                </template>
              </div>
            </template>
          </div>
        </div>
      </div>

      <!-- Step 2 底部步驟導覽 -->
      <div class="flex items-center justify-between gap-3">
        <button
          type="button"
          class="rounded-full border border-[#C9D6DF] bg-white hover:border-[#1E3240] text-[#5D7485] hover:text-[#1E3240] px-2 sm:px-5 font-medium transition-colors btn-h-md flex-1 sm:flex-none min-w-0 whitespace-nowrap"
          @click="goToPlannerStep(1)"
        >
          <span class="sm:hidden">← 上一步</span>
          <span class="hidden sm:inline">← 上一步：目的地與日期</span>
        </button>
        <button
          type="button"
          class="btn btn-brand btn-pill font-medium btn-h-md flex-1 sm:flex-none min-w-0 px-2 sm:px-5 whitespace-nowrap"
          @click="goToPlannerStep(3)"
        >
          <span class="sm:hidden">下一步 →</span>
          <span class="hidden sm:inline">下一步：時間軸 →</span>
        </button>
      </div>
    </section>

    <!-- ==================== STEP 3：排每日景點與餐廳（主畫面 100% 專注時間軸與地圖） ==================== -->
    <div v-if="plannerStep === 3" class="space-y-4 pb-16 sm:pb-10">
      <!-- 天數頁籤與當日開跑時間條（手機支援單行橫向滑動，不折成多排） -->
      <div ref="step3TopRef" class="paper-panel px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2.5 scroll-mt-32">
        <div class="flex flex-1 min-w-0 items-center gap-2">
          <span class="whitespace-nowrap text-sm font-bold text-[#1E3240]">D{{ currentDay?.dayNumber || 1 }}</span>
          <span class="whitespace-nowrap text-xs text-[#7B91A1]">{{ currentDayPlaces.length }} 站</span>
          <span class="flex-1"></span>
          <button
            v-if="!isReadonly && currentDayPlaces.length > 0"
            type="button"
            class="shrink-0 whitespace-nowrap px-3 border border-[#D7E1E8] bg-[#F4F7F9] text-[#5D7485] hover:border-[#4A6B5D] hover:text-[#4A6B5D] transition-colors btn-h-md"
            @click="duplicateCurrentDay"
          >
            複製今天
          </button>
          <button
            v-if="!isReadonly"
            type="button"
            class="shrink-0 whitespace-nowrap px-3 border border-dashed border-[#C9D6DF] text-[#5D7485] hover:border-[#1E3240] hover:text-[#1E3240] transition-colors btn-h-md"
            @click="addDay"
          >
            + 新增一天
          </button>
        </div>

        <label
          v-if="currentDay"
          class="shrink-0 self-start sm:self-auto flex items-center gap-2 rounded-full bg-[#F4F7F9] border border-[#D7E1E8] px-3 min-h-[44px] sm:min-h-0 py-1 font-mono-num text-[11px] text-[#5D7485]"
          title="設定本日第一站開始時間（精準到分鐘；D1 預設同步去程班機落地時間）"
        >
          <span class="whitespace-nowrap shrink-0">D{{ currentDay.dayNumber }} 開跑</span>
          <input
            :value="effectiveCurrentDayStartTime"
            :disabled="isReadonly"
            type="text"
            inputmode="numeric"
            pattern="[0-2][0-9]:[0-5][0-9]"
            placeholder="17:40"
            aria-label="開跑時間（24 小時制）"
            class="w-[52px] rounded-full bg-transparent text-center text-[13px] font-semibold text-[#1E3240] outline-none"
            @change="onDayStartTimeChange"
          />
        </label>
      </div>

      <!-- 手機／平板專屬 Step 3 分頁列（時間軸｜地圖｜加地點，一指秒切免狂滑） -->
      <div
        ref="mobileStep3TabsRef"
        class="lg:hidden sticky top-14 z-20 -mx-1 px-1 py-1.5 bg-[#F4F7F9]/95 backdrop-blur-sm scroll-mt-14"
      >
        <div
          class="grid gap-1 rounded-xl border border-[#D7E1E8] bg-white p-1 text-xs font-medium shadow-sm"
          :class="!isReadonly && workbenchMode === 'planning' ? 'grid-cols-3' : 'grid-cols-2'"
        >
          <button
            type="button"
            class="btn-h-sm btn-h-rect transition-colors"
            :class="
              mobileStep3Tab === 'timeline'
                ? 'bg-[#1E3240] text-white'
                : 'text-[#5D7485] hover:text-[#1E3240]'
            "
            @click="setMobileStep3Tab('timeline')"
          >
            時間軸 ({{ currentDayPlaces.length }})
          </button>
          <button
            type="button"
            class="btn-h-sm btn-h-rect transition-colors"
            :class="
              mobileStep3Tab === 'map'
                ? 'bg-[#1E3240] text-white'
                : 'text-[#5D7485] hover:text-[#1E3240]'
            "
            @click="setMobileStep3Tab('map')"
          >
            地圖預覽
          </button>
          <button
            v-if="!isReadonly && workbenchMode === 'planning'"
            type="button"
            class="btn-h-sm btn-h-rect transition-colors"
            :class="
              mobileStep3Tab === 'places'
                ? 'bg-[#4A6B5D] text-white'
                : 'text-[#5D7485] hover:text-[#1E3240]'
            "
            @click="setMobileStep3Tab('places')"
          >
            ＋ 加地點
          </button>
        </div>
      </div>

      <!-- 雙欄工作區（主畫面專注於順路評分、時間軸與地圖） -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      <!-- 左側：每日行程排序列表 -->
      <section
        class="lg:col-span-7 space-y-4"
        :class="mobileStep3Tab === 'timeline' ? 'block' : 'hidden lg:block'"
      >

        <!-- 班機時間窗與趕機風險檢查條（於 Day 1 與最後一天自動顯示） -->
        <div
          v-if="flightWindowCheck.active && flightWindowCheck.status === 'warn'"
          class="border px-4 py-3 text-xs space-y-1"
          :class="
            flightWindowCheck.status === 'warn'
              ? 'bg-[#FDF6F3] border-[#B84A27]/40 border-l-[3px] border-l-[#B84A27]'
              : 'bg-[#E3ECE6] border-[#4A6B5D]/30 border-l-[3px] border-l-[#4A6B5D]'
          "
        >
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <span
              class="font-mono-num font-semibold"
              :class="flightWindowCheck.status === 'warn' ? 'text-[#B84A27]' : 'text-[#4A6B5D]'"
            >
              {{ flightWindowCheck.roleLabel }}
            </span>
            <span class="font-mono-num text-[11px] text-[#5D7485]">
              {{ flightWindowCheck.timelineText }}
            </span>
          </div>
          <p v-if="flightWindowCheck.message" class="text-[#3C5464]">{{ flightWindowCheck.message }}</p>
        </div>

        <!-- 本日已標記使用的交通套票條 -->
        <div
          v-if="currentDayPasses.length > 0"
          class="bg-[#E3ECE6] border border-[#4A6B5D]/30 border-l-[3px] border-l-[#4A6B5D] px-4 py-3 space-y-2 text-xs"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#4A6B5D] font-semibold">
              DAY {{ String(currentDay?.dayNumber || 1).padStart(2, "0") }} 啟用套票
            </span>
            <span class="text-[11px] text-[#5D7485]">
              共標記 {{ currentDayPasses.length }} 張
            </span>
          </div>
          <div class="flex flex-wrap gap-2">
            <div
              v-for="pass in currentDayPasses"
              :key="`marked-pass-${pass.id}`"
              class="inline-flex items-center gap-2 border border-[#4A6B5D]/30 bg-white px-2.5 py-1.5 text-[11px]"
            >
              <a
                :href="getPlannerPassUrl(pass)"
                target="_blank"
                rel="noopener noreferrer sponsored"
                class="font-semibold text-[#1E3240] hover:text-[#4A6B5D] underline-offset-2 hover:underline"
                @click="
                  trackEvent('click_affiliate', {
                    offer_id: pass.id,
                    provider: pass.provider,
                    source_page: `planner_marked:${state.cityId}`,
                  })
                "
              >
                {{ pass.name }} <ExternalIcon />
              </a>
              <span class="font-mono-num text-[#B84A27]">{{ pass.priceText }}</span>
              <button
                v-if="!isReadonly"
                type="button"
                class="text-[#7B91A1] hover:text-[#B84A27] btn-h-sm btn-icon-sm"
                aria-label="取消標記此套票"
                @click="togglePassOnCurrentDay(pass.id)"
              >
                ×
              </button>
            </div>
          </div>
        </div>

        <!-- 行程合理性檢查（抽離至 PlannerSanityAlerts.vue） -->
        <PlannerSanityAlerts
          :alerts="daySanityAlerts"
          @jump-stop="jumpToAlertStop"
          @remove-stop="removePlaceAt"
        />

        <!-- 順路指標摘要列（手機改為上 1 欄順路評分＋下 2 欄移動與停留，不再擠成三窄欄） -->
        <div
          v-if="currentDayPlaces.length >= 2 && efficiency.score >= 100"
          class="paper-panel px-4 py-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5D7485]"
        >
          <span class="font-semibold text-[#4A6B5D]">順路 {{ efficiency.score }}</span>
          <span aria-hidden="true">·</span><span>移動 {{ dayTimeSummary.travelMinutes }} 分</span>
          <span aria-hidden="true">·</span><span>停留 {{ dayTimeSummary.stayHours }} 小時</span>
          <span aria-hidden="true">·</span><span>{{ dayTimeSummary.totalKm }} km</span>
        </div>
        <div
          v-else
          class="paper-panel px-4 sm:px-5 py-3.5 sm:py-4 grid grid-cols-2 sm:grid-cols-3 gap-y-3 sm:gap-y-0 sm:divide-x divide-[#D7E1E8] text-xs"
        >
          <div class="col-span-2 sm:col-span-1 pb-2.5 sm:pb-0 border-b sm:border-b-0 border-[#E6EEF3] sm:pr-4 min-w-0">
            <p
              class="font-mono-num text-[10px] uppercase tracking-wider text-[#7B91A1]"
            >
              順路程度（滿分 100）
            </p>
            <p
              v-if="currentDayPlaces.length < 2"
              class="mt-1 flex items-baseline gap-1.5 flex-wrap"
            >
              <span class="font-mono-num text-xl sm:text-[26px] font-semibold leading-none text-[#8FA4B3]">
                —
              </span>
              <span class="text-[11px] sm:text-xs text-[#7B91A1]">
                {{ currentDayPlaces.length === 0 ? "加入景點計算" : "再加 1 站" }}
              </span>
            </p>
            <p v-else class="mt-1 flex items-baseline gap-1.5 flex-wrap">
              <span
                class="font-mono-num text-xl sm:text-[26px] font-semibold leading-none"
                :class="{
                  'text-[#4A6B5D]': efficiency.tone === 'emerald',
                  'text-[#B45309]': efficiency.tone === 'amber',
                  'text-[#B84A27]': efficiency.tone === 'rose',
                }"
              >
                {{ efficiency.score }}
              </span>
              <span class="text-[11px] sm:text-xs text-[#5D7485] truncate">{{
                efficiency.label
              }}</span>
            </p>
          </div>
          <div class="pr-3 sm:px-4 min-w-0">
            <p
              class="font-mono-num text-[10px] uppercase tracking-wider text-[#7B91A1]"
            >
              移動總計
            </p>
            <p
              v-if="currentDayPlaces.length < 2"
              class="font-mono-num text-sm sm:text-lg font-semibold text-[#8FA4B3] mt-1 leading-tight"
            >
              —
            </p>
            <p
              v-else
              class="font-mono-num text-sm sm:text-lg font-semibold text-[#1E3240] mt-1 leading-tight"
            >
              {{ dayTimeSummary.totalKm }} km
              <span class="block sm:inline text-[11px] sm:text-xs text-[#5D7485] font-normal">
                · 移動 {{ dayTimeSummary.travelMinutes }} 分鐘<template v-if="dayTimeSummary.gapMinutes > 0">，中間空出 {{ dayTimeSummary.gapMinutes }} 分鐘</template>
              </span>
            </p>
          </div>
          <div class="pl-3 border-l sm:border-l-0 border-[#E6EEF3] sm:pl-4 min-w-0">
            <p
              class="font-mono-num text-[10px] uppercase tracking-wider text-[#7B91A1]"
            >
              景點停留
            </p>
            <p
              v-if="currentDayPlaces.length === 0"
              class="font-mono-num text-sm sm:text-lg font-semibold text-[#8FA4B3] mt-1 leading-tight"
            >
              —
            </p>
            <p
              v-else
              class="font-mono-num text-sm sm:text-lg font-semibold text-[#1E3240] mt-1 leading-tight"
            >
              {{ dayTimeSummary.stayHours }} 小時
              <span class="block text-[11px] text-[#7B91A1] font-normal">不含機場入境／等飛機</span>
            </p>
          </div>
        </div>

        <!-- 隨身票券夾（至少標記 1 張已購門票或套票時自動出現） -->
        <div
          v-if="ownedTicketsSummary.length > 0"
          class="paper-panel border-l-[3px] border-l-[#4A6B5D] bg-[#E3ECE6] px-4 py-3.5 space-y-2.5"
        >
          <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <div class="flex flex-wrap items-center gap-2 min-w-0">
              <span
                class="shrink-0 font-mono-num text-[10px] uppercase tracking-[0.14em] bg-[#4A6B5D] text-[#F4F7F9] px-2 py-0.5 font-semibold"
              >
                我的票券 · {{ ownedTicketsSummary.length }}
              </span>
              <span class="text-xs font-semibold text-[#1E3240]">
                隨身票券夾（已購票／已預約）
              </span>
            </div>
            <span class="text-[11px] text-[#5D7485] whitespace-nowrap">
              點擊即可直達票券頁
            </span>
          </div>

          <div class="flex flex-wrap gap-2">
            <div
              v-for="item in ownedTicketsSummary"
              :key="item.key"
              class="inline-flex flex-wrap items-center gap-2 max-w-full bg-white border border-[#4A6B5D]/30 px-3 py-2 sm:px-2.5 sm:py-1.5 min-h-[44px] sm:min-h-0 text-xs"
            >
              <span
                v-if="item.dayNumber"
                class="font-mono-num text-[10px] font-semibold text-[#4A6B5D]"
              >
                D{{ item.dayNumber }}
              </span>
              <span
                v-else
                class="font-mono-num text-[10px] font-semibold text-[#B84A27]"
              >
                套票
              </span>
              <span class="font-medium text-[#1E3240]">{{ item.title }}</span>
              <span
                v-if="item.entryTime"
                class="font-mono-num text-[10px] bg-[#E3ECE6] text-[#4A6B5D] px-1.5 py-0.5"
              >
                {{ item.entryTime }}
              </span>
              <a
                v-if="item.ticketUrl"
                :href="item.ticketUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="font-mono-num text-[11px] font-semibold text-[#4A6B5D] underline underline-offset-2 hover:text-[#3A574B]"
              >
                開啟票券 <ExternalIcon />
              </a>
            </div>
          </div>
        </div>

        <!-- 順路自動推薦卡片（抽離至 PlannerRouteComparisonCard.vue） -->
        <PlannerRouteComparisonCard
          v-if="workbenchMode === 'planning' && !isReadonly && routeSuggestion.hasImprovement"
          :saved-km="routeSuggestion.savedKm"
          :saved-minutes="routeSuggestion.savedMinutes"
          :original-km="routeSuggestion.originalKm"
          :optimized-km="routeSuggestion.optimizedKm"
          :travel-minutes="dayTimeSummary.travelMinutes"
          :original-score="efficiency.score"
          :optimized-score="routeSuggestion.optimizedScore"
          :saved-percent="distanceBarPercent.savedPercent"
          :optimized-width="distanceBarPercent.optimizedWidth"
          :preview-on-map="previewOptimizedOnMap"
          :original-segments="originalRouteSegments"
          :optimized-segments="optimizedRouteSegments"
          @toggle-preview="previewOptimizedOnMap = !previewOptimizedOnMap"
          @show-map="previewOptimizedOnMap = true; setMobileStep3Tab('map')"
          @apply="applyOptimizedOrder"
        />

        <!-- 套用後的還原提示條 -->
        <div
          v-else-if="!isReadonly && previousOrderBackup"
          class="bg-[#E3ECE6] border border-[#4A6B5D]/25 px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
        >
          <span class="text-[#4A6B5D] font-medium">
            已套用最佳順路順序，地圖與移動時間已同步更新。
          </span>
          <button
            type="button"
            class="text-[#1E3240] underline underline-offset-4 hover:text-[#B84A27]"
            @click="undoOptimizedOrder"
          >
            還原原本順序
          </button>
        </div>

        <!-- 空狀態 -->
        <div
          v-if="currentDayPlaces.length === 0"
          class="paper-panel p-8 sm:p-12 text-center space-y-2 border-dashed"
        >
          <p class="text-sm font-semibold text-[#1E3240]">
            這天還沒安排景點
          </p>
          <p v-if="!isReadonly && workbenchMode === 'planning'" class="text-xs text-[#7B91A1]">
            <span class="lg:hidden">點上方「＋ 加地點」加入景點，移動時間會自動算好。</span>
            <span class="hidden lg:inline">從右側地點庫點選加入，移動時間會自動算好。</span>
          </p>
        </div>

        <!-- 可拖曳景點卡片清單 -->
        <div v-else class="space-y-1.5">
          <!-- 延誤順延總覽提示條（旅途模式下有延誤時出現，一鍵恢復原訂並保留鎖定設定） -->
          <div
            v-if="workbenchMode === 'ontrip' && hasAnyDayDelay"
            class="rounded-xl bg-[#FDF2EC] border border-[#C97355]/50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span class="text-[#8C3D22]">
              後面的站點已依延誤時間往後排（固定行程維持原訂時間，地圖與出發倒數已同步更新）
            </span>
            <button
              v-if="!isReadonly"
              type="button"
              class="rounded-full border border-[#C97355] bg-white hover:bg-[#C97355] text-[#B85D3B] hover:text-white px-3 transition-colors btn-h-sm"
              @click="resetDayDelays"
            >
              恢復原訂（保留鎖定）
            </button>
          </div>

          <FlightTimelineEvent v-if="outboundFlightEvent" :event="outboundFlightEvent" />

          <div
            v-for="(place, idx) in currentDayPlaces"
            :key="`${place.id}-${idx}`"
            class="space-y-1 relative"
          >
            <!-- 拖曳上方落點指示線 -->
            <div
              v-if="dragOverIndex === idx && dragOverPosition === 'before'"
              class="flex items-center gap-1.5 -mb-1 pointer-events-none"
              aria-hidden="true"
            >
              <span class="h-2 w-2 rounded-full bg-[#4A6B5D] shrink-0" />
              <span class="h-0.5 flex-1 bg-[#4A6B5D]" />
            </div>

            <button
              v-if="idx > 0 && !isReadonly && workbenchMode === 'planning'"
              type="button"
              class="mx-auto flex items-center gap-1 rounded-full border border-dashed border-[#B9CBD7] bg-white/70 px-3 py-1 text-[11px] font-medium text-[#5D7485] transition-colors hover:border-[#4A6B5D] hover:text-[#385347]"
              :aria-label="`在第 ${idx} 站和第 ${idx + 1} 站之間加一站`"
              @click="openAddSheet(idx)"
            >
              ＋ 加一站
            </button>

            <div
              :id="`planner-stop-${idx}`"
              :draggable="!isReadonly && expandedStopIdx !== idx && relocatePanelIdx !== idx"
              class="paper-panel relative px-3 py-2 sm:px-4 transition-all duration-150 scroll-mt-28"
              :class="[
                !isReadonly && expandedStopIdx !== idx && relocatePanelIdx !== idx
                  ? 'cursor-grab active:cursor-grabbing hover:border-[#1E3240]'
                  : '',
                draggingIndex === idx ? 'opacity-40 scale-[0.99] border-dashed border-[#4A6B5D]' : '',
                highlightedStopIndex === idx
                  ? 'border-[#4A6B5D] bg-[#E3ECE6]'
                  : '',
                isMealNode(place)
                  ? 'border-l-[3px] border-l-[#B84A27] bg-[#F4F7F9]'
                  : isHotelNode(place)
                    ? 'border-l-[3px] border-l-[#4A6B5D] bg-[#E3ECE6]'
                    : '',
              ]"
              @dragstart="onDragStart(idx, $event)"
              @dragover.prevent="onDragOver(idx, $event)"
              @drop.prevent="onDrop(idx)"
              @dragend="onDragEnd"
            >
              <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3" :class="expandedStopIdx !== idx ? 'pr-16' : ''">
                <div class="flex items-start gap-2 sm:gap-3 flex-1 min-w-0">
                  <!-- 六點拖曳把手 SVG（僅桌機行前規劃模式顯示，手機由 ↑↓ 快捷排序更順手） -->
                  <div
                    v-if="workbenchMode === 'planning' && !isReadonly"
                    class="hidden sm:block pt-1 text-[#8FA4B3] shrink-0"
                    aria-hidden="true"
                  >
                    <svg
                      width="12"
                      height="16"
                      viewBox="0 0 12 16"
                      fill="currentColor"
                    >
                      <circle cx="3" cy="3" r="1.2" />
                      <circle cx="9" cy="3" r="1.2" />
                      <circle cx="3" cy="8" r="1.2" />
                      <circle cx="9" cy="8" r="1.2" />
                      <circle cx="3" cy="13" r="1.2" />
                      <circle cx="9" cy="13" r="1.2" />
                    </svg>
                  </div>

                  <span
                    class="font-mono-num shrink-0 pt-0.5 text-xs font-semibold text-[#4A6B5D] w-6"
                  >
                    {{ String(idx + 1).padStart(2, "0") }}
                  </span>

                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span
                        v-if="delayedStops[idx]"
                        class="font-mono-num text-[11px] font-semibold px-2 py-0.5 border"
                        :class="
                          delayedStops[idx].delayAddedMin > 0
                            ? 'bg-[#FDF2EC] border-[#C97355]/60 text-[#B85D3B]'
                            : 'bg-[#E6EEF3] border-[#D7E1E8] text-[#1E3240]'
                        "
                      >
                        {{ minutesToHhmm(delayedStops[idx].actualStartMin) }} –
                        {{ idx === currentDayPlaces.length - 1 && lastAirportWait ? state.flight?.departureTime : minutesToHhmm(delayedStops[idx].actualEndMin) }}
                      </span>
                      <span
                        v-if="delayedStops[idx]?.isLocked"
                        class="badge badge-success badge-pill badge-sm"
                      >
                        🔒 固定
                      </span>
                      <!-- 餐別標籤可點改：手動選的固定不被時間覆蓋 -->
                      <span v-if="getMealTypeLabel(place, idx) || (!isReadonly && getStopMealOverride(idx) === 'none')" class="relative inline-flex">
                        <button
                          v-if="!isReadonly"
                          type="button"
                          class="rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-colors"
                          :class="getMealTypeLabel(place, idx) ? 'border-[#C97355]/50 bg-[#FDF6F3] text-[#9A3E20] hover:bg-[#FBE9E1]' : 'border-dashed border-[#C9D6DF] text-[#8FA4B3] hover:text-[#5D7485]'"
                          :aria-label="`餐別標籤：${getMealTypeLabel(place, idx) || '無'}，點按修改`"
                          @click.stop="openStopSheet(idx)"
                        >
                          {{ getMealTypeLabel(place, idx) || "＋餐別" }}
                        </button>
                        <span
                          v-else
                          class="rounded-full border border-[#C97355]/50 bg-[#FDF6F3] text-[#9A3E20] px-2 py-0.5 text-[10.5px] font-medium"
                        >
                          {{ getMealTypeLabel(place, idx) }}
                        </span>
                      </span>
                      <span
                        v-else-if="isHotelNode(place)"
                        class="font-mono-num text-[10px] bg-[#4A6B5D] text-[#F4F7F9] px-2 py-0.5 font-semibold"
                      >
                        住宿
                      </span>
                      <span
                        v-if="getStopTicket(idx)?.purchased"
                        class="font-mono-num text-[10px] bg-[#4A6B5D] text-[#F4F7F9] px-2 py-0.5 font-semibold"
                      >
                        ✓ {{ getStopTicket(idx)?.entryTime ? `已預約 ${getStopTicket(idx)?.entryTime}` : "已購票" }}
                      </span>
                      <input
                        v-if="isMealNode(place) && !isReadonly && expandedStopIdx === idx"
                        :value="place.name"
                        type="text"
                        class="flex-1 min-w-[160px] text-sm sm:text-base font-bold text-[#1E3240] bg-transparent border-b border-dashed border-[#C9D6DF] focus:border-[#B84A27] focus:outline-none pb-0.5"
                        @input="updateCustomPlaceName(place.id, ($event.target as HTMLInputElement).value)"
                      />
                      <h3
                        v-else
                        class="text-sm sm:text-base font-bold text-[#1E3240] truncate cursor-pointer"
                        @click="openStopSheet(idx)"
                      >
                        {{ getStopDisplayName(place, idx) }}
                      </h3>
                      <span
                        v-if="getClosedDayWarning(place)"
                        class="bg-[#FDF6F3] border border-[#B84A27]/40 px-1.5 py-0.5 text-[10px] font-semibold text-[#B84A27]"
                      >
                        {{ getClosedDayWarning(place) }}
                      </span>
                      <a
                        v-if="getStopTicket(idx)?.purchased && normalizeTicketUrl(getStopTicket(idx)?.ticketUrl)"
                        :href="normalizeTicketUrl(getStopTicket(idx)?.ticketUrl)"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="inline-flex items-center gap-1 bg-[#4A6B5D] hover:bg-[#3A574B] text-[#F4F7F9] font-medium px-2 transition-colors btn-h-sm"
                      >
                        開啟票券 <ExternalIcon />
                      </a>
                    </div>

                    <ShoppingCouponHint
                      v-if="expandedStopIdx === idx"
                      :name="`${getStopDisplayName(place, idx)} ${place.name}`"
                    />

                    <!-- 停留時間小字（開始／離開時間已在上方區間，不重複寫） -->
                    <p
                      v-if="delayedStops[idx]"
                      class="mt-0.5 font-mono-num text-[11px] text-[#5D7485] flex flex-wrap items-center gap-x-2 gap-y-0.5"
                    >
                      <span>{{ getStopStayLabel(idx) }}</span>
                      <span
                        v-if="delayedStops[idx].delayAddedMin > 0"
                        class="text-[#B85D3B] font-semibold"
                      >
                        比原訂晚 {{ delayedStops[idx].delayAddedMin }} 分鐘
                      </span>
                    </p>

                    <p
                      v-if="expandedStopIdx === idx && formatOpenHoursLabel(place.openHours) && !getStopNote(idx).includes(cleanOpenHours(place.openHours))"
                      class="mt-1 text-[11px] text-[#7B91A1]"
                    >
                      {{ formatOpenHoursLabel(place.openHours) }}
                    </p>

                    <!-- 景點／店家簡述（收合與展開狀態皆常駐保留） -->
                    <p
                      v-if="expandedStopIdx === idx && place.summary"
                      class="mt-1 text-xs text-[#5D7485] leading-relaxed"
                    >
                      {{
                        place.summary.includes("座標暫設") ||
                        place.summary.includes("手動自訂加入的口袋地點")
                          ? "還沒定位，先用前一站附近估算。補上定位後交通時間會準一點。"
                          : place.summary
                      }}
                    </p>

                    <!-- 單站專屬「補 Google Maps 連結／店名／地址」定位面板 -->
                    <div
                      v-if="!isReadonly && relocatePanelIdx === idx"
                      class="mt-2.5 border border-[#D7E1E8] bg-[#F8FAFB] p-3 space-y-2.5 text-xs"
                    >
                      <div class="flex items-start justify-between gap-3">
                        <span class="min-w-0 font-medium leading-relaxed text-[#1E3240]">
                          補定位：貼上 Google Maps 連結或輸入「店名＋城市」
                        </span>
                        <button
                          type="button"
                          class="shrink-0 whitespace-nowrap text-[11px] leading-relaxed text-[#7B91A1] hover:text-[#1E3240]"
                          @click="relocatePanelIdx = null"
                        >
                          關閉
                        </button>
                      </div>
                      <div class="flex flex-col sm:flex-row gap-2">
                        <input
                          v-model="relocateInputText"
                          type="text"
                          aria-label="Google Maps 連結或店名加城市"
                          placeholder="貼上 Google Maps 連結，或輸入店名＋城市"
                          class="input input-sm flex-1 text-xs"
                          @keydown.enter.prevent="relocateStopFromQuery(idx, relocateInputText, 'auto')"
                        />
                        <button
                          type="button"
                          :disabled="relocatingStopIdx === idx || !relocateInputText.trim()"
                          class="shrink-0 bg-[#1E3240] hover:bg-[#314A5C] text-white px-3.5 font-medium transition-colors disabled:opacity-40 btn-h-sm"
                          @click="relocateStopFromQuery(idx, relocateInputText, 'auto')"
                        >
                          {{ relocatingStopIdx === idx ? "定位中…" : "套用定位" }}
                        </button>
                      </div>

                      <!-- 第 3 層備援：連結與店名都抓不到座標時，自動展開地址欄位再用 Geocoding 查座標 -->
                      <div
                        v-if="relocateAddressFallbackIdx === idx"
                        class="pt-2 border-t border-[#E6EEF3] space-y-2"
                      >
                        <p class="text-[11px] text-[#9A3E20] leading-relaxed">
                          {{ relocateErrorMsg }}
                        </p>
                        <div class="flex flex-col sm:flex-row gap-2">
                          <input
                            v-model="relocateAddressInput"
                            type="text"
                            aria-label="補填店家地址查詢座標"
                            placeholder="貼上完整地址，或輸入店名＋城市"
                            class="input input-sm flex-1 text-xs"
                            @keydown.enter.prevent="relocateStopFromQuery(idx, relocateAddressInput, 'address')"
                          />
                          <button
                            type="button"
                            :disabled="relocatingStopIdx === idx || !relocateAddressInput.trim()"
                            class="shrink-0 border border-[#4A6B5D] bg-white hover:bg-[#4A6B5D] text-[#4A6B5D] hover:text-white px-3.5 font-medium transition-colors disabled:opacity-40 btn-h-sm"
                            @click="relocateStopFromQuery(idx, relocateAddressInput, 'address')"
                          >
                            {{ relocatingStopIdx === idx ? "查詢中…" : "用地址查座標" }}
                          </button>
                        </div>
                      </div>
                    </div>

                    <!-- 地點備註（地址、出口、午休、退稅提醒；有填時即使收合也顯示；若含 Google Maps 連結可一鍵套用定位） -->
                    <div
                      v-if="expandedStopIdx === idx && getStopNote(idx)"
                      class="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#385347] bg-[#E3ECE6]/55 border-l-2 border-[#4A6B5D] px-2.5 py-1 leading-relaxed"
                    >
                      <span class="min-w-0 break-all">{{ getStopNote(idx) }}</span>
                      <button
                        v-if="!isReadonly && isStopUnlocated(idx) && extractGoogleMapsUrlFromText(getStopNote(idx))"
                        type="button"
                        :disabled="relocatingStopIdx === idx"
                        class="shrink-0 text-[11px] font-medium text-[#4A6B5D] hover:text-[#1E3240] underline underline-offset-4 disabled:opacity-50"
                        @click="relocateStopFromGoogleMaps(idx, getStopNote(idx))"
                      >
                        {{ relocatingStopIdx === idx ? "定位中…" : "依此連結補定位" }}
                      </button>
                    </div>

                    <!-- 營業時間衝突提醒（尚未開門或已打烊，即使收合也顯示） -->
                    <div
                      v-if="expandedStopIdx === idx && getOpenHoursConflict(place, idx)"
                      class="mt-2 rounded-lg bg-[#FFF7ED] border border-[#EA580C]/40 px-3 py-1.5 text-[11px] text-[#9A3412]"
                    >
                      ⚠ {{ getOpenHoursConflict(place, idx) }}
                    </div>

                    <!-- 時間衝突提醒（即使站點收合也保留顯示，避免錯過提醒） -->
                    <div
                      v-if="expandedStopIdx === idx && delayedStops[idx]?.conflictWithNextMin > 0"
                      class="mt-2 rounded-lg bg-[#FDF2EC] border border-[#C97355] px-3 py-2 text-[11px] text-[#9A3E20]"
                    >
                      ⚠ 時間衝突：此站結束加上移動時間，將超過下一站固定行程
                      <span class="font-mono-num font-semibold">{{ delayedStops[idx].conflictWithNextMin }} 分鐘</span>（固定行程已維持原訂時間，請自行決定是否縮短停留或調整順序）。
                    </div>
                    <div
                      v-else-if="expandedStopIdx === idx && delayedStops[idx]?.conflictFromPrevMin > 0"
                      class="mt-2 rounded-lg bg-[#FDF2EC] border border-[#C97355] px-3 py-2 text-[11px] text-[#9A3E20]"
                    >
                      ⚠ 時間衝突：前一站往後移，會跟本站時間重疊
                      <span class="font-mono-num font-semibold">{{ delayedStops[idx].conflictFromPrevMin }} 分鐘</span>，本站維持原訂時間 {{ minutesToHhmm(delayedStops[idx].actualStartMin) }}。
                    </div>

                    <!-- 展開後顯示的極簡 2 排編輯區（名稱與備註等高對齊；停留、餐別、票券收成單一工具列） -->
                    <div
                      v-if="expandedStopIdx === idx"
                      class="mt-3 pt-3 border-t border-[#E6EEF3] space-y-3"
                    >
                      <!-- 第 1 排：顯示名稱 ＋ 地點備註（標籤固定單行，兩欄完全等高對齊） -->
                      <div v-if="!isReadonly" class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label class="block text-[11px] font-medium text-[#5D7485] mb-1">
                            顯示名稱
                          </label>
                          <input
                            aria-label="顯示名稱"
                            :value="currentDay?.stopNameOverrides?.[idx] ?? ''"
                            type="text"
                            :placeholder="place.name"
                            class="input input-sm w-full text-xs"
                            @mousedown.stop
                            @click.stop
                            @input="updateStopDisplayName(idx, ($event.target as HTMLInputElement).value)"
                          />
                        </div>
                        <div>
                          <label class="block text-[11px] font-medium text-[#5D7485] mb-1">
                            地點備註
                          </label>
                          <input
                            aria-label="地點備註"
                            :value="currentDay?.stopNotes?.[idx] ?? ''"
                            type="text"
                            placeholder="出口、午休、退稅，或貼 Google Maps 連結"
                            class="input input-sm w-full text-xs"
                            @mousedown.stop
                            @click.stop
                            @input="updateStopNote(idx, ($event.target as HTMLInputElement).value)"
                          />
                        </div>
                      </div>

                      <!-- 第 2 排：指定開始時間 ＋ 停留時間 ＋ 餐別選單 ＋ 票券設定（單行收斂、統一高度） -->
                      <div class="flex flex-wrap items-center justify-between gap-2.5 text-[11px] text-[#5D7485]">
                        <div class="flex flex-wrap items-center gap-3">
                          <!-- 指定此站開始時間（例如預約 13:30，自動於前段留空檔，不用靠假交通站硬湊） -->
                          <div v-if="!isReadonly" class="flex items-center gap-1.5">
                            <span class="text-[#7B91A1]">開始</span>
                            <div class="inline-flex items-center rounded-lg border border-[#D7E1E8] bg-white overflow-hidden font-mono-num">
                              <input
                                :value="currentDay?.stopStartOverrides?.[idx] || ''"
                                type="time"
                                aria-label="指定此站開始時間"
                                title="指定此站開始時間（留空則自動接續上一站）"
                                class="px-1.5 py-0.5 text-[11px] text-[#1E3240] bg-white focus:outline-none"
                                @change="setStopStartOverride(idx, ($event.target as HTMLInputElement).value)"
                              />
                              <button
                                v-if="currentDay?.stopStartOverrides?.[idx]"
                                type="button"
                                title="清除指定開始時間，改回自動接續"
                                class="text-[#8FA4B3] hover:text-[#B84A27] btn-h-sm btn-icon-sm"
                                @click="setStopStartOverride(idx, '')"
                              >
                                ×
                              </button>
                            </div>
                          </div>

                          <!-- 停留分鐘 -->
                          <div v-if="!isReadonly" class="flex items-center gap-1.5">
                            <span class="text-[#7B91A1]">停留</span>
                            <div class="inline-flex items-center rounded-lg border border-[#D7E1E8] bg-[#F8FAFB] overflow-hidden font-mono-num">
                              <button
                                type="button"
                                class="px-2 text-[#5D7485] hover:bg-[#1E3240] hover:text-white transition-colors disabled:opacity-30 btn-h-sm"
                                :disabled="getStopStayMinutes(idx) <= 5"
                                aria-label="減少停留 5 分鐘"
                                @click="adjustStopStay(idx, -5)"
                              >
                                −5
                              </button>
                              <input
                                :value="getStopStayMinutes(idx)"
                                type="number"
                                min="5"
                                max="600"
                                step="1"
                                aria-label="自訂停留分鐘數"
                                class="w-12 py-1 text-center font-semibold text-[#1E3240] bg-white border-x border-[#D7E1E8] focus:outline-none"
                                @change="setStopStayExact(idx, ($event.target as HTMLInputElement).value)"
                              />
                              <span class="pr-1.5 text-[10px] text-[#7B91A1] bg-white">分</span>
                              <button
                                type="button"
                                class="px-2 text-[#5D7485] hover:bg-[#1E3240] hover:text-white transition-colors disabled:opacity-30 btn-h-sm"
                                :disabled="getStopStayMinutes(idx) >= 600"
                                aria-label="增加停留 5 分鐘"
                                @click="adjustStopStay(idx, 5)"
                              >
                                +5
                              </button>
                            </div>
                          </div>

                          <div class="flex flex-wrap items-center gap-1.5">
                            <span class="text-[#7B91A1]">餐別</span>
                            <button v-for="opt in STOP_MEAL_OPTIONS" :key="`meal-chip-${idx}-${opt.value}`" type="button"
                              class="rounded-full border px-2.5 py-1 text-[11px] transition-colors"
                              :class="getStopMealOverride(idx) === opt.value ? 'border-[#4A6B5D] bg-[#E3ECE6] font-semibold text-[#385347]' : 'border-[#D7E1E8] bg-white text-[#5D7485]'"
                              @click="setStopMealOverride(idx, opt.value)">{{ opt.label }}</button>
                          </div>

                          <!-- 旅途模式專屬延誤順延鈕 -->
                          <template v-if="workbenchMode === 'ontrip' && !isReadonly && delayedStops[idx] && !delayedStops[idx].isLocked">
                            <button
                              type="button"
                              class="border border-[#D7E1E8] bg-white hover:border-[#B85D3B] hover:text-[#B85D3B] text-[#5C4A3D] px-2.5 transition-colors btn-h-sm"
                              @click="addStopDelay(idx, 15)"
                            >
                              延誤 +15 分
                            </button>
                            <button
                              type="button"
                              class="border border-[#D7E1E8] bg-white hover:border-[#B85D3B] hover:text-[#B85D3B] text-[#5C4A3D] px-2.5 transition-colors btn-h-sm"
                              @click="addStopDelay(idx, 30)"
                            >
                              延誤 +30 分
                            </button>
                          </template>
                        </div>

                        <!-- 右側：票券／預約憑證入口與已付金額摘要 -->
                        <div class="flex flex-wrap items-center gap-1.5">
                          <span
                            v-if="getStopTicket(idx)?.purchased && getStopTicket(idx)?.note"
                            class="rounded-lg text-[10.5px] text-[#4A6B5D] bg-[#E3ECE6]/70 px-2 py-1"
                          >
                            {{ getStopTicket(idx)?.note }}
                          </span>
                          <span
                            v-if="getStopTicket(idx)?.purchased && getStopTicket(idx)?.priceLocal"
                            class="font-mono-num rounded-lg text-[10.5px] text-[#5D7485] bg-[#F4F7F9] border border-[#E6EEF3] px-2 py-1"
                          >
                            已付 {{ getStopTicket(idx)?.priceLocal?.toLocaleString() }}
                          </span>
                          <button
                            v-if="!isReadonly"
                            type="button"
                            class="border px-2.5 transition-colors btn-h-sm"
                            :class="
                              getStopTicket(idx)?.purchased
                                ? 'border-[#4A6B5D]/40 bg-[#E3ECE6]/40 text-[#385347] hover:bg-[#E3ECE6]'
                                : 'border-[#D7E1E8] bg-white text-[#5D7485] hover:border-[#1E3240] hover:text-[#1E3240]'
                            "
                            @click="toggleStopTicketEditor(idx)"
                          >
                            {{
                              editingTicketIdx === idx
                                ? "收合票券"
                                : getStopTicket(idx)?.purchased
                                  ? "票券／預約"
                                  : "＋ 票券／預約"
                            }}
                          </button>
                        </div>
                      </div>

                      <!-- 票券／購買網址展開編輯表單 -->
                      <div
                        v-if="!isReadonly && editingTicketIdx === idx"
                        class="bg-[#F4F7F9] border border-[#4A6B5D]/30 p-3 space-y-2.5"
                      >
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-[11px] font-semibold text-[#4A6B5D]">
                            票券與購買憑證資訊（請勿填入護照號或信用卡資訊）
                          </span>
                          <button
                            type="button"
                            class="text-[11px] text-[#B84A27] hover:underline"
                            @click="clearStopTicket(idx)"
                          >
                            取消已購票
                          </button>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div class="sm:col-span-2">
                            <label class="block text-[10px] text-[#7B91A1] mb-1">
                              購買／電子憑證網址（支援 Klook / KKday / Trip.com / 官網訂單頁）
                            </label>
                            <input
            aria-label="購買／電子憑證網址（支援 Klook / KKday / Trip.com / 官網訂單頁）"
                              :value="getStopTicket(idx)?.ticketUrl || ''"
                              type="url"
                              placeholder="https://..."
                              class="input input-sm w-full text-xs"
                              @input="updateStopTicket(idx, { purchased: true, ticketUrl: ($event.target as HTMLInputElement).value })"
                            />
                          </div>
                          <div>
                            <label class="block text-[10px] text-[#7B91A1] mb-1">
                              入場／預約時段（選填）
                            </label>
                            <input
            aria-label="入場／預約時段（選填）"
                              :value="getStopTicket(idx)?.entryTime || ''"
                              type="text"
                              placeholder="例如 16:30 入場"
                              class="input input-sm w-full text-xs"
                              @input="updateStopTicket(idx, { purchased: true, entryTime: ($event.target as HTMLInputElement).value })"
                            />
                          </div>
                          <div>
                            <label class="block text-[10px] text-[#7B91A1] mb-1">
                              已付金額（當地幣別，選填）
                            </label>
                            <input
            aria-label="已付金額（當地幣別，選填）"
                              :value="getStopTicket(idx)?.priceLocal ?? ''"
                              type="number"
                              min="0"
                              placeholder="例如 3500（匯出 Excel 自動代入）"
                              class="input input-sm w-full text-xs"
                              @input="updateStopTicket(idx, { purchased: true, priceLocal: ($event.target as HTMLInputElement).value ? Number(($event.target as HTMLInputElement).value) : undefined })"
                            />
                          </div>
                          <div class="sm:col-span-2">
                            <label class="block text-[10px] text-[#7B91A1] mb-1">
                              訂單備註／兌換方式（選填）
                            </label>
                            <input
            aria-label="訂單備註／兌換方式（選填）"
                              :value="getStopTicket(idx)?.note || ''"
                              type="text"
                              placeholder="例如 掃 QR 直接入場、需提前 15 分鐘換實體票"
                              class="input input-sm w-full text-xs"
                              @input="updateStopTicket(idx, { purchased: true, note: ($event.target as HTMLInputElement).value })"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- 右側操作鈕（五顆都留但變小變淡：36px、淡邊框、淡字色，hover 才恢復對比；手機改為卡片底部右對齊，不擠壓站名） -->
                <div class="shrink-0 flex flex-wrap items-center justify-end gap-1.5" :class="expandedStopIdx === idx ? 'pt-2 sm:pt-0 border-t border-[#F0F4F7] sm:border-t-0 w-full sm:w-auto' : 'absolute right-2.5 top-1/2 -translate-y-1/2'">
                  <button
                    v-if="expandedStopIdx === idx && !isReadonly && delayedStops[idx]"
                    type="button"
                    :title="
                      delayedStops[idx].isLocked
                        ? '已鎖定此站（重排與延誤不動，點一下解鎖）'
                        : '鎖定此站（預約／固定行程，重排不動）'
                    "
                    :aria-label="delayedStops[idx].isLocked ? '解除鎖定此站' : '鎖定此站'"
                    :aria-pressed="delayedStops[idx].isLocked"
                    class="rounded-full border transition-colors btn-h-sm btn-icon-sm"
                    :class="
                      delayedStops[idx].isLocked
                        ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#385347]'
                        : 'border-[#E6EEF3] bg-transparent text-[#A9BCC8] hover:border-[#4A6B5D] hover:text-[#4A6B5D] hover:bg-white'
                    "
                    @mousedown.stop
                    @click.stop="toggleStopLock(idx)"
                  >
                    <svg
                      v-if="delayedStops[idx].isLocked"
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="4" y="11" width="16" height="10" rx="2" />
                      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                    </svg>
                    <svg
                      v-else
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="4" y="11" width="16" height="10" rx="2" />
                      <path d="M8 11V7a4 4 0 0 1 7.4-2" />
                    </svg>
                  </button>
                  <!-- 上移/下移：兩顆獨立正圓，跟鎖定/× 同一排同一尺寸 -->
                  <template v-if="expandedStopIdx === idx && workbenchMode === 'planning' && !isReadonly && currentDayPlaces.length > 1">
                    <button
                      type="button"
                      :disabled="idx === 0"
                      title="上移一站"
                      aria-label="上移一站"
                      class="rounded-full border border-[#E6EEF3] bg-transparent text-[#8FA4B3] hover:border-[#1E3240] hover:text-[#1E3240] hover:bg-white disabled:opacity-25 transition-colors btn-h-sm btn-icon-sm"
                      @mousedown.stop
                      @click.stop="movePlace(idx, -1)"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      :disabled="idx === currentDayPlaces.length - 1"
                      title="下移一站"
                      aria-label="下移一站"
                      class="rounded-full border border-[#E6EEF3] bg-transparent text-[#8FA4B3] hover:border-[#1E3240] hover:text-[#1E3240] hover:bg-white disabled:opacity-25 transition-colors btn-h-sm btn-icon-sm"
                      @mousedown.stop
                      @click.stop="movePlace(idx, 1)"
                    >
                      ↓
                    </button>
                  </template>
                  <button
                    v-if="expandedStopIdx === idx && !isReadonly && isStopUnlocated(idx)"
                    type="button"
                    class="rounded-full border px-3 font-medium transition-colors btn-h-sm"
                    :class="
                      relocatePanelIdx === idx
                        ? 'border-[#4A6B5D]/50 bg-[#E3ECE6]/70 text-[#385347]'
                        : 'border-[#E6EEF3] bg-transparent text-[#8FA4B3] hover:border-[#4A6B5D] hover:text-[#4A6B5D] hover:bg-white'
                    "
                    @click="openRelocatePanel(idx)"
                  >
                    {{ relocatePanelIdx === idx ? "收合定位" : "補 Google Maps 連結" }}
                  </button>
                  <button
                    type="button"
                    class="rounded-full border px-3 font-medium transition-colors btn-h-sm"
                    :class="
                      expandedStopIdx === idx
                        ? 'border-[#1E3240] bg-[#1E3240] text-[#F4F7F9]'
                        : 'border-[#E6EEF3] bg-transparent text-[#8FA4B3] hover:border-[#1E3240] hover:text-[#1E3240] hover:bg-white'
                    "
                    :aria-expanded="expandedStopIdx === idx"
                    @click="expandedStopIdx === idx ? toggleStopExpand(idx) : openStopSheet(idx)"
                  >
                    {{ expandedStopIdx === idx ? "收合" : "調整" }} <ChevronIcon :open="expandedStopIdx === idx" />
                  </button>
                  <button
                    v-if="expandedStopIdx === idx && workbenchMode === 'planning' && !isReadonly"
                    type="button"
                    title="移除此站"
                    aria-label="移除此站"
                    class="rounded-full border border-[#E6EEF3] bg-transparent text-[#A9BCC8] hover:border-[#B84A27] hover:text-[#B84A27] hover:bg-[#FDF6F3] transition-colors btn-h-sm btn-icon-sm"
                    @mousedown.stop
                    @click.stop="removePlaceAt(idx)"
                  >
                    ×
                  </button>
                </div>
              </div>
            </div>

            <!-- 拖曳下方落點指示線 -->
            <div
              v-if="dragOverIndex === idx && dragOverPosition === 'after'"
              class="flex items-center gap-1.5 -mt-1 pointer-events-none"
              aria-hidden="true"
            >
              <span class="h-2 w-2 rounded-full bg-[#4A6B5D] shrink-0" />
              <span class="h-0.5 flex-1 bg-[#4A6B5D]" />
            </div>

            <!-- 站間連接線：不是一張卡，只是上下兩站之間的連接。
                 上下站卡片已寫離開／抵達時間，這裡不重複；左側時間軸線上一顆
                 方式圖示圓圈，右邊一行：方式（可點改）· 分鐘（只寫一次）· 空檔／路程／車資，
                 「調整」是行尾安靜小字，面板點了才在下方展開。預設高度約一行（44px 觸控）。 -->
            <div
              v-if="getSegmentBetween(idx)"
              class="flex min-w-0 max-w-full items-stretch overflow-x-clip"
            >
              <TimelineConnector :strong="!!getSegmentPass(idx)">
                <SegmentModeIcon :mode="getSegmentBetween(idx)?.displayMode || 'transit'" />
              </TimelineConnector>
              <div class="min-w-0 flex-1 overflow-x-clip">
                <!-- 主線：一行看完——方式 · 分鐘 · 空檔（有才寫）· 路程 · 車資（有才寫） -->
                <div
                  class="flex min-w-0 max-w-full flex-nowrap items-center gap-x-1.5 rounded-lg"
                  :class="!isReadonly ? 'cursor-pointer' : ''"
                  :role="!isReadonly ? 'button' : undefined"
                  :tabindex="!isReadonly ? 0 : undefined"
                  :aria-label="!isReadonly ? '調整此段交通' : undefined"
                  @click="!isReadonly && openSegmentSheet(idx)"
                  @keydown.enter="!isReadonly && openSegmentSheet(idx)"
                >
                  <SegmentModePicker
                    v-if="!isReadonly"
                    :label="getSegmentBetween(idx)?.modeShort || ''"
                    :override-mode="getSegmentBetween(idx)?.overrideMode"
                    :effective-mode="getSegmentBetween(idx)?.displayMode || 'transit'"
                    @select="setSegmentMode(idx, $event)"
                  />
                  <span v-else class="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap text-[13px] font-semibold leading-snug text-[#385347] [overflow-wrap:anywhere] sm:min-h-[36px]">
                    <span class="whitespace-nowrap">{{ getSegmentBetween(idx)?.modeShort }}</span>
                  </span>
                  <span class="min-w-0 flex-1 truncate whitespace-nowrap font-mono-num text-[12.5px] text-[#5D7485]">
                    · {{ getSegmentBetween(idx)?.isVerified ? "" : "約" }}{{ getSegmentBetween(idx)?.minutes }}分・{{ getSegmentBetween(idx)?.distanceKm.toFixed(1) }}km<template v-if="getSegmentAccounting(idx)?.suffix">{{ getSegmentAccounting(idx)?.suffix }}</template><template v-if="getSegmentBetween(idx)?.fareText">・{{ getSegmentBetween(idx)?.fareText }}</template>
                  </span>
                  <span v-if="!isReadonly" aria-hidden="true" class="ml-auto shrink-0 px-1 text-[#8FA4B3]">✎</span>
                  <a
                    v-else-if="getNaverSegmentUrl(idx)"
                    :href="getNaverSegmentUrl(idx)"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="ml-auto inline-flex shrink-0 items-center px-1 font-medium text-[#4A6B5D] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]/50 btn-h-md"
                  >
                    Naver Map 導航 <ExternalIcon />
                  </a>
                </div>

                <!-- 白話說明：從哪站搭什麼到哪站，步行是替代方案還是下車後要走講清楚 -->
                <p
                  v-if="editingSegmentIdx === idx && getSegmentBetween(idx)?.plainText"
                  class="pb-1 text-[12px] leading-relaxed text-[#7B91A1]"
                >
                  {{ getSegmentBetween(idx)?.plainText }}
                </p>

                <!-- 即時路況（只有行程當天）：主線下方一小行琥珀色文字＋小文字按鈕，不做大色塊 -->
                <div
                  v-if="getSegmentBetween(idx)?.showLiveDiff && !isLiveWarningDismissed(idx)"
                  class="pb-1 text-[12px] leading-relaxed text-[#9A6B1F]"
                  role="status"
                >
                  <span>
                    現在路況{{ (getSegmentBetween(idx)?.liveDiffMinutes || 0) > 0 ? "比較塞" : "比較順" }}，要 {{ getSegmentBetween(idx)?.liveMinutes }} 分鐘（比你排的{{ (getSegmentBetween(idx)?.liveDiffMinutes || 0) > 0 ? "多" : "少" }} {{ Math.abs(getSegmentBetween(idx)?.liveDiffMinutes || 0) }} 分鐘）
                  </span>
                  <template v-if="!isReadonly">
                    <button
                      type="button"
                      class="inline-flex items-center whitespace-nowrap px-1.5 font-semibold text-[#7A5A1F] underline underline-offset-4 transition-colors hover:text-[#1E3240] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]/50 btn-h-md"
                      @click="updateSegmentOverride(idx, { minutes: getSegmentBetween(idx)?.liveMinutes })"
                    >
                      改成 {{ getSegmentBetween(idx)?.liveMinutes }} 分鐘
                    </button>
                    <button
                      type="button"
                      class="inline-flex items-center whitespace-nowrap px-1.5 text-[#9A7B3F] underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]/50 btn-h-md"
                      @click="dismissLiveWarning(idx)"
                    >
                      先不用
                    </button>
                    <span class="block text-[11px] text-[#B08D4A]">
                      改了之後，後面的時間會跟著往後推；不改就照原本排的走。
                    </span>
                  </template>
                </div>

              <!-- 「調整」面板：依用途分兩組排版——「這段要多久」管時間、「其他」放導航／套票／插入，
                   標籤固定左欄、控制項同一起點對齊，手機單欄全寬、觸控目標 >=44px。
                   方式不在面板重複——主線上的方式選擇器（步行）就是唯一的方式控制 -->
              <div
                v-if="!isReadonly && editingSegmentIdx === idx"
                class="mb-2 rounded-xl bg-[#F4F7F9] px-3 py-3 text-[12px] text-[#5D7485]"
              >
                <!-- 第一組：這段要多久（移動分鐘＋插空檔，都是在改時間，放一起） -->
                <section aria-label="這段要多久">
                  <h4 class="text-[11px] font-semibold tracking-wide text-[#7B91A1]">
                    這段要多久
                  </h4>

                  <div class="mt-2.5 space-y-2.5">
                    <label class="grid grid-cols-[76px_1fr] items-center gap-3">
                      <span class="text-[#5D7485]">移動時間</span>
                      <span class="flex items-center gap-1.5">
                        <input
                          :value="getSegmentOverride(idx).minutes ?? ''"
                          type="number"
                          min="0"
                          max="300"
                          placeholder="自動"
                          aria-label="自訂此段移動分鐘數"
                          class="h-11 sm:h-9 w-20 rounded-lg border border-[#D7E1E8] bg-white px-2 text-center font-mono-num text-[16px] sm:text-[12px] text-[#1E3240] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]/50"
                          @change="
                            updateSegmentOverride(idx, {
                              minutes: ($event.target as HTMLInputElement).value === '' ? undefined : Number(($event.target as HTMLInputElement).value),
                            })
                          "
                        />
                        <span class="text-[#7B91A1]">分鐘</span>
                      </span>
                    </label>

                    <div class="grid grid-cols-[76px_1fr] items-center gap-3">
                      <span class="text-[#5D7485]">中間留空檔</span>
                      <div class="flex items-center gap-1.5">
                        <input
                          :value="getSegmentOverride(idx).bufferMinutes ?? ''"
                          type="number"
                          min="0"
                          max="360"
                          placeholder="0"
                          aria-label="插入空檔分鐘數"
                          class="h-11 sm:h-9 w-20 rounded-lg border border-[#D7E1E8] bg-white px-2 text-center font-mono-num text-[16px] sm:text-[12px] text-[#1E3240] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]/50"
                          @change="
                            updateSegmentOverride(idx, {
                              bufferMinutes: ($event.target as HTMLInputElement).value === '' ? undefined : Number(($event.target as HTMLInputElement).value),
                            })
                          "
                        />
                        <span class="text-[#7B91A1]">分鐘</span>
                      </div>
                      <span aria-hidden="true"></span>
                      <div class="flex items-center gap-1.5">
                        <button
                          v-for="preset in [15, 30, 60]"
                          :key="`buf-${idx}-${preset}`"
                          type="button"
                          class="inline-flex min-w-[52px] items-center justify-center border border-[#D7E1E8] bg-white px-2 font-mono-num text-[#5D7485] transition-colors hover:border-[#4A6B5D] hover:text-[#4A6B5D] btn-h-md"
                          @click="updateSegmentOverride(idx, { bufferMinutes: (getSegmentOverride(idx).bufferMinutes || 0) + preset })"
                        >
                          +{{ preset }}
                        </button>
                      </div>
                    </div>
                  </div>
                </section>

                <!-- 第二組：其他（導航／套票／插入／補連結，跟時間無關的動作） -->
                <section
                  aria-label="其他"
                  class="mt-4 border-t border-[#E1EAF0] pt-3.5"
                >
                  <h4 class="text-[11px] font-semibold tracking-wide text-[#7B91A1]">
                    其他
                  </h4>

                  <div class="mt-2.5 grid grid-cols-2 gap-2">
                    <a
                      v-if="getNaverSegmentUrl(idx)"
                      :href="getNaverSegmentUrl(idx)"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="inline-flex items-center justify-center border border-[#4A6B5D]/40 bg-white px-3 font-medium text-[#4A6B5D] transition-colors hover:border-[#4A6B5D] hover:text-[#1E3240] btn-h-md"
                    >
                      Naver Map 導航 <ExternalIcon />
                    </a>

                    <!-- 直接在兩站之間就地插入景點或早／午／晚餐 -->
                    <button
                      type="button"
                      class="inline-flex items-center justify-center border px-3 font-medium transition-colors btn-h-md"
                      :class="
                        openInsertAtIdx === idx + 1
                          ? 'border-[#1E3240] bg-[#1E3240] text-[#F4F7F9]'
                          : 'border-[#D7E1E8] bg-white text-[#5D7485] hover:border-[#B84A27] hover:text-[#B84A27]'
                      "
                      @click="
                        openInsertAtIdx =
                          openInsertAtIdx === idx + 1 ? null : idx + 1
                      "
                    >
                      {{ openInsertAtIdx === idx + 1 ? "取消插入" : "＋ 在此插入" }}
                    </button>

                    <!-- 已標記於此路段的套票：整列顯示，名稱靠左、購票與移除靠右 -->
                    <span
                      v-if="getSegmentPass(idx)"
                      class="col-span-2 flex min-h-[44px] sm:min-h-[36px] items-center gap-2 rounded-lg border border-[#4A6B5D]/40 bg-[#E3ECE6] px-3 font-medium text-[#4A6B5D]"
                    >
                      <span class="min-w-0 flex-1 truncate">套票：{{ getSegmentPass(idx)?.name.split("（")[0] }}</span>
                      <a
                        :href="getPlannerPassUrl(getSegmentPass(idx)!)"
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        class="shrink-0 underline underline-offset-2 hover:text-[#1E3240]"
                      >
                        購票 <ExternalIcon />
                      </a>
                      <button
                        type="button"
                        class="btn-h-sm btn-icon-sm text-[#7B91A1] hover:text-[#B84A27]"
                        aria-label="移除此段套票標記"
                        @click="setSegmentPass(idx, null)"
                      >
                        ×
                      </button>
                    </span>

                    <!-- 尚未標記時，在調整面板裡一鍵標記套票 -->
                    <button
                      v-else-if="cityRecommendedPasses.length > 0"
                      type="button"
                      class="inline-flex items-center justify-center border border-dashed border-[#C9D6DF] bg-white px-3 text-[#7B91A1] transition-colors hover:border-[#4A6B5D] hover:text-[#4A6B5D] btn-h-md"
                      @click="
                        openSegmentPickerIdx =
                          openSegmentPickerIdx === idx ? null : idx
                      "
                    >
                      {{ openSegmentPickerIdx === idx ? "取消選擇" : "+ 此段使用套票" }}
                    </button>

                    <button
                      v-if="
                        getSegmentBetween(idx)?.distanceKm === 0 &&
                        getSegmentBetween(idx)?.minutes === 0
                      "
                      type="button"
                      class="col-span-2 inline-flex items-center justify-center border border-[#D7E1E8] bg-white px-3 font-medium text-[#4A6B5D] transition-colors hover:border-[#4A6B5D] hover:text-[#1E3240] btn-h-md"
                      @click="openRelocatePanel(idx + 1)"
                    >
                      補 Google Maps 連結
                    </button>
                  </div>
                </section>

                <!-- 恢復自動是次要動作：面板底部靠右的安靜文字按鈕，不跟主要控制搶版面 -->
                <div
                  v-if="getSegmentBetween(idx)?.hasOverride"
                  class="mt-3 flex justify-end border-t border-[#E1EAF0] pt-2"
                >
                  <button
                    type="button"
                    class="inline-flex items-center px-2 text-[#B84A27] underline-offset-4 hover:underline btn-h-md"
                    @click="updateSegmentOverride(idx, { mode: undefined, minutes: undefined, bufferMinutes: undefined, bufferLabel: undefined })"
                  >
                    恢復自動
                  </button>
                </div>
              </div>

              <!-- 就地展開：先選類型（景點 / 早餐 / 午餐 / 晚餐），再直接用 Google Maps 風格搜尋框搜真實地點或餐廳 -->
              <div
                v-if="openInsertAtIdx === idx + 1 && !isReadonly"
                class="mb-2 space-y-2.5 rounded-xl bg-[#F4F7F9] px-3 py-3"
              >
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="inline-flex flex-wrap gap-1 rounded-full bg-white p-1">
                    <button
                      v-for="opt in [
                        { key: 'spot', label: '景點' },
                        { key: 'breakfast', label: '早餐' },
                        { key: 'lunch', label: '午餐' },
                        { key: 'dinner', label: '晚餐' },
                        { key: 'hotel', label: '住宿' },
                      ] as const"
                      :key="`kind-${idx}-${opt.key}`"
                      type="button"
                      class="inline-flex items-center rounded-full px-3 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]/50 btn-h-md"
                      :class="
                        inlineInsertKind === opt.key
                          ? opt.key === 'spot'
                            ? 'bg-[#1E3240] text-[#F4F7F9]'
                            : opt.key === 'hotel'
                              ? 'bg-[#4A6B5D] text-[#F4F7F9]'
                              : 'bg-[#B84A27] text-[#F4F7F9]'
                          : 'text-[#5D7485] hover:bg-[#F4F7F9]'
                      "
                      @click="inlineInsertKind = opt.key"
                    >
                      {{ opt.label }}
                    </button>
                  </div>

                  <button
                    v-if="inlineInsertKind !== 'spot' && inlineInsertKind !== 'hotel'"
                    type="button"
                    class="text-[11px] text-[#7B91A1] hover:text-[#1E3240] underline underline-offset-4"
                    @click="insertMealAt(idx + 1, inlineInsertKind)"
                  >
                    還沒決定餐廳？先放空位
                  </button>
                </div>

                <PlaceAutocomplete
                  :city-id="state.cityId"
                  :city-label="currentCityLabel"
                  :near-lat="place.lat"
                  :near-lng="place.lng"
                  :near-label="place.name"
                  :exclude-ids="currentDay?.placeIds || []"
                  :placeholder="
                    inlineInsertKind === 'spot'
                      ? `搜尋${currentCityLabel}景點或地標，從下拉選單點選插入...`
                      : inlineInsertKind === 'hotel'
                        ? `搜尋${currentCityLabel}飯店名稱或貼上飯店地址...`
                        : `搜尋${currentCityLabel}${
                            inlineInsertKind === 'breakfast'
                              ? '早餐'
                              : inlineInsertKind === 'lunch'
                                ? '午餐'
                                : '晚餐'
                          }餐廳名稱，從下拉選單點選插入...`
                  "
                  @select="(p, isCustom) => insertPlaceAt(idx + 1, p, isCustom)"
                />
              </div>

              <!-- 原地展開的套票快速選擇列 -->
              <div
                v-if="openSegmentPickerIdx === idx && !isReadonly"
                class="mb-2 flex flex-wrap gap-1.5 rounded-xl bg-[#F4F7F9] px-3 py-3"
              >
                <button
                  v-for="pass in cityRecommendedPasses"
                  :key="`pick-${idx}-${pass.id}`"
                  type="button"
                  class="inline-flex items-center rounded-full border border-[#D7E1E8] bg-white px-3 font-medium text-[#1E3240] transition-colors hover:border-[#4A6B5D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]/50 btn-h-md"
                  @click="setSegmentPass(idx, pass.id)"
                >
                  {{ pass.name.split("（")[0] }}
                  <span class="font-mono-num text-[10px] text-[#B84A27] ml-1">{{
                    pass.priceText
                  }}</span>
                </button>
              </div>
              </div>
            </div>
          </div>

          <button
            v-if="!isReadonly && workbenchMode === 'planning'"
            type="button"
            class="flex w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#9DB8A8] bg-[#E3ECE6]/50 px-4 py-3.5 text-sm font-semibold text-[#385347] transition-colors hover:border-[#4A6B5D] hover:bg-[#E3ECE6]"
            @click="openAddSheet(currentDayPlaces.length)"
          >
            ＋ 加景點到這天最後
          </button>

          <!-- 回程機場等待只在這裡講一次：幾點到、幾點飛、中間等多久；等太久就建議晚出發 -->
          <div
            v-if="lastAirportWait"
            class="ml-[18px] sm:ml-[20px] pl-3 border-l-2 border-[#4A6B5D] py-1.5 text-[12px] leading-relaxed"
          >
            <p class="text-[#385347]">✈ {{ lastAirportWait.text }}</p>
            <p v-if="lastAirportWait.suggestionText" :class="lastAirportWait.risky ? 'font-semibold text-[#B84A27]' : 'text-[#7B91A1]'">
              {{ lastAirportWait.suggestionText }}
            </p>
          </div>

          <FlightTimelineEvent v-if="returnFlightEvent" :event="returnFlightEvent" />

          <!-- 最後一天若缺少回程機場，提供一鍵補上返程機場按鈕 -->
          <div
            v-if="!isReadonly && isLastDayMissingAirport && cityAirportPlace"
            class="border border-dashed border-[#C9D6DF] bg-[#F4F7F9] px-4 py-3 flex items-center justify-between gap-3 text-xs"
          >
            <span class="text-[#5D7485]">
              最後一天尚未安排前往 <strong>{{ cityAirportPlace.name }}</strong>
            </span>
            <button
              type="button"
              class="shrink-0 border border-[#4A6B5D] bg-white hover:bg-[#4A6B5D] text-[#4A6B5D] hover:text-[#F4F7F9] font-medium px-3 transition-colors btn-h-sm"
              @click="appendReturnAirport"
            >
              + 補上回程機場
            </button>
          </div>
        </div>
      </section>

      <!-- 右側：旅途模式顯示手繪風互動時間地圖；行前規劃顯示真實街道地圖與地點資料庫 -->
      <aside
        class="lg:col-span-5 space-y-6 lg:sticky lg:top-24"
        :class="mobileStep3Tab !== 'timeline' ? 'block' : 'hidden lg:block'"
      >
        <!-- 功能①：旅途模式顯示手繪風 SVG 互動時間地圖（依當地時間與滑桿移動小頭像） -->
        <div :class="mobileStep3Tab === 'map' ? 'block' : 'hidden lg:block'">
          <HandDrawnJourneyMap
            v-if="workbenchMode === 'ontrip'"
            :stops="delayedStops"
            :active-minutes="activeJourneyMinutes"
            :is-preview-mode="previewTimeMinutes !== null"
            :tz-label="destinationNow.tzLabel"
            :day-number="currentDay?.dayNumber || 1"
            :journey-context="journeyContext"
            @update:preview-minutes="previewTimeMinutes = $event"
            @select-stop="handleSelectHandDrawnStop"
          />

          <MapRouteMapPreview
            v-if="workbenchMode === 'planning'"
            :places="previewOptimizedOnMap && routeSuggestion.hasImprovement ? routeSuggestion.optimizedPlaces : currentDayPlaces"
            :compare-places="previewOptimizedOnMap && routeSuggestion.hasImprovement ? currentDayPlaces : undefined"
            :stay-minutes-by-index="
              previewOptimizedOnMap && routeSuggestion.hasImprovement
                ? undefined
                : delayedStops.map((s) => s.stayMinutes)
            "
            :title="
              previewOptimizedOnMap && routeSuggestion.hasImprovement
                ? `DAY ${String(currentDay?.dayNumber || 1).padStart(2, '0')} 動線差異對比`
                : `DAY ${String(currentDay?.dayNumber || 1).padStart(2, '0')} 即時動線`
            "
            :travel-mode="state.transportMode"
            @select-place="handleSelectMapPlace"
          />
        </div>

        <div
          v-if="workbenchMode === 'planning' && !isReadonly"
          class="paper-panel p-5 space-y-3.5"
          :class="mobileStep3Tab === 'places' ? 'block' : 'hidden lg:block'"
        >
          <div
            class="flex items-baseline justify-between gap-2 border-b border-[#D7E1E8] pb-3"
          >
            <h2 class="text-xs font-semibold tracking-wide text-[#1E3240]">
              {{ currentCityLabel }} 地點資料庫
            </h2>
            <span class="font-mono-num text-[11px] text-[#7B91A1]">
              {{ availablePlaces.length }} PLACES
            </span>
          </div>

          <!-- Google Maps 風格快速搜尋並點選加入任意真實地點（依距離當日最新景點由近到遠排序） -->
          <PlaceAutocomplete
            :city-id="state.cityId"
            :city-label="currentCityLabel"
            :custom-city="state.customDestination"
            :near-lat="sidebarAnchorPlace?.lat"
            :near-lng="sidebarAnchorPlace?.lng"
            :near-label="sidebarAnchorPlace?.name"
            :exclude-ids="currentDay?.placeIds || []"
            :placeholder="`搜尋${currentCityLabel}任何景點、餐廳，或貼 Google Maps 連結...`"
            @select="handleAutocompleteSelect"
          />

          <!-- 從 IG 連結或複製攻略文案批次匯入（抽離至 PlannerIgImportPanel.vue） -->
          <PlannerIgImportPanel
            :city-id="state.cityId"
            :custom-destination="state.customDestination"
            :readonly="isReadonly"
            @import-candidates="handleImportIgCandidates"
          />

          <p
            v-if="geocodeFeedback"
            class="text-[11px] text-[#4A6B5D] bg-[#E3ECE6] border border-[#4A6B5D]/25 px-2.5 py-1.5"
          >
            {{ geocodeFeedback }}
          </p>

          <!-- 該城市內的分類快速篩選 -->
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="cat in cityPlaceCategories"
              :key="`cat-${cat}`"
              type="button"
              class="px-2 border transition-colors btn-h-sm"
              :class="
                activePlaceCategory === cat
                  ? 'bg-[#1E3240] text-[#F4F7F9] border-[#1E3240]'
                  : 'bg-white text-[#5D7485] border-[#D7E1E8] hover:border-[#1E3240]'
              "
              @click="activePlaceCategory = cat"
            >
              {{ cat === "all" ? "全部" : cat }}
            </button>
          </div>

          <input
            aria-label="篩選或輸入任何新地點名稱..."
            v-model="searchQuery"
            type="search"
            placeholder="篩選或輸入任何新地點名稱..."
            class="input input-sm w-full text-xs"
          />

          <!-- 當搜尋關鍵字不在本地庫時，直接提供免 Key 線上真實定位並加入按鈕 -->
          <div
            v-if="searchQuery.trim() && availablePlaces.length === 0"
            class="border border-dashed border-[#C9D6DF] bg-[#F4F7F9] p-3.5 text-center space-y-2.5"
          >
            <p class="text-xs text-[#5D7485]">
              本地庫尚無「<strong class="text-[#1E3240]">{{ searchQuery.trim() }}</strong>」
            </p>
            <button
              type="button"
              :disabled="geocodingCustom"
              class="btn-h-md btn-h-rect w-full bg-[#4A6B5D] hover:bg-[#3A574B] text-[#F4F7F9] font-medium transition-colors disabled:opacity-50"
              @click="searchAndAddCustomPlace"
            >
              {{
                geocodingCustom
                  ? "正在透過 OpenStreetMap 抓取真實座標..."
                  : `免費定位並加入「${searchQuery.trim()}」`
              }}
            </button>
          </div>

          <ul class="divide-y divide-[#E6EEF3] max-h-72 overflow-y-auto pr-1">
            <li
              v-for="place in availablePlaces"
              :key="place.id"
              class="py-2.5 flex items-center justify-between gap-3"
            >
              <div class="min-w-0">
                <p class="text-xs font-semibold text-[#1E3240] truncate">
                  {{ place.name }}
                </p>
                <p class="font-mono-num text-[11px] text-[#7B91A1] mt-0.5">
                  {{ displayCategoryLabel(place.category) ? `${displayCategoryLabel(place.category)} · ` : "" }}建議待 {{ formatDurationZh(place.stayMinutes) }}
                </p>
              </div>
              <button
                type="button"
                class="btn btn-pill shrink-0 font-medium btn-sm btn-h-sm"
                @click="addPlaceToCurrentDay(place.id)"
              >
                + 加入
              </button>
            </li>
          </ul>
        </div>

        <!-- 本城市適用交通套票速查（自動隨切換城市更新） -->
        <div
          v-if="cityRecommendedPasses.length > 0"
          class="paper-panel p-5 space-y-3.5"
        >
          <div class="border-b border-[#D7E1E8] pb-2.5 space-y-1">
            <p
              class="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#4A6B5D] font-semibold"
            >
              交通套票 · {{ currentCityLabel }}
            </p>
            <h2 class="text-xs font-semibold text-[#1E3240]">
              本路線常用交通套票
            </h2>
            <p class="text-[11px] text-[#7B91A1]">
              可一鍵套用到本日全部路段，或於左側移動線單獨指定。
            </p>
          </div>

          <ul class="divide-y divide-[#E6EEF3]">
            <li
              v-for="pass in cityRecommendedPasses"
              :key="`planner-pass-${pass.id}`"
              class="py-3 first:pt-0 last:pb-0 space-y-2"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-xs font-semibold text-[#1E3240] leading-snug">
                    {{ pass.name }}
                  </p>
                  <p class="font-mono-num text-[10px] text-[#7B91A1] mt-0.5">
                    {{ pass.provider }} · {{ pass.priceText }}
                    <span
                      v-if="getPassUsedSegmentCount(pass.id) > 0"
                      class="text-[#4A6B5D] font-semibold ml-1"
                    >
                      · 已套用 {{ getPassUsedSegmentCount(pass.id) }} 段
                    </span>
                  </p>
                </div>
                <a
                  v-if="isPassOwned(pass.id) && normalizeTicketUrl(getOwnedPassLink(pass.id))"
                  :href="normalizeTicketUrl(getOwnedPassLink(pass.id))"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="shrink-0 bg-[#4A6B5D] hover:bg-[#3A574B] text-[#F4F7F9] font-medium px-2.5 transition-colors btn-h-sm"
                >
                  開啟票券 <ExternalIcon />
                </a>
                <span
                  v-else-if="isPassOwned(pass.id)"
                  class="shrink-0 bg-[#E3ECE6] border border-[#4A6B5D]/40 text-[#4A6B5D] text-[11px] font-semibold px-2 py-1"
                >
                  ✓ 已持有
                </span>
                <a
                  v-else
                  :href="getPlannerPassUrl(pass)"
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  class="btn btn-pill shrink-0 font-medium btn-sm btn-h-sm"
                  @click="
                    trackEvent('click_affiliate', {
                      offer_id: pass.id,
                      provider: pass.provider,
                      source_page: `planner:${state.cityId}`,
                    })
                  "
                >
                  購票 <ExternalIcon />
                </a>
              </div>

              <!-- 已持有此套票時，提供購買／憑證網址輸入欄 -->
              <div v-if="isPassOwned(pass.id) && !isReadonly" class="pt-0.5">
                <input
            aria-label="貼上套票購買／電子憑證網址"
                  :value="getOwnedPassLink(pass.id)"
                  type="url"
                  placeholder="貼上套票購買／電子憑證網址（點右上可直接開啟）"
                  class="input input-sm w-full text-[11px]"
                  @input="updateOwnedPassLink(pass.id, ($event.target as HTMLInputElement).value)"
                />
              </div>

              <div v-if="!isReadonly" class="flex items-center justify-between gap-2">
                <button
                  type="button"
                  class="text-[11px] underline underline-offset-2 transition-colors"
                  :class="
                    isPassOwned(pass.id)
                      ? 'text-[#4A6B5D] font-semibold'
                      : 'text-[#7B91A1] hover:text-[#1E3240]'
                  "
                  @click="togglePassOwned(pass.id)"
                >
                  {{ isPassOwned(pass.id) ? "✓ 我已購買（點此取消）" : "我已購買此套票" }}
                </button>
                <button
                  type="button"
                  class="shrink-0 border font-medium px-2.5 transition-colors btn-h-sm"
                  :class="
                    isPassMarkedOnCurrentDay(pass.id)
                      ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#4A6B5D] hover:border-[#B84A27] hover:text-[#B84A27]'
                      : 'border-[#C9D6DF] bg-white text-[#1E3240] hover:border-[#4A6B5D] hover:text-[#4A6B5D]'
                  "
                  @click="togglePassOnCurrentDay(pass.id)"
                >
                  {{
                    isPassMarkedOnCurrentDay(pass.id)
                      ? `取消 D${currentDay?.dayNumber || 1} 套用`
                      : `套用到 D${currentDay?.dayNumber || 1} 全日`
                  }}
                </button>
              </div>
            </li>
          </ul>
        </div>
      </aside>
    </div>


      <!-- STEP03 底部固定列：DAY 切換＋下一步，滑到哪都看得到，不用捲回最上面換天 -->
      <div class="fixed inset-x-0 bottom-0 z-[45] border-t border-[#D7E1E8] bg-white/95 backdrop-blur-sm shadow-[0_-4px_16px_rgba(30,50,64,0.08)] print:hidden">
        <div class="max-w-6xl mx-auto px-3.5 sm:px-8 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center gap-2.5">
          <div class="relative flex-1 min-w-0">
          <nav
            ref="bottomDayTabsRef"
            aria-label="切換天數"
            class="flex w-full min-w-0 touch-pan-x items-center gap-1.5 overflow-x-auto overscroll-x-contain no-scrollbar pr-10 [-webkit-overflow-scrolling:touch]"
          >
            <button
              v-for="(day, idx) in state.days"
              :key="`bottom-day-tab-${day.dayNumber}`"
              :data-day-tab-idx="idx"
              type="button"
              class="shrink-0 whitespace-nowrap font-mono-num px-3 border transition-colors btn-h-md"
              :class="
                activeDayIndex === idx
                  ? 'bg-[#1E3240] text-[#F4F7F9] border-[#1E3240]'
                  : 'bg-white text-[#5D7485] border-[#D7E1E8] hover:border-[#1E3240]'
              "
              :aria-current="activeDayIndex === idx ? 'true' : undefined"
              @click="switchDay(idx)"
            >
              D{{ day.dayNumber }}
              <span v-if="formatTripDayDate(state.startDate, day.dayNumber)" class="ml-1 opacity-80">
                {{ formatTripDayDate(state.startDate, day.dayNumber)?.shortLabel }}
              </span>
            </button>
            <button
              v-if="!isReadonly"
              type="button"
              class="shrink-0 whitespace-nowrap px-3 border border-dashed border-[#C9D6DF] text-[#5D7485] hover:border-[#1E3240] hover:text-[#1E3240] transition-colors btn-h-md"
              @click="addDay"
            >
              + 一天
            </button>
          </nav>
          <div aria-hidden="true" class="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-white to-transparent"></div>
          </div>
          <button
            type="button"
            class="shrink-0 rounded-full bg-[#4A6B5D] hover:bg-[#3A574B] text-white px-5 sm:px-6 font-medium transition-colors btn-h-md whitespace-nowrap"
            title="下一步：手冊與帶走"
            @click="goToPlannerStep(4)"
          >
            下一步 →
          </button>
        </div>
      </div>
    </div>

      <!-- 編輯底部抽屜：點概覽站點／交通段開啟，風格同新增行程 sheet -->
      <Teleport to="body">
        <div v-if="sheetStopIdx !== null || sheetSegmentIdx !== null" class="fixed inset-0 z-[70] flex items-end justify-center bg-[#1E3240]/45 backdrop-blur-[2px] sm:items-center sm:p-4" @click.self="closeEditSheet">
          <div role="dialog" aria-modal="true" :aria-label="sheetStopIdx !== null ? '編輯站點' : '編輯交通段'" class="flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:max-w-lg sm:rounded-3xl">
            <div class="flex items-center gap-2 px-5 pt-5 pb-3">
              <h2 class="font-editorial flex-1 min-w-0 truncate text-lg font-bold text-[#1E3240]">
                <template v-if="sheetStopIdx !== null && currentDayPlaces[sheetStopIdx]">{{ getStopDisplayName(currentDayPlaces[sheetStopIdx], sheetStopIdx) }}</template>
                <template v-else-if="sheetSegmentIdx !== null">交通：{{ currentDayPlaces[sheetSegmentIdx] ? getStopDisplayName(currentDayPlaces[sheetSegmentIdx], sheetSegmentIdx) : '' }} → {{ currentDayPlaces[sheetSegmentIdx + 1] ? getStopDisplayName(currentDayPlaces[sheetSegmentIdx + 1], sheetSegmentIdx + 1) : '' }}</template>
              </h2>
              <button type="button" aria-label="關閉" class="btn-icon-sm inline-flex shrink-0 items-center justify-center rounded-full border border-[#D7E1E8] bg-white text-[#3C5464]" @click="closeEditSheet">×</button>
            </div>

            <div v-if="sheetStopIdx !== null && currentDayPlaces[sheetStopIdx]" data-scroll-lock-allow class="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pb-6">
              <p v-if="delayedStops[sheetStopIdx]" class="font-mono-num text-sm text-[#5D7485]">{{ minutesToHhmm(delayedStops[sheetStopIdx].actualStartMin) }} – {{ minutesToHhmm(delayedStops[sheetStopIdx].actualEndMin) }}・{{ getStopStayLabel(sheetStopIdx) }}</p>
              <div class="grid grid-cols-2 gap-3">
                <label class="block">
                  <span class="mb-1 block text-[11px] text-[#7B91A1]">指定開始時間（留空自動）</span>
                  <span class="flex items-center gap-1">
                    <input :value="currentDay?.stopStartOverrides?.[sheetStopIdx] || ''" type="time" class="input input-sm w-full" aria-label="指定開始時間" @change="setStopStartOverride(sheetStopIdx, ($event.target as HTMLInputElement).value)" />
                    <button v-if="currentDay?.stopStartOverrides?.[sheetStopIdx]" type="button" class="shrink-0 text-[#8FA4B3]" aria-label="清除指定開始時間" @click="setStopStartOverride(sheetStopIdx, '')">×</button>
                  </span>
                </label>
                <label class="block">
                  <span class="mb-1 block text-[11px] text-[#7B91A1]">停留分鐘</span>
                  <span class="flex items-center gap-1">
                    <button type="button" class="btn-h-sm shrink-0 rounded-full border border-[#D7E1E8] px-2" @click="adjustStopStay(sheetStopIdx, -5)">−5</button>
                    <input :value="getStopStayMinutes(sheetStopIdx)" type="number" min="5" max="600" class="input input-sm w-full text-center font-mono-num" aria-label="停留分鐘" @change="setStopStayExact(sheetStopIdx, ($event.target as HTMLInputElement).value)" />
                    <button type="button" class="btn-h-sm shrink-0 rounded-full border border-[#D7E1E8] px-2" @click="adjustStopStay(sheetStopIdx, 5)">+5</button>
                  </span>
                </label>
              </div>
              <div>
                <p class="mb-2 text-sm font-bold text-[#1E3240]">餐別</p>
                <div class="flex flex-wrap gap-2">
                  <button v-for="opt in STOP_MEAL_OPTIONS" :key="`sheet-meal-${opt.value}`" type="button"
                    class="rounded-full border px-3.5 py-2 text-sm transition-colors"
                    :class="getStopMealOverride(sheetStopIdx) === opt.value ? 'border-[#4A6B5D] bg-[#E3ECE6] font-semibold text-[#385347]' : 'border-[#D7E1E8] bg-white text-[#5D7485]'"
                    @click="setStopMealOverride(sheetStopIdx, opt.value)">{{ opt.value === 'auto' ? '自動（依時間）' : opt.label }}</button>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <label class="block"><span class="mb-1 block text-[11px] text-[#7B91A1]">顯示名稱</span>
                  <input :value="currentDay?.stopNameOverrides?.[sheetStopIdx] ?? ''" type="text" :placeholder="currentDayPlaces[sheetStopIdx].name" class="input input-sm w-full" @input="updateStopDisplayName(sheetStopIdx, ($event.target as HTMLInputElement).value)" /></label>
                <label class="block"><span class="mb-1 block text-[11px] text-[#7B91A1]">地點備註</span>
                  <input :value="currentDay?.stopNotes?.[sheetStopIdx] ?? ''" type="text" placeholder="出口、午休、退稅…" class="input input-sm w-full" @input="updateStopNote(sheetStopIdx, ($event.target as HTMLInputElement).value)" /></label>
              </div>
              <div class="flex flex-wrap gap-2 border-t border-[#E6EEF3] pt-4">
                <button type="button" class="rounded-full border border-[#D7E1E8] px-3.5 py-2 text-sm text-[#5D7485]" @click="toggleStopLock(sheetStopIdx)">{{ delayedStops[sheetStopIdx]?.isLocked ? '解除鎖定' : '鎖定此站' }}</button>
                <button type="button" :disabled="sheetStopIdx === 0" class="rounded-full border border-[#D7E1E8] px-3.5 py-2 text-sm text-[#5D7485] disabled:opacity-30" @click="movePlace(sheetStopIdx, -1); sheetStopIdx--">↑ 上移</button>
                <button type="button" :disabled="sheetStopIdx >= currentDayPlaces.length - 1" class="rounded-full border border-[#D7E1E8] px-3.5 py-2 text-sm text-[#5D7485] disabled:opacity-30" @click="movePlace(sheetStopIdx, 1); sheetStopIdx++">↓ 下移</button>
                <button type="button" class="rounded-full border border-[#D7E1E8] px-3.5 py-2 text-sm text-[#5D7485]" @click="expandedStopIdx = sheetStopIdx; closeEditSheet()">更多編輯（票券／定位）</button>
                <button type="button" class="rounded-full border border-[#E8CFC4] px-3.5 py-2 text-sm text-[#B84A27]" @click="const i = sheetStopIdx; closeEditSheet(); removePlaceAt(i)">移除此站</button>
              </div>
            </div>

            <div v-else-if="sheetSegmentIdx !== null" data-scroll-lock-allow class="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pb-6">
              <p class="text-sm text-[#5D7485]">{{ getSegmentBetween(sheetSegmentIdx)?.plainText || `約 ${getSegmentBetween(sheetSegmentIdx)?.minutes} 分鐘・${getSegmentBetween(sheetSegmentIdx)?.distanceKm.toFixed(1)} 公里` }}</p>
              <div>
                <p class="mb-2 text-sm font-bold text-[#1E3240]">交通方式</p>
                <div class="flex flex-wrap gap-2">
                  <button v-for="opt in [{value:'walk',label:'步行'},{value:'transit',label:'地鐵 / 大眾運輸'},{value:'car',label:'計程車 / 自駕'}] as const" :key="opt.value" type="button"
                    class="rounded-full border px-3.5 py-2 text-sm transition-colors"
                    :class="getSegmentBetween(sheetSegmentIdx)?.displayMode === opt.value ? 'border-[#4A6B5D] bg-[#E3ECE6] font-semibold text-[#385347]' : 'border-[#D7E1E8] bg-white text-[#5D7485]'"
                    @click="setSegmentMode(sheetSegmentIdx, opt.value)">{{ opt.label }}</button>
                  <button type="button" class="rounded-full border border-[#D7E1E8] bg-white px-3.5 py-2 text-sm text-[#5D7485]" @click="setSegmentMode(sheetSegmentIdx, undefined)">跟隨全天</button>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <label class="block"><span class="mb-1 block text-[11px] text-[#7B91A1]">移動分鐘（留空自動）</span>
                  <input :value="getSegmentOverride(sheetSegmentIdx).minutes ?? ''" type="number" min="0" max="300" placeholder="自動" class="input input-sm w-full text-center font-mono-num" @change="updateSegmentOverride(sheetSegmentIdx, { minutes: ($event.target as HTMLInputElement).value === '' ? undefined : Number(($event.target as HTMLInputElement).value) })" /></label>
                <label class="block"><span class="mb-1 block text-[11px] text-[#7B91A1]">中間留空檔（分鐘）</span>
                  <input :value="getSegmentOverride(sheetSegmentIdx).bufferMinutes ?? ''" type="number" min="0" max="360" placeholder="0" class="input input-sm w-full text-center font-mono-num" @change="updateSegmentOverride(sheetSegmentIdx, { bufferMinutes: ($event.target as HTMLInputElement).value === '' ? undefined : Number(($event.target as HTMLInputElement).value) })" /></label>
              </div>
              <div class="flex flex-wrap gap-2 border-t border-[#E6EEF3] pt-4">
                <button type="button" class="rounded-full border border-[#D7E1E8] px-3.5 py-2 text-sm text-[#5D7485]" @click="editingSegmentIdx = sheetSegmentIdx; closeEditSheet()">更多編輯（套票／插入／導航）</button>
                <button v-if="getSegmentBetween(sheetSegmentIdx)?.hasOverride" type="button" class="rounded-full border border-[#E8CFC4] px-3.5 py-2 text-sm text-[#B84A27]" @click="updateSegmentOverride(sheetSegmentIdx, { mode: undefined, minutes: undefined, bufferMinutes: undefined, bufferLabel: undefined })">恢復自動</button>
              </div>
            </div>
          </div>
        </div>
        <div v-if="addSheetInsertIdx !== null" class="fixed inset-0 z-[70] flex items-end justify-center bg-[#1E3240]/45 backdrop-blur-[2px] sm:items-center sm:p-4" @click.self="closeAddSheet">
          <!-- 接近滿版高度：搜尋欄固定在上、結果列表佔滿剩餘高度獨立捲動，鍵盤彈出也看得到多筆 -->
          <div role="dialog" aria-modal="true" aria-label="加景點" class="flex h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:h-[min(88dvh,46rem)] sm:max-w-lg sm:rounded-3xl">
            <div class="flex shrink-0 items-center justify-between px-5 py-4">
              <h3 class="text-base font-bold text-[#1E3240]">加景點{{ addSheetInsertIdx >= currentDayPlaces.length ? '到這天最後' : `到第 ${addSheetInsertIdx} 站之後` }}</h3>
              <button type="button" aria-label="關閉" class="btn-h-sm btn-icon-sm rounded-full border border-[#D7E1E8] text-[#5D7485]" @click="closeAddSheet">×</button>
            </div>
            <div class="flex min-h-0 flex-1 flex-col gap-4 px-5 pb-6">
              <div class="flex shrink-0 flex-wrap gap-2">
                <button v-for="opt in [{key:'spot',label:'景點'},{key:'breakfast',label:'早餐'},{key:'lunch',label:'午餐'},{key:'dinner',label:'晚餐'},{key:'hotel',label:'住宿'}] as const" :key="opt.key" type="button"
                  class="rounded-full border px-3.5 py-2 text-sm transition-colors"
                  :class="inlineInsertKind === opt.key ? 'border-[#4A6B5D] bg-[#E3ECE6] font-semibold text-[#385347]' : 'border-[#D7E1E8] bg-white text-[#5D7485]'"
                  @click="inlineInsertKind = opt.key">{{ opt.label }}</button>
              </div>
              <PlaceAutocomplete
                fill
                :city-id="state.cityId"
                :city-label="currentCityLabel"
                :near-lat="currentDayPlaces[Math.max(0, Math.min(addSheetInsertIdx, currentDayPlaces.length) - 1)]?.lat"
                :near-lng="currentDayPlaces[Math.max(0, Math.min(addSheetInsertIdx, currentDayPlaces.length) - 1)]?.lng"
                :near-label="currentDayPlaces[Math.max(0, Math.min(addSheetInsertIdx, currentDayPlaces.length) - 1)]?.name"
                :exclude-ids="currentDay?.placeIds || []"
                :placeholder="`搜尋${currentCityLabel}景點、餐廳或地標…`"
                @select="handleAddSheetSelect"
              />
              <button v-if="inlineInsertKind !== 'spot' && inlineInsertKind !== 'hotel'" type="button" class="shrink-0 self-start text-xs text-[#7B91A1] underline underline-offset-4" @click="handleAddSheetMeal">還沒決定餐廳？先放空位</button>
            </div>
          </div>
        </div>
      </Teleport>

    <!-- ==================== STEP 4：總覽、手機出門手冊、Excel 與分享共編 ==================== -->
    <section v-if="plannerStep === 4" class="space-y-5">
      <!-- 旅程完成摘要卡 -->
      <div class="paper-panel p-5 sm:p-6 space-y-4">
        <div>
          <p class="font-mono-num text-[11px] text-[#4A6B5D] font-semibold">STEP 04</p>
          <h2 class="text-lg font-bold text-[#1E3240] mt-0.5">行程準備完成</h2>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div class="rounded-xl bg-[#F4F7F9] p-3">
            <p class="text-[11px] text-[#7B91A1]">目的地與天數</p>
            <p class="font-semibold text-[#1E3240] mt-1">{{ currentCityLabel }} · {{ state.days.length }} 天</p>
          </div>
          <div class="rounded-xl bg-[#F4F7F9] p-3">
            <p class="text-[11px] text-[#7B91A1]">已排景點與餐廳</p>
            <p class="font-mono-num font-semibold text-[#1E3240] mt-1">共 {{ totalStopsCount }} 站</p>
          </div>
          <div class="rounded-xl bg-[#F4F7F9] p-3">
            <p class="text-[11px] text-[#7B91A1]">航班狀態</p>
            <p class="font-semibold text-[#1E3240] mt-1 truncate">
              {{ state.flight ? (state.flight.outboundAirline || state.flight.outboundFlightNo || "已填寫") : "未填寫" }}
            </p>
          </div>
          <div class="rounded-xl bg-[#F4F7F9] p-3">
            <p class="text-[11px] text-[#7B91A1]">住宿飯店</p>
            <p class="font-semibold text-[#1E3240] mt-1">
              {{ allHotels.length > 0 ? `已填 ${allHotels.length} 間` : "未填寫" }}
            </p>
          </div>
        </div>
      </div>

      <!-- 4 種帶走與分享方式 -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <!-- ① 手機出門手冊 PWA -->
        <div class="paper-panel p-5 flex flex-col justify-between gap-4">
          <div class="space-y-1.5">
            <p class="text-[11px] font-semibold text-[#4A6B5D]">出國當天專用</p>
            <h3 class="text-base font-bold text-[#1E3240]">開啟手機出門手冊（可存成 App）</h3>
            <p class="text-[#5D7485] leading-relaxed">
              出發倒數、導航，離線也能看。
            </p>
          </div>
          <button
            type="button"
            class="btn-h-md w-full bg-[#4A6B5D] hover:bg-[#3A574B] text-white font-medium transition-colors"
            @click="handleOpenTripGuide"
          >
            開啟出門手冊 <ExternalIcon />
          </button>
        </div>

        <!-- ② 匯出 Excel / 精美手冊 -->
        <div class="paper-panel p-5 flex flex-col justify-between gap-4">
          <div class="space-y-1.5">
            <p class="text-[11px] font-semibold text-[#4A6B5D]">檔案備份與列印</p>
            <h3 class="text-base font-bold text-[#1E3240]">匯出 Excel（.xlsx）或精美旅遊手冊</h3>
            <p class="text-[#5D7485] leading-relaxed">
              Excel 或 PDF，備份列印都方便。
            </p>
          </div>
          <button
            type="button"
            class="btn btn-brand btn-pill w-full font-medium btn-h-md"
            @click="showExportModal = true"
          >
            開啟匯出預覽 <ExternalIcon />
          </button>
        </div>

        <!-- ③ 分享給旅伴 / 免登入雲端共編 -->
        <div class="paper-panel p-5 md:col-span-2 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p class="text-[11px] font-semibold text-[#4A6B5D]">分享與共編</p>
              <h3 class="text-base font-bold text-[#1E3240]">傳給旅伴一起看、一起排</h3>
            </div>
            <span class="text-[11px] text-[#7B91A1]">
              ☁ 雲端同步
            </span>
          </div>

          <div v-if="creatingCloudTrip" class="py-3">
            <LoadingSpinner size="md" label="正在準備雲端同步連結…" />
          </div>
          <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div class="rounded-xl bg-[#F4F7F9] border border-[#D7E1E8] p-3.5 space-y-2">
              <p class="font-semibold text-[#1E3240]">① 給旅伴看（只能看、會自動更新）</p>
              <div class="flex items-center gap-2">
                <input
            aria-label="給旅伴看的唯讀連結"
                  :value="tripGuideShareUrl"
                  type="text"
                  readonly
                  class="input input-sm flex-1 min-w-0 text-[11px]"
                />
                <button
                  type="button"
                  class="btn btn-brand btn-pill shrink-0 font-medium btn-sm btn-h-sm"
                  @click="copyCloudLink('trip')"
                >
                  {{ copiedLinkType === "trip" ? "✓ 已複製" : "複製" }}
                </button>
              </div>
            </div>

            <div v-if="collabEditShareUrl" class="rounded-xl bg-[#E3ECE6]/45 border border-[#4A6B5D]/30 p-3.5 space-y-2">
              <p class="font-semibold text-[#1E3240]">② 邀請旅伴一起排（免登入共編）</p>
              <div class="flex items-center gap-2">
                <input
            aria-label="邀請旅伴共編的連結"
                  :value="collabEditShareUrl"
                  type="text"
                  readonly
                  class="input input-sm flex-1 min-w-0 text-[11px]"
                />
                <button
                  type="button"
                  class="shrink-0 rounded-full bg-[#4A6B5D] text-white px-3.5 font-medium btn-h-sm"
                  @click="copyCloudLink('collab')"
                >
                  {{ copiedLinkType === "collab" ? "✓ 已複製" : "複製共編" }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Step 4 底部導覽 -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <button
          type="button"
          class="rounded-full border border-[#C9D6DF] bg-white hover:border-[#1E3240] text-[#5D7485] hover:text-[#1E3240] px-3 sm:px-5 font-medium transition-colors btn-h-md w-full sm:w-auto min-w-0 whitespace-nowrap"
          @click="goToPlannerStep(3)"
        >
          ← 回到第 3 步修改景點
        </button>
        <button
          v-if="!isReadonly"
          id="publish-toggle"
          type="button"
          class="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#C9D6DF] bg-white hover:border-[#1E3240] px-4 text-xs font-medium text-[#3C5464] btn-h-md scroll-mt-32"
          :aria-expanded="showPublishPanel"
          @click="togglePublishPanel"
        >
          公開分享這份行程
          <ChevronIcon :open="showPublishPanel" />
        </button>
      </div>
    </section>

    <!-- 操作完成即時回饋 Toast（含一鍵復原） -->
    <Teleport to="body">
      <div
        v-if="actionToast"
        class="fixed bottom-[calc(1.5rem+var(--planner-bottom-bar-h,0px))] left-1/2 -translate-x-1/2 z-50 rounded-full bg-[#1E3240] text-white px-4 py-2.5 shadow-lg flex items-center gap-3 text-xs"
      >
        <span>{{ actionToast.message }}</span>
        <button
          v-if="actionToast.canUndo"
          type="button"
          class="rounded-full bg-white/15 hover:bg-white/25 px-2.5 font-medium btn-h-sm"
          @click="handleUndo"
        >
          復原
        </button>
      </div>
    </Teleport>

    <!-- 雜誌風格精美行程表輸出與 PDF 列印預覽視窗 -->
    <TripExportModal
      :open="showExportModal"
      :state="state"
      :city-label="currentCityLabel"
      @close="showExportModal = false"
    />

    <!-- 刪除／下架等破壞性操作確認 -->
    <ConfirmDialog
      :open="pendingConfirm !== null"
      :title="pendingConfirm?.title || ''"
      :message="pendingConfirm?.message || ''"
      :confirm-label="pendingConfirm?.confirmLabel || '刪除'"
      @confirm="handlePendingConfirm"
      @cancel="pendingConfirm = null"
    />

    <!-- 分享與免登入雲端共編彈窗（抽離至 PlannerShareCollabModal.vue） -->
    <PlannerShareCollabModal
      :open="showShareCollabModal"
      :creating="creatingCloudTrip"
      :trip-guide-share-url="tripGuideShareUrl"
      :collab-edit-share-url="collabEditShareUrl"
      :copied-link-type="copiedLinkType"
      :cloud-storage-mode="cloudStorageMode"
      @close="showShareCollabModal = false"
      @copy="copyCloudLink"
      @open-guide="handleOpenTripGuide"
    />
  </div>
</template>
