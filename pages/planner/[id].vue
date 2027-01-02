<script setup lang="ts">
import CloseIcon from "~/components/ui/CloseIcon.vue";
import AppIcon from "~/components/ui/AppIcon.vue";
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import { useTripPwaManifest } from "~/composables/usePwaManifest";
import { normalizeTicketUrl } from "~/utils/sharedLinks";
import { copyText } from "~/utils/clipboard";
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import PlaceMapLink from "~/components/ui/PlaceMapLink.vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import ArrowRightIcon from "~/components/ui/ArrowRightIcon.vue";
// 懶載入（拆 Planner 第一期）：進到該步／該模式才載 chunk，不進 planner 初始包
import TripProgressCard from "~/components/planner/TripProgressCard.vue";
const ManualCopySheet = defineAsyncComponent(() => import("~/components/ui/ManualCopySheet.vue"));
const TripExportModal = defineAsyncComponent(() => import("~/components/planner/TripExportModal.vue"));
import PlannerAdjustDaySheet from "~/components/planner/PlannerAdjustDaySheet.vue";
import PlannerPlaceholderHotelSheet from "~/components/planner/PlannerPlaceholderHotelSheet.vue";
import PlannerStepTabs from "~/components/planner/PlannerStepTabs.vue";
import PlannerTodoList from "~/components/planner/PlannerTodoList.vue";
import PlannerPrivateNote from "~/components/planner/PlannerPrivateNote.vue";
import PlannerDayHeader from "~/components/planner/PlannerDayHeader.vue";
import AffiliateCompareButtons from "~/components/ui/AffiliateCompareButtons.vue";
import { dayTourHint } from "~/utils/stopAffiliateHints";
import PlannerMeetupSheet from "~/components/planner/PlannerMeetupSheet.vue";
import PlannerAddRouteSheet from "~/components/planner/PlannerAddRouteSheet.vue";
import {
  dayContentStopCounts,
  extractRouteDay,
  insertRouteDay,
  routeMatchesTrip,
  suggestRouteTarget,
  type RouteDay,
  type RouteInsertMode,
} from "~/utils/routeDayInsert";
import { buildRouteDaysFromText, defaultRouteTextTargets } from "~/utils/routeTextImport";
import { applyOwnTripToPlan, buildOwnTripFromText, defaultStartDateNote, resolveImportedStartDate, type OwnTripSelection } from "~/utils/ownTripImport";
import { meetupLabel, meetupPlaceSuggestions, sanitizeMeetup } from "~/utils/dayMeetup";
import PlannerAddPlaceSheet from "~/components/planner/PlannerAddPlaceSheet.vue";
const PlannerTicketSheet = defineAsyncComponent(() => import("~/components/planner/PlannerTicketSheet.vue"));
import PlannerStep1 from "~/components/planner/PlannerStep1.vue";
import PlannerStep2 from "~/components/planner/PlannerStep2.vue";
import PublishCoverPicker from "~/components/planner/PublishCoverPicker.vue";
import { getItineraryCover } from "~/utils/itineraryCover";
import BookingImportSheet from "~/components/planner/BookingImportSheet.vue";
import PlannerRouteTextImportSheet, { type RouteTextImportSelection } from "~/components/planner/PlannerRouteTextImportSheet.vue";
import PlannerPlacePicker from "~/components/planner/PlannerPlacePicker.vue";
import PlannerCityPasses from "~/components/planner/PlannerCityPasses.vue";
import PlannerDayTicketsCard from "~/components/planner/PlannerDayTicketsCard.vue";
import PlannerTimelineList from "~/components/planner/PlannerTimelineList.vue";
import PlannerStopEditPanel from "~/components/planner/PlannerStopEditPanel.vue";
import PlannerReorderSheet from "~/components/planner/PlannerReorderSheet.vue";
import PlannerSegmentEditPanel from "~/components/planner/PlannerSegmentEditPanel.vue";
import PlannerStep3MobileTabs from "~/components/planner/PlannerStep3MobileTabs.vue";
import PlannerFlightWindowBar from "~/components/planner/PlannerFlightWindowBar.vue";
import PlannerDaySummaryBar from "~/components/planner/PlannerDaySummaryBar.vue";
import PlannerReorderNotice from "~/components/planner/PlannerReorderNotice.vue";
// 第 4 步才用到：懶載入
const PlannerStep4Tickets = defineAsyncComponent(() => import("~/components/planner/PlannerStep4Tickets.vue"));
import PlannerStep3Map from "~/components/planner/PlannerStep3Map.vue";
import PlannerSanityAlerts from "~/components/planner/PlannerSanityAlerts.vue";
import PlannerShareCopyButton from "~/components/planner/PlannerShareCopyButton.vue";
import { ensureShareBaseline, setShareBaseline } from "~/utils/shareCopyDiff";
import PlannerRouteComparisonCard from "~/components/planner/PlannerRouteComparisonCard.vue";
import PlannerShareCollabModal from "~/components/planner/PlannerShareCollabModal.vue";
import PlannerTripSwitcherSheet from "~/components/planner/PlannerTripSwitcherSheet.vue";
import PlannerWishPoolSheet from "~/components/planner/PlannerWishPoolSheet.vue";
import PlannerSplitSheet from "~/components/planner/PlannerSplitSheet.vue";
import { useTripWishes } from "~/composables/useTripWishes";
import { useDayWeather } from "~/composables/useDayWeather";
import { rainAlert } from "~/utils/dayWeather";
const OwnedPassSourceForm = defineAsyncComponent(() => import("~/components/planner/OwnedPassSourceForm.vue"));
import LoadingSpinner from "~/components/ui/LoadingSpinner.vue";
import ConfirmDialog from "~/components/ui/ConfirmDialog.vue";
import SegmentModeIcon from "~/components/planner/SegmentModeIcon.vue";
import TimelineConnector from "~/components/planner/TimelineConnector.vue";
import { FLIGHT_TIME_PRESETS } from "~/utils/flightPresets";
import { cleanOpenHours, formatOpenHoursLabel, isKoreanMonthlyClosedStore, parseClosedWeekdays, isClosedOnWeekday } from "~/utils/openHours";
import { timeSlotWarning } from "~/utils/timeSlot";
import { effectiveHoursClash, reorderAddsTimeIssues, reorderTimeIssueDiff } from "~/utils/stopTimeIssues";
import { displayCategoryLabel } from "~/utils/categoryLabel";
import { countTripStops, countDayStops } from "~/utils/myTrips";
import {
  minutesToHhmm,
  stopStayLabel,
} from "~/utils/scheduleDelay";
import { getPlaceById } from "~/data/places";
import { plannerDayCost } from "~/utils/dayBudget";
import { dayTransportCost } from "~/utils/transitFare";
import { shortPlaceName } from "~/utils/placeName";
import { autoDayTitle, dayTitleBody, shouldAutoRetitle } from "~/utils/autoDayTitle";
import {
  BUILTIN_DESTINATION_PROFILES,
  isKnownDestination,
  registerDestinationLookup,
  resolveDestinationCountry,
  getDestinationCurrency,
} from "~/utils/destination";
import {
  TRAVEL_STYLES,
  buildAutoGeneratedTrip,
  customDestinationAirportPlace,
  fetchAiCityPlaces,
  newVariantSeed,
  plannerDaysSignature,
  regenerateInputFrom,
  type AutoGenerateTripInput,
} from "~/utils/autoGenerateTrip";
import { preferredScrollBehavior } from "~/utils/motion";
import { recentGenerationSignatures, rememberGeneration } from "~/utils/recentGenerations";
import { refillEdgeDaysForFlight } from "~/utils/edgeDayRefill";
import { isSameArrivalAirport } from "~/utils/flightTimeline";
import { firstUnlocatedStopIndex, isUnlocatedStopAt } from "~/utils/unlocatedStop";
import { buildPlaceSearchLink } from "~/utils/placeMapLink";
import { retitleForDestination } from "~/utils/tripTitle";
import {
  classifyPass,
  passCoversStop,
} from "~/utils/ticketBinding";
import { passBuyWhere } from "~/utils/passBuyWhere";
import { resolveSegmentDisplay } from "~/utils/segmentDisplay";
import { isPlaceholderHotelPlace } from "~/data/sampleHotels";
import { usePlannerStopReorder, type RouteSuggestionBlock } from "~/composables/usePlannerStopReorder";
import { usePlannerStopLocks, type StopLockSnapshot } from "~/composables/usePlannerStopLocks";
import { useAiCityPlacesLoader, usePlannerPlaceCatalog } from "~/composables/usePlannerPlaces";
import { usePersonalTickets } from "~/composables/usePersonalTickets";
import { usePlannerPasses } from "~/composables/usePlannerPasses";
import { clearStayNameOverrides, findStayForPlace, sameNameOtherStays, usePlannerHotels } from "~/composables/usePlannerHotels";
import { usePlannerFlight } from "~/composables/usePlannerFlight";
import { usePlannerBookingImport } from "~/composables/usePlannerBookingImport";
import { takePendingBookingImport } from "~/utils/pendingBookingImport";
import { buildDaySanityAlerts, type SanityAlert } from "~/utils/daySanityAlerts";
import { checkTripBeforePublish } from "~/utils/publishChecks";
import { usePlannerAdjustDay } from "~/composables/usePlannerAdjustDay";
import { useDestinationClock, usePlannerTimeline } from "~/composables/usePlannerTimeline";
import { usePlannerStopInsert } from "~/composables/usePlannerStopInsert";
import { usePlannerTripsSwitcher } from "~/composables/usePlannerTripsSwitcher";
import { usePlannerTripLoad } from "~/composables/usePlannerTripLoad";
import { usePlannerLiveTransit } from "~/composables/usePlannerLiveTransit";
import type { LiveTransitStep } from "~/utils/liveTransit";
import { clearStopMetadataAt, clonePlaceIntoPlan } from "~/utils/stopBuilders";
import { remapDayRecords } from "~/utils/dayEdits";
import { bestInsertIndex, scheduledDayNumbersByName, scheduledDaysOf } from "~/utils/stopPlacement";
import { suggestWishDay, wishToPlace } from "~/utils/tripWishes";
import { tripReadinessIssues, type ReadinessIssue } from "~/utils/tripReadiness";
import { localPlanRemovals, toLocalPlan } from "~/utils/localPlan";
import { comboParts } from "~/data/cityCombos";
import {
  DAY_TRAVEL_WARNING_MINUTES,
  calculateDistanceKm,
  computeDayTimeline,
  defaultDayStartMin,
  buildNaverMapDirectionsUrl,
  decodePlannerSharePayload,
  describeSegmentPlain,
  encodePlannerSharePayload,
  estimateTravelMinutes,
  formatDurationShortZh,
  evaluateDayEfficiency,
  formatTripDayDate,
  inferStopMealLabel,
  isAirportPlace,
  isHotelPlace,
  returnBaseLegLabel,
  isTransitPlaceholderPlace,
  segmentTimeAccounting,
  sanitizeSegmentMinutes,
  suggestOptimizedDayOrder,
} from "~/utils/routeMath";
import type {
  Place,
  PublicItinerary,
  DayMeetup,
  DestinationLookup,
  PlannerState,
  SegmentOverride,
  StopMealTag,
  TripWish,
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
    // 3 天跟建立表單的 initialDays 對齊：原本這裡是 1 天，同一個 app
    // 兩條路給兩個答案，而且 1 天的空白行程短到滑兩下就進網站頁尾。
    days: Array.from({ length: 3 }, (_, i) => ({
      dayNumber: i + 1,
      title: `第 ${i + 1} 天`,
      placeIds: [],
    })),
  };
}

const state = ref<PlannerState>(createDefaultState(plannerId.value));
// 景點查詢與推薦清單（內建地點庫、自訂景點、住宿、AI 景點；見 composables/usePlannerPlaces.ts）
const {
  resolvePlaceById,
  placePool,
  builtinRecommendedPlaces,
  currentAiPlaces,
  recommendedPlaces,
  tripExistingPlaces,
} = usePlannerPlaceCatalog(state);
// 目前第幾天同步進網址 ?day=（1 起算）：重新整理／分享連結停在同一天
const activeDayIndex = ref(Math.max(0, (Number(Array.isArray(route.query.day) ? route.query.day[0] : route.query.day) || 1) - 1));
const searchQuery = ref("");
const shareMessage = ref("");
const highlightedStopIndex = ref<number | null>(null);

// 4 步驟引導頁籤狀態（1: 基本與班機, 2: 住宿與租車, 3: 排景點與餐廳, 4: 分享與匯出）
// 步驟同步進網址 ?step=：重新整理、分享連結、瀏覽器上一頁／下一頁都回到同一步
type PlannerStep = 1 | 2 | 3 | 4;
// 本元件對應的行程 id（切換行程會 remount）：watcher／popstate 還原前先確認還在這份行程，
// 避免離開規劃器或切到別份行程時，舊元件把 step 寫進新頁面的網址
const initialPlannerId = plannerId.value;
function parsePlannerStepQuery(value: unknown): PlannerStep | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const n = Number(raw);
  return n === 1 || n === 2 || n === 3 || n === 4 ? (n as PlannerStep) : null;
}
const plannerStep = ref<PlannerStep>(parsePlannerStepQuery(route.query.step) ?? 1);
// GA 漏斗：每進一個步驟記一次（同一步連續觸發不重複），看使用者卡在哪一步
let lastTrackedPlannerStep = 0;
watch(plannerStep, (step) => {
  if (!import.meta.client || step === lastTrackedPlannerStep) return;
  lastTrackedPlannerStep = step;
  trackEvent("planner_step_view", { step, city: state.value?.cityId || "", days: state.value?.days?.length || 0 });
  if (step === 4) trackEvent("handbook_view", { source: "planner_step4", city: state.value?.cityId || "" });
}, { immediate: true });

// 延遲存檔：空白開始先不寫本機、不計入「我的行程」份數；
// 第一個實質編輯（加第 1 站／改標題／改日期／選目的地等）才正式存檔。
// 自動排產生的行程內容已實質，載入時直接啟用，照常存。
const draftSaveActivated = ref(false);

// 雲端免登入共編與同步狀態（建立、自動同步、衝突處理見 composables/usePlannerCloudSync.ts）。
// 必須放在前面：後面有 computed／watch（例如 usePlannerTripsSwitcher 的 hasSubstantive 檢查「是不是公開分享過的行程」）
// 在建立當下就會讀 cloudTripId，宣告在它們之後會丟 ReferenceError（登入且有公開行程時才會發生）。
const {
  cloudTripId,
  cloudEditKey,
  cloudVersion,
  cloudSyncStatus,
  cloudStorageMode,
  cloudConflictVersion,
  creatingCloudTrip,
  ensureCloudTrip,
  scheduleCloudSync,
  applyConflictLatest,
  keepMineOnConflict,
  conflictDifferences,
  startRemoteWatch,
  skipNextSync,
  isSkippingNextSync,
  markSyncedContent,
  hasUnsyncedChanges,
  flushScheduledSync,
} = usePlannerCloudSync({
  state,
  isReadonly,
  draftSaveActivated,
  plannerStep,
  onSynced: () => syncCurrentTripToGoogleAccount(),
  localDraftId: plannerId,
  onRemoteApplied: () => {
    afterPlanReplacedByCloud();
    showActionToast("旅伴剛更新了這份行程，已換成最新版");
  },
});

// 整份行程被換成雲端版（旅伴的新版本自動帶進來、衝突時改用旅伴的版本）後：
// 復原紀錄是舊版本的，按下去會把旅伴的修改蓋回去，清掉；天數變少時目前那天拉回範圍內
function afterPlanReplacedByCloud() {
  undoStack.value = [];
  if (activeDayIndex.value >= state.value.days.length) {
    activeDayIndex.value = Math.max(0, state.value.days.length - 1);
  }
}

// 加入主畫面時打開這份行程的出門手冊；還只在這台裝置的草稿沒有雲端版，維持打開首頁
useTripPwaManifest(() => cloudTripId.value);

// 用 history API 同步而非 router.push：建雲端行程後網址列 id 已用 replaceState 換成雲端 id，
// router 的 route 還停在舊 id，走 router 會把網址打回舊 id；history 寫法保留目前路徑與其他參數。
// 共編金鑰（?key=／#key=）一律不留在同步後的網址；data 帶入參數在已存檔後也可移除，
// 重新整理改讀本機／雲端最新版，不會被舊 data 蓋掉編輯。
function syncPlannerStepQuery(
  step: PlannerStep,
  mode: "push" | "replace",
  options?: { stripData?: boolean },
) {
  if (!import.meta.client) return;
  const url = new URL(window.location.href);
  url.searchParams.set("step", String(step));
  url.searchParams.set("day", String(activeDayIndex.value + 1));
  url.searchParams.delete("key");
  if (options?.stripData) url.searchParams.delete("data");
  url.hash = "";
  const target = `${url.pathname}${url.search}`;
  const current = `${window.location.pathname}${window.location.search}`;
  if (target === current && !window.location.hash) return;
  if (mode === "push") window.history.pushState(window.history.state, "", target);
  else window.history.replaceState(window.history.state, "", target);
}

// 載入完成決定初始步驟：網址有 ?step= 以網址為準（重新整理／分享連結），
// 沒有才用預設（有站點進時間軸、空白從 STEP1），並把步驟補進網址（replace，不多一筆歷史）
function setInitialPlannerStep(fallback: PlannerStep, options?: { stripData?: boolean }) {
  const step = parsePlannerStepQuery(route.query.step) ?? fallback;
  plannerStep.value = step;
  syncPlannerStepQuery(step, "replace", options);
  if (step === 4 && !isReadonly.value && !cloudTripId.value) {
    void ensureCloudTrip(false);
  }
}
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
// STEP1 想玩的類型：建立時選的帶入，這裡可改；影響景點排序，按「換一組」才看得出差別
function toggleInterest(id: string) {
  if (isReadonly.value) return;
  const current = state.value.interestIds || [];
  state.value.interestIds = current.includes(id)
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
function adjustMember(key: string, delta: number) {
  if (isReadonly.value) return;
  const m = ensureMembers();
  const total = m.adults + m.seniors + m.teens + m.kids + m.toddlers;
  if (delta < 0 && (((m as any)[key] || 0) <= 0 || total <= 1)) return;
  (m as any)[key] = Math.max(0, Math.min(12, ((m as any)[key] || 0) + delta));
}
const showMoreActions = ref(false);
// 整天概覽：主畫面每站只留時間／站名／停留，點站或交通段開底部抽屜編輯（同新增行程 sheet 風格）
const sheetStopIdx = ref<number | null>(null);
const sheetSegmentIdx = ref<number | null>(null);
function openStopSheet(idx: number) { if (!isReadonly.value) { sheetSegmentIdx.value = null; sheetStopIdx.value = idx; } }
function openSegmentSheet(idx: number) { if (!isReadonly.value) { sheetStopIdx.value = null; sheetSegmentIdx.value = idx; } }
function closeEditSheet() { sheetStopIdx.value = null; sheetSegmentIdx.value = null; }
// 抽屜按鈕不可在模板 inline handler 裡宣告 const 再引用：Vue 模板編譯器
// 不認得該區域變數，會把 i 編譯成元件屬性（undefined），刪站就靜默失敗。
// 一律先在這裡把 index 取出來再呼叫。
function removeSheetStop() {
  const idx = sheetStopIdx.value;
  if (idx === null) return;
  closeEditSheet();
  removePlaceAt(idx);
}
function insertAfterSheetSegment() {
  const idx = sheetSegmentIdx.value;
  if (idx === null) return;
  closeEditSheet();
  openAddSheet(idx + 1);
}
function relocateNextStopFromSegment() {
  const idx = sheetSegmentIdx.value;
  if (idx === null) return;
  // 進站、出站兩段都會算「路程待確認」：補定位要開沒定位的那一站（終點沒定位就開終點，否則是起點）
  const target = isStopUnlocated(idx + 1) || !isStopUnlocated(idx) ? idx + 1 : idx;
  openStopSheet(target);
  openRelocatePanel(target);
}
// 加景點搜尋抽屜：站間小膠囊「＋插入景點」與天末大虛線按鈕共用，記住要插入的位置
const addSheetInsertIdx = ref<number | null>(null);
// 票券試算抽屜（Step 3 膠囊／站點票券標籤共用入口）
const showTicketSheet = ref(false);
const ticketSheetFocusPassId = ref<string | null>(null);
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
        el.scrollIntoView({ behavior: preferredScrollBehavior(), block: "center" });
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
  // 遠距離站點會先跳確認，捲到新站要等真的加入後（onAdded）才做
  insertPlaceAt(i, place, isCustom, { onAdded: () => scrollToNewStop(i) });
}
function handleAddSheetMeal() {
  const i = addSheetInsertIdx.value ?? currentDayPlaces.value.length;
  const kind = inlineInsertKind.value;
  if (kind === "spot" || kind === "hotel") return;
  closeAddSheet();
  insertMealAt(i, kind);
  scrollToNewStop(i);
}
watch(activeDayIndex, () => {
  closeEditSheet();
  if (!import.meta.client) return;
  const url = new URL(window.location.href);
  if (url.searchParams.get("day") === String(activeDayIndex.value + 1)) return;
  url.searchParams.set("day", String(activeDayIndex.value + 1));
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
});

// 只排當地（一日遊、Pass 路線）沒有班機住宿，第二步只剩成員與行程設定
const PLANNER_STEPS = computed(() => [
  // 標題照每一步實際的內容寫：STEP 1 除了目的地日期，還有旅遊風格、想玩的類型與移動方式；
  // STEP 2 沒有「喜好」——旅遊風格和想玩的類型都在 STEP 1 改，移動方式也在 STEP 1。
  { step: 1 as const, short: "目的地", title: "目的地、日期與喜好" },
  state.value.tripKind === "local"
    ? { step: 2 as const, short: "成員設定", title: "同行成員與行程設定" }
    : { step: 2 as const, short: "班機住宿", title: "成員・班機・住宿" },
  { step: 3 as const, short: "時間軸", title: "時間軸排程" },
  { step: 4 as const, short: "傳給旅伴", title: "傳給旅伴" },
]);

const totalStopsCount = computed(() =>
  countTripStops(state.value.days, state.value.customPlaces)
);
const currentDayStopCount = computed(() =>
  countDayStops(currentDay.value, state.value.customPlaces)
);

// 手機版 Step 3 專屬分頁切換（時間軸｜地圖｜加地點），避免手機排程時上下狂滑才能看地圖或加站
const mobileStep3Tab = ref<"timeline" | "map" | "places">("timeline");
const mobileStep3TabsRef = ref<{ el: HTMLElement | null } | null>(null);
// 切分頁後捲回分頁列：不然人在時間軸深處點「地圖預覽」，地圖換到內容最上方、
// 人還停在舊捲動位置，只看到頁面最下面的套票與步驟按鈕，像地圖被擺在最下面。
function setMobileStep3Tab(tab: "timeline" | "map" | "places") {
  mobileStep3Tab.value = tab;
  if (!import.meta.client) return;
  nextTick(() => {
    const el = mobileStep3TabsRef.value?.el;
    if (!el) return;
    el.scrollIntoView({
      behavior: preferredScrollBehavior(),
      block: "start",
    });
  });
}

const plannerStepsRef = ref<HTMLElement | null>(null);
function goToPlannerStep(step: PlannerStep, options?: { sync?: "push" | "none" }) {
  const changed = plannerStep.value !== step;
  plannerStep.value = step;
  if (step === 4 && !isReadonly.value && !cloudTripId.value) {
    void ensureCloudTrip(false);
  }
  // 切步驟 push 一筆歷史，上一頁回上一步；點目前步驟只補齊網址不重複 push。
  // 上一頁／下一頁還原時 sync:'none'，不要再寫歷史蓋掉瀏覽器紀錄。
  if (options?.sync !== "none") {
    syncPlannerStepQuery(step, changed ? "push" : "replace");
  }
  if (!import.meta.client) return;
  // 等新步驟內容渲染完再捲：同步 scrollTo 會被內容高度變化／捲動錨定打斷，
  // 手機上看起來像按了下一步卻停在原地。捲到步驟頁籤列（scroll-mt 預留 sticky header）。
  nextTick(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = plannerStepsRef.value;
        if (!el) return;
        el.scrollIntoView({
          behavior: preferredScrollBehavior(),
          block: "start",
        });
      });
    });
  });
}

// 上一頁／下一頁還原步驟：history pushState 的紀錄 router 不一定會觸發 route 變化，
// 自己聽 popstate 讀網址 step；router 驅動的同頁導航（query 變化）則靠 watch 補上。
// 兩邊都只在步驟真的不同時動作，不會重複捲動。
function restorePlannerStepFromUrl(rawStep: unknown) {
  const step =
    parsePlannerStepQuery(rawStep) ?? (totalStopsCount.value > 0 ? 3 : 1);
  if (step !== plannerStep.value) goToPlannerStep(step, { sync: "none" });
  // 網址缺 step 或寫了無效值時補正，讓重新整理也停在同一步
  syncPlannerStepQuery(step, "replace");
}
function handlePlannerStepPopState() {
  const path = window.location.pathname;
  const onThisTrip =
    path === `/planner/${initialPlannerId}` ||
    (cloudTripId.value !== "" && path === `/planner/${cloudTripId.value}`);
  if (!onThisTrip) return;
  const params = new URLSearchParams(window.location.search);
  const dayParam = Number(params.get("day"));
  if (dayParam >= 1 && dayParam <= state.value.days.length) {
    activeDayIndex.value = dayParam - 1;
  }
  restorePlannerStepFromUrl(params.get("step"));
}
onMounted(() => {
  window.addEventListener("popstate", handlePlannerStepPopState);
});
onBeforeUnmount(() => {
  window.removeEventListener("popstate", handlePlannerStepPopState);
});
watch(
  () => route.query.step,
  (value) => {
    if (route.path !== `/planner/${initialPlannerId}`) return;
    restorePlannerStepFromUrl(value);
  },
);

// 破壞性刪除一律先跳確認對話框（白話寫明刪的是什麼），確認後才真的刪
interface PendingConfirm {
  title: string;
  message: string;
  confirmLabel: string;
  action: () => void | Promise<void>;
  // 只有刪整份行程／刪天這種畫面大改才捲回頂部；移除站點等留在原位置
  scrollTopAfter?: boolean;
  tone?: "danger" | "primary";
  cancelLabel?: string;
  // 加入遠距離站點後會自己捲到新站，不要再還原舊捲動位置蓋掉
  skipScrollRestore?: boolean;
  // 第三個選擇（例如改目的地時的「仍要修改」）
  secondaryLabel?: string;
  secondaryAction?: () => void | Promise<void>;
}
const pendingConfirm = ref<PendingConfirm | null>(null);

function askConfirm(
  title: string,
  message: string,
  confirmLabel: string,
  action: () => void | Promise<void>,
  options?: {
    scrollTopAfter?: boolean;
    tone?: "danger" | "primary";
    cancelLabel?: string;
    skipScrollRestore?: boolean;
    secondaryLabel?: string;
    secondaryAction?: () => void | Promise<void>;
  },
) {
  pendingConfirm.value = { title, message, confirmLabel, action, ...options };
}

async function handlePendingSecondary() {
  const pending = pendingConfirm.value;
  pendingConfirm.value = null;
  await pending?.secondaryAction?.();
}

async function handlePendingConfirm() {
  const pending = pendingConfirm.value;
  if (!pending) return;
  // 關窗前先記住原本捲動位置（抽屜／確認窗鎖定中 scrollY 是 0，要拿鎖存的值）
  const restoreY = getLockedScrollY() ?? window.scrollY;
  pendingConfirm.value = null;
  await pending.action();
  await nextTick();
  if (pending.skipScrollRestore) return;
  if (pending.scrollTopAfter) {
    window.scrollTo({ top: 0, behavior: preferredScrollBehavior() });
    return;
  }
  // 等內容高度變化（站點移除／建議卡收合）落定後，精準還原原本位置，不噴回頁頂
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      window.scrollTo({ top: restoreY, behavior: "auto" });
    });
  });
}

// 第 1 步選天數：一次改成 N 天。減掉的天數有站點時先問一次（列出會一起刪掉幾站），空天直接減
// 整趟的主要移動方式：每一天一起換（拿掉單天各自的設定），不用一天一天改
function setTripTransportMode(mode: "transit" | "car" | "taxi") {
  state.value.transportMode = mode;
  for (const day of state.value.days) delete day.transportMode;
}
const dayModeDiffersSomewhere = computed(() => {
  const current = currentDay.value?.transportMode || state.value.transportMode;
  return state.value.days.some((day) => (day.transportMode || state.value.transportMode) !== current);
});

function setDayCount(count: number) {
  if (isReadonly.value) return;
  const target = Math.min(14, Math.max(1, Math.round(count)));
  const current = state.value.days.length;
  if (target === current) return;
  if (target > current) {
    pushUndoSnapshot();
    for (let n = current + 1; n <= target; n++) {
      state.value.days.push({ dayNumber: n, title: `第 ${n} 天探索路線`, placeIds: [] });
    }
    return;
  }
  const removed = state.value.days.slice(target);
  const stopCount = removed.reduce((sum, d) => sum + countDayStops(d, state.value.customPlaces), 0);
  const doRemove = () => {
    pushUndoSnapshot();
    state.value.days.splice(target);
    if (activeDayIndex.value >= target) activeDayIndex.value = target - 1;
  };
  if (stopCount > 0) {
    const range = removed.length > 1 ? `第 ${target + 1}–${current} 天` : `第 ${current} 天`;
    askConfirm(`改成 ${target} 天？`, `${range}還有 ${stopCount} 個站點，改了之後這些站點會一起不見。`, "改成 " + target + " 天", doRemove);
    return;
  }
  doRemove();
}

// DAY 頁籤橫向捲動：選中的那天自動捲到完整可見（置中），不要被右邊切掉。
// 只捲頁籤容器本身，不用 scrollIntoView，避免連帶把整頁垂直捲動一起拉走。
const bottomDayTabsRef = ref<HTMLElement | null>(null);
const step3TopRef = ref<HTMLElement | null>(null);
function scrollActiveDayTabIntoView() {
  if (plannerStep.value !== 3) return;
  nextTick(() => {
    for (const container of [bottomDayTabsRef.value]) {
      const tab = container?.querySelector<HTMLElement>(
        `[data-day-tab-idx="${activeDayIndex.value}"]`,
      );
      if (!container || !tab) continue;
      container.scrollTo({
        left: tab.offsetLeft - (container.clientWidth - tab.clientWidth) / 2,
        behavior: preferredScrollBehavior(),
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
      step3TopRef.value?.scrollIntoView({
        behavior: preferredScrollBehavior(),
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
      "72px",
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
function togglePublishPanel() {
  // 0 站空白行程不能公開分享（已公開過的仍可打開下架）
  if (!showPublishPanel.value && totalStopsCount.value === 0 && !ownPublishedSlug.value) {
    showActionToast("先加入至少 1 個景點，再公開分享");
    return;
  }
  showPublishPanel.value = !showPublishPanel.value;
}
const publishAuthor = ref("");
const publishStyle = ref("");
const publishSummary = ref("");
const publishCoverUrl = ref("");
const publishCoverTripPreview = computed(() => ({
  slug: ownPublishedSlug.value || "",
  cityId: state.value.cityId,
  title: state.value.title,
  customDestination: state.value.customDestination,
  startDate: state.value.startDate,
  days: state.value.days.map((d) => ({
    dayNumber: d.dayNumber,
    title: d.title,
    summary: "",
    stops: d.placeIds.map((pid) => ({
      placeId: pid,
      name: resolvePlaceById(pid)?.name || pid,
      timeSlot: "",
      note: "",
    })),
  })),
}));
watch(showPublishPanel, (open) => {
  if (open && !publishCoverUrl.value) {
    publishCoverUrl.value = getItineraryCover(publishCoverTripPreview.value);
  }
});
const publishConsent = ref(false);
const publishChecksConfirmed = ref(false);
const publishChecksExpanded = ref(false);
// 公開到「行程靈感」的最低門檻：至少 3 個實際景點或餐廳（不含機場與住宿／住宿佔位）
const publishRealStopsCount = computed(() => {
  let count = 0;
  for (const day of state.value.days) {
    for (const id of day.placeIds) {
      const place = resolvePlaceById(id);
      if (!place) continue;
      if (returnBaseLegLabel(place)) continue;
      count += 1;
    }
  }
  return count;
});
const publishMeetsMinimum = computed(() => publishRealStopsCount.value >= 3);
// 發布前自動檢查（utils/publishChecks）：面板打開才跑，error 需勾確認才放行
const publishCheckIssues = computed(() =>
  showPublishPanel.value
    ? checkTripBeforePublish({
        state: state.value,
        resolvePlace: (id) => resolvePlaceById(id) || null,
        publishTexts: [publishSummary.value, publishStyle.value],
      })
    : [],
);
const publishCheckErrors = computed(() => publishCheckIssues.value.filter((i) => i.level === "error"));
const publishing = ref(false);
const publishError = ref("");
const publishedSlug = ref("");
// 重新整理後查回來的「這份行程已公開的那篇」：訪客沒有帳號清單可查，靠共編金鑰問伺服器。
// 跟 publishedSlug 分開，才不會一重新整理就又跳出「已公開刊登」的成功通知
const knownPublished = ref<{ slug: string; authorName: string; travelStyle?: string } | null>(null);
let knownPublishedFor = "";
async function lookupKnownPublished() {
  const id = cloudTripId.value;
  const key = cloudEditKey.value;
  if (!import.meta.client || !id || !key || isReadonly.value) return;
  if (knownPublishedFor === `${id}:${key}`) return;
  knownPublishedFor = `${id}:${key}`;
  try {
    const res = await $fetch<{ published: { slug: string; authorName: string; travelStyle?: string } | null }>(
      "/api/itineraries/lookup",
      { method: "POST", body: { plannerId: id, editKey: key } },
    );
    if (knownPublishedFor !== `${id}:${key}`) return;
    knownPublished.value = res?.published || null;
    if (knownPublished.value?.authorName && !publishAuthor.value.trim()) {
      publishAuthor.value = knownPublished.value.authorName;
    }
    // 旅遊風格標籤帶回已公開的那份：沒帶回會跳回預設詞，下次直接公開就蓋掉改好的標籤
    if (knownPublished.value?.travelStyle && !publishStyle.value.trim()) {
      publishStyle.value = knownPublished.value.travelStyle;
    }
  } catch {
    knownPublishedFor = "";
  }
}
watch([cloudTripId, cloudEditKey], () => {
  knownPublished.value = null;
  void lookupKnownPublished();
}, { immediate: true });

function defaultPublishStyle(): string {
  const days = state.value.days.filter((d) => d.placeIds.length > 0).length;
  if (travelStyleLabels.value.length) return travelStyleLabels.value.join("、");
  return days <= 1 ? "一日快閃" : days === 2 ? "週末小旅行" : "慢慢玩";
}

watch(showPublishPanel, async (open) => {
  if (!open) return;
  // 已公開過的先帶回公開頁上的標籤，查不到才用預設
  if (!publishStyle.value.trim() && knownPublished.value?.travelStyle) {
    publishStyle.value = knownPublished.value.travelStyle;
  }
  // 有登入：暱稱自動帶入（上次發布存的），並查這份行程是否已公開過
  await fetchAuthMe();
  if (authUser.value) {
    if (!publishAuthor.value.trim() && accountNickname.value) {
      publishAuthor.value = accountNickname.value;
    }
    await fetchPublished();
    if (!publishStyle.value.trim()) {
      const pid = cloudTripId.value || plannerId.value;
      const mine = myPublished.value.find(
        (item) => item.sourcePlannerId === pid || state.value.formerIds?.includes(item.sourcePlannerId),
      );
      if (mine?.travelStyle) publishStyle.value = mine.travelStyle;
    }
  }
  if (!publishStyle.value.trim()) {
    publishStyle.value = defaultPublishStyle();
  }
});

// 這份行程已公開、且發布者是自己時，可在這裡下架
const ownPublishedSlug = computed(() => {
  const pid = cloudTripId.value || plannerId.value;
  return (
    myPublished.value.find(
      (item) => item.sourcePlannerId === pid || state.value.formerIds?.includes(item.sourcePlannerId),
    )?.slug ||
    publishedSlug.value ||
    knownPublished.value?.slug ||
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
    if (knownPublished.value?.slug === slug) knownPublished.value = null;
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
  if (totalStopsCount.value === 0) {
    publishError.value = "先加入至少 1 個景點，再公開分享。";
    return;
  }
  if (!publishAuthor.value.trim()) {
    publishError.value = "請填寫作者署名（暱稱），公開頁會顯示這個名字。";
    return;
  }
  if (publishCheckErrors.value.length > 0 && !publishChecksConfirmed.value) {
    publishError.value = "發布前檢查有問題要先看：修好，或勾「我知道，還是要公開」。";
    return;
  }
  publishError.value = "";
  publishing.value = true;
  // 公開頁要綁這份行程的共編金鑰，之後只有拿得出金鑰的人（你和共編旅伴）能更新，別人不能覆蓋；
  // 還只存在這台裝置的草稿先存成雲端行程
  if (!cloudTripId.value || !cloudEditKey.value) {
    const ok = await ensureCloudTrip();
    if (!ok || !cloudEditKey.value) {
      publishing.value = false;
      publishError.value = "公開分享前要先把行程存到雲端，請確認網路連線後再試一次。";
      return;
    }
  }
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
          coverImageUrl: publishCoverUrl.value || undefined,
          cityId: state.value.cityId,
          customDestination: state.value.customDestination,
          startDate: state.value.startDate,
          transportMode: state.value.transportMode,
          // 只排當地（一日遊、Pass 路線）：公開頁不顯示登機證、住宿與返程提示
          tripKind: state.value.tripKind,
          carRental: state.value.carRental?.company ? { company: state.value.carRental.company } : undefined,
          // 重新投稿同一份行程時原地更新同一公開頁，不產生重複篇
          plannerId: cloudTripId.value || plannerId.value,
          // 本機草稿升級成雲端時換過 id：用舊 id 找回之前公開的那篇原地更新，不產生重複公開頁
          previousPlannerIds: state.value.formerIds?.length ? state.value.formerIds : undefined,
          // 共編金鑰證明編輯者身分，未登入也能原地更新自己已公開的頁面
          editKey: cloudEditKey.value || undefined,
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
    knownPublished.value = { slug: res.itinerary.slug, authorName: publishAuthor.value.trim(), travelStyle: publishStyle.value.trim() || defaultPublishStyle() };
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

// 操作復原堆疊（Ctrl+Z / Cmd+Z）與拖曳即時回饋 Toast
// 每一步同時記下各天的鎖定（以站點 index 為鍵、存在 localStorage），
// 復原時一起還原，否則重排後按復原，鎖定會停在錯的站上。
type UndoEntry = { plan: PlannerState; locks: StopLockSnapshot };
const undoStack = ref<UndoEntry[]>([]);
const actionToast = ref<{ message: string; canUndo: boolean } | null>(null);
let actionToastTimer: ReturnType<typeof setTimeout> | null = null;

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
    undoStack.value = [...undoStack.value.slice(-24), { plan: cloned, locks: captureStopLocks() }];
  } catch {
    // 忽略序列化錯誤
  }
}

function handleUndo() {
  if (isReadonly.value || undoStack.value.length === 0) return;
  const previous = undoStack.value[undoStack.value.length - 1];
  undoStack.value = undoStack.value.slice(0, -1);
  state.value = previous.plan;
  if (activeDayIndex.value >= state.value.days.length) {
    activeDayIndex.value = Math.max(0, state.value.days.length - 1);
  }
  restoreStopLocks(previous.locks);
  showActionToast("已復原上一步操作", undoStack.value.length > 0);
}

// ---- 換一組：自動排出來的行程，同條件換種子重排（品質守門在 buildAutoGeneratedTrip） ----
const regenerating = ref(false);
const canRegenerate = computed(() => !isReadonly.value && Boolean(state.value.autoGenerate?.input));

function handleRegenerate() {
  const meta = state.value.autoGenerate;
  if (!meta || regenerating.value) return;
  // 排完之後改過：先說清楚會蓋掉（可以復原）；沒動過就直接換
  if (meta.sig && meta.sig !== plannerDaysSignature(state.value)) {
    askConfirm(
      "整趟重排？",
      "D1 到最後一天都會換成新的排法，你改過的景點和順序會被換掉。換完不喜歡，按「復原」可以回到現在這組。",
      "整趟重排",
      () => doRegenerate(),
      { tone: "primary" },
    );
    return;
  }
  void doRegenerate();
}

async function doRegenerate() {
  const meta = state.value.autoGenerate;
  if (!meta) return;
  regenerating.value = true;
  try {
    // 條件從現在的 state 重建（見 regenerateInputFrom）：meta.input 是建立當下的快照，
    // 直接拿來用會把 STEP 1、2 改過的天數、日期、成員、風格都打回建立時的值。
    const input = regenerateInputFrom(meta.input as unknown as AutoGenerateTripInput, state.value);
    // 自訂目的地的景點池伺服器有快取：重抓拿到同一池，只換排法
    const aiPlaces = input.customDestination ? await fetchAiCityPlaces(input.customDestination) : undefined;
    const current = plannerDaysSignature(state.value);
    // 避開現在這組和最近排過的；生成器真的換不出新的才會回排過的
    const trial = buildAutoGeneratedTrip({
      ...input,
      aiPlaces,
      variantSeed: newVariantSeed(),
      avoidSignatures: [current, ...recentGenerationSignatures(input)],
    });
    const next = plannerDaysSignature(trial) !== current ? trial : null;
    if (!next) {
      showActionToast("這個條件能換的排法不多，排出來跟現在一樣");
      return;
    }
    pushUndoSnapshot();
    // 只換排出來的內容；這份行程的 id、名稱、雲端共編、匯入檢查等設定都留著。
    // transportMode 也要留：生成器會依目的地自己算一個，會把使用者在 STEP 1 選的蓋掉。
    const { id: _id, title: _title, transportMode: _mode, ...generated } = next;
    state.value = { ...state.value, ...generated };
    rememberGeneration(next);
    activeDayIndex.value = 0;
    trackEvent("auto_generate_variant", { city: input.customDestination ? "custom" : String(input.cityId), days: state.value.days.length });
    showActionToast(next.autoGenerate?.seed ? "已整趟重排" : "已換回最順的那組", true);
  } finally {
    regenerating.value = false;
  }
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

// 多行程管理：切換、刪除、新增空白行程、同步進 Google 帳號（見 composables/usePlannerTripsSwitcher.ts）
const {
  showTripsSwitcher,
  openTripMenuId,
  toggleTripMenu,
  savedTripsList,
  refreshSavedTripsList,
  syncCurrentTripToGoogleAccount,
  toggleTripsSwitcher,
  createBrandNewTrip,
  switchToSavedTrip,
  deleteSavedTrip,
} = usePlannerTripsSwitcher({
  state,
  isReadonly,
  plannerId,
  cloudTripId,
  cloudEditKey,
  totalStopsCount,
  publishedSlug,
  authUser,
  accountTrips,
  myPublished,
  fetchAuthMe,
  fetchPublished,
  unpublishItinerary,
  syncTripToAccount,
  removeTripFromAccount,
  ensureCloudTrip: () => ensureCloudTrip(),
  askConfirm,
  navigate: (path) => router.push(path),
});
const guestSavePromptDismissed = ref(false);

// 開頁載入（雲端 → data 參數 → 本機）與本機自動存檔（見 composables/usePlannerTripLoad.ts）
const { isInitialLoading, lastSavedAt, loadInitialTrip } = usePlannerTripLoad({
  state,
  plannerId,
  isReadonly,
  isCloudReadonly,
  totalStopsCount,
  draftSaveActivated,
  cloudTripId,
  cloudEditKey,
  cloudVersion,
  cloudSyncStatus,
  cloudStorageMode,
  skipNextSync,
  isSkippingNextSync,
  markSyncedContent,
  hasUnsyncedChanges,
  scheduleCloudSync,
  accountTrips,
  fetchAuthMe,
  syncCurrentTripToGoogleAccount,
  refreshSavedTripsList,
  setInitialPlannerStep,
  readLocation: () => ({
    hash: import.meta.client ? window.location.hash : "",
    queryKey: route.query.key,
    queryData: route.query.data,
  }),
  // 只清金鑰，保留 step 等其他參數，重新整理還停在同一步
  clearKeyFromUrl: () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("key");
    url.hash = "";
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
  },
  decodeSharePayload: decodePlannerSharePayload,
  onRestoredUnsynced: () => showActionToast("已接回上次還沒存上雲端的修改，正在同步"),
});

// 共編衝突：三種選法都先講清楚會換掉什麼，不默默丟掉任何一邊的修改
const conflictDiffText = () =>
  conflictDifferences.value.length ? `（${conflictDifferences.value.join("、")}）` : "";
function confirmUseTheirs() {
  askConfirm(
    "改用旅伴的版本？",
    `你這邊還沒存上去的修改${conflictDiffText()}會被換成旅伴的版本。想兩份都留，可以改按「另存我的版本」。`,
    "用旅伴的版本",
    () => {
      applyConflictLatest();
      afterPlanReplacedByCloud();
    },
    { tone: "danger" },
  );
}
function confirmKeepMine() {
  askConfirm(
    "改用你的版本？",
    `旅伴剛剛改的地方${conflictDiffText()}會被你的版本蓋掉，旅伴重新整理後會看到你的版本。`,
    "用我的版本",
    async () => {
      await keepMineOnConflict();
      if (cloudSyncStatus.value === "synced") showActionToast("已存成你的版本");
    },
    { tone: "danger" },
  );
}
// 兩份都留：我的版本另開成一份新行程（本機），這份共編行程改用旅伴的版本
function saveMineAsCopy() {
  const mine: PlannerState = {
    ...JSON.parse(JSON.stringify(state.value)),
    title: `${state.value.title || "未命名行程"}（我的版本）`,
  };
  const token = encodePlannerSharePayload(mine);
  applyConflictLatest();
  router.push(`/planner/fork-${Date.now().toString(36)}?data=${token}`);
}

const showShareCollabModal = ref(false);
const copiedLinkType = ref<"" | "trip" | "collab">("");
// 自動複製失敗時改開手動複製（ManualCopySheet），不默默沒反應
const manualCopy = ref<{ title: string; text: string } | null>(null);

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

let stopRemoteWatch: (() => void) | null = null;
onMounted(async () => {
  window.addEventListener("keydown", handleGlobalUndoKeydown);
  refreshSavedTripsList();
  const source = await loadInitialTrip();
  // 記下開啟行程當下的初始版本，供 Step 4「分享複製連結」自動算出前後差異對照
  ensureShareBaseline(state.value);
  if (source === "local" && route.query.publish === "1" && !isReadonly.value) {
    showPublishPanel.value = true;
  }
  // 共編：旅伴的修改自動帶進來（沒有雲端行程時每次檢查都直接略過）
  stopRemoteWatch = startRemoteWatch();
  void openAddRouteFromQuery();
  addPlaceFromQuery();
  openOwnImportFromQuery();
  void applyPendingBookingImport();
});

// 建立新行程時上傳的訂位截圖：表單只用了日期和班機時間，班號、飯店在這裡用同一套匯入填進去
async function applyPendingBookingImport() {
  if (!import.meta.client || isReadonly.value) return;
  const pending = takePendingBookingImport(state.value.id);
  if (pending) await applyBookingImport(pending);
}

// 從站點總覽「加進我的行程」進來：?addPlace=<placeId>
// 跟 addFrom 不同——那是整天攻略，這是單一站點。
// 放哪天交給 suggestWishDay（跟口袋清單同一套：先挑排得下、離當天其他站最近的），
// 插在那天的哪個位置交給 addPlaceToCurrentDay（bestInsertIndex + 可復原的 toast）。
function stripAddPlaceQuery() {
  if (!import.meta.client) return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("addPlace")) return;
  url.searchParams.delete("addPlace");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
}
function addPlaceFromQuery() {
  const placeId = typeof route.query.addPlace === "string" ? route.query.addPlace : "";
  if (!placeId) return;
  if (isReadonly.value) {
    stripAddPlaceQuery();
    showActionToast("這份行程是唯讀的，沒辦法加入");
    return;
  }
  const place = resolvePlaceById(placeId);
  if (!place) {
    stripAddPlaceQuery();
    showActionToast("找不到這個站點，可能已經更新了");
    return;
  }
  if (!state.value.days.length) {
    stripAddPlaceQuery();
    showActionToast("這份行程還沒有天數，先設好日期再加站點");
    return;
  }
  // suggestWishDay 在「沒有任何一天排得下」時仍會回最近的那天，只是標 full。
  // 不看這個旗標就直接插，會把站排到打烊後還一聲不吭
  //（橫濱紅磚倉庫 20:00 關，被排進 D2 22:23）。
  // 所以照口袋清單那套：有衝突先問，不要默默做。
  const suggestion = suggestWishDay(tripDayPlaces.value, place, (dayIndex) =>
    wishFitsDay(dayIndex, place),
  );
  const dayIndex = Math.min(
    Math.max(0, suggestion?.dayIndex ?? activeDayIndex.value),
    state.value.days.length - 1,
  );
  // 先把人帶到那一天的時間軸，對話框才有上下文
  activeDayIndex.value = dayIndex;
  if (plannerStep.value !== 3) plannerStep.value = 3;
  syncPlannerStepQuery(3, "replace");
  stripAddPlaceQuery();

  const clashes = wishInsertClashes(dayIndex, place) || [];
  if (!clashes.length) {
    addPlaceToCurrentDay(placeId);
    return;
  }
  askConfirm(
    `排進 D${dayIndex + 1} 會超過營業時間`,
    `${clashSummary(clashes)}。其他天也排不下，排進去後可以縮短停留或拿掉別站。`,
    `還是排進 D${dayIndex + 1}`,
    () => addPlaceToCurrentDay(placeId),
    { tone: "primary", cancelLabel: "先不加", skipScrollRestore: true },
  );
}

// 從攻略「把這天加到我的行程」進來：?addFrom=<slug>&addDay=<n>，開面板選放哪天
const addRouteDay = ref<RouteDay | null>(null);
const addRouteTarget = ref<{ mode: RouteInsertMode; dayIndex?: number }>({ mode: "new-end" });
const addRouteStopCounts = computed(() => dayContentStopCounts(state.value));
const addRouteDayLabels = computed(() => state.value.days.map((d) => `D${d.dayNumber}`));
const addRouteMismatch = computed(() => !!addRouteDay.value && !routeMatchesTrip(addRouteDay.value, state.value));
function stripAddRouteQuery() {
  if (!import.meta.client) return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("addFrom") && !url.searchParams.has("addDay")) return;
  url.searchParams.delete("addFrom");
  url.searchParams.delete("addDay");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
}
async function openAddRouteFromQuery() {
  const slug = typeof route.query.addFrom === "string" ? route.query.addFrom : "";
  const dayNumber = Number(route.query.addDay);
  if (!slug || !Number.isInteger(dayNumber) || dayNumber < 1) return;
  if (isReadonly.value) {
    stripAddRouteQuery();
    showActionToast("這份行程是唯讀的，沒辦法加入");
    return;
  }
  try {
    const itinerary = await $fetch<PublicItinerary>(`/api/itineraries/${encodeURIComponent(slug)}`);
    const picked = extractRouteDay(itinerary, dayNumber);
    if (!picked) {
      stripAddRouteQuery();
      showActionToast("這天沒有可以加入的景點");
      return;
    }
    addRouteTarget.value = suggestRouteTarget(state.value);
    addRouteDay.value = picked;
  } catch {
    stripAddRouteQuery();
    showActionToast("讀不到這篇攻略，請稍後再試");
  }
}
function closeAddRoute() {
  addRouteDay.value = null;
  stripAddRouteQuery();
}
function confirmAddRoute(target: { mode: RouteInsertMode; dayIndex?: number }) {
  const picked = addRouteDay.value;
  if (!picked || isReadonly.value) return closeAddRoute();
  pushUndoSnapshot();
  const { dayIndex, added } = insertRouteDay(state.value, picked, target);
  addRouteDay.value = null;
  stripAddRouteQuery();
  activeDayIndex.value = dayIndex;
  if (plannerStep.value !== 3) {
    plannerStep.value = 3;
  }
  syncPlannerStepQuery(3, "replace");
  showActionToast(`已把「${picked.title}」加到 D${state.value.days[dayIndex]?.dayNumber ?? dayIndex + 1}（${added} 站）`, true);
}

// 貼上網路行程（多天文字 → AI 分天 → 定位 → 加進行程），UI 在 PlannerRouteTextImportSheet.vue
const showRouteTextImport = ref(false);
// guide：加景點裡的「貼上整篇網路行程」；own：建立行程「我已經有行程，貼上來檢查」（?import=own）
const routeTextMode = ref<"guide" | "own">("guide");
function openRouteTextImport(mode: "guide" | "own") {
  routeTextMode.value = mode;
  showRouteTextImport.value = true;
}
// 從首頁「我已經有行程」(?import=own) 進來：取消且還沒建任何站就回首頁，
// 不要把人丟在剛建的空白 Step1（還多一份空白草稿要清）
const openedViaOwnImport = ref(false);
function closeRouteTextImport() {
  showRouteTextImport.value = false;
  if (openedViaOwnImport.value && totalStopsCount.value === 0 && !state.value.draftTouched) {
    openedViaOwnImport.value = false;
    router.push("/");
  }
}
const routeTextExistingPoints = computed(() => tripDayPlaces.value.flat().filter((p) => !isAirportPlace(p)));
function applyRouteTextImport(sel: RouteTextImportSelection) {
  if (isReadonly.value) return;
  const used = sel.days.filter((d) => d.target.mode !== "skip" && d.stops.length > 0);
  if (!used.length) return;
  const anyPoint = routeTextExistingPoints.value[0] || cityAirportPlace.value;
  const routeDays = buildRouteDaysFromText(used, {
    cityId: state.value.cityId,
    cityLabel: currentCityLabel.value,
    country: resolveDestinationCountry(state.value.cityId, state.value.customDestination) || state.value.customDestination?.trim() || "",
    customDestination: state.value.customDestination?.trim() || undefined,
    sourceTitle: sel.sourceTitle,
    fallback: anyPoint ? { lat: anyPoint.lat, lng: anyPoint.lng } : { lat: 0, lng: 0 },
  });
  pushUndoSnapshot();
  const touched: number[] = [];
  let added = 0;
  routeDays.forEach((rd, i) => {
    const t = used[i].target;
    if (t.mode === "skip") return;
    const res = insertRouteDay(state.value, rd, t);
    touched.push(res.dayIndex);
    added += res.added;
  });
  showRouteTextImport.value = false;
  if (!touched.length) return;
  // 匯入貼文行程後記下此刻作為「原本順序」基線，方便後續一鍵排順後分享差異對照
  setShareBaseline(state.value);
  activeDayIndex.value = touched[0];
  if (plannerStep.value !== 3) plannerStep.value = 3;
  syncPlannerStepQuery(3, "replace");
  const labels = Array.from(new Set(touched)).sort((a, b) => a - b).map((i) => `D${state.value.days[i]?.dayNumber ?? i + 1}`);
  showActionToast(`已加入 ${added} 站到 ${labels.join("、")}`, true);
}

// 貼上自己排好的行程：文章目的地是內建城市就切過去，其他當自訂目的地
const OWN_DEST_ALIASES: Record<string, Place["cityId"]> = { 大阪: "kansai", 京都: "kansai", 神戶: "kansai", 那霸: "okinawa", 濟州: "jeju" };
function ownTripDestination(dest?: string): { cityId: Place["cityId"]; customDestination?: string } | null {
  const d = dest?.trim();
  if (!d) return null;
  const builtin = (Object.keys(cityNameMap) as Place["cityId"][]).find((c) => cityNameMap[c] === d) || OWN_DEST_ALIASES[d];
  return builtin ? { cityId: builtin } : { cityId: state.value.cityId, customDestination: d };
}
function ownGeoContext(dest?: string) {
  const target = ownTripDestination(dest);
  if (!target) return { city: state.value.cityId, customCity: state.value.customDestination?.trim() || "" };
  return { city: target.cityId, customCity: target.customDestination || "" };
}

// 匯入後的檢查結果：每天跑一次跟時間軸上方同一套健檢（daySanityAlerts），彙總成一張清單
interface ImportCheckDay { dayIndex: number; alerts: SanityAlert[] }
const importCheck = ref<ImportCheckDay[] | null>(null);
const importCheckRef = ref<HTMLElement | null>(null);
// 原文沒寫、系統先補上的值（推算的起飛時間、沒寫的回程時間），檢查結果裡標出來；
// 出發日期那則依目前狀態即時算（defaultStartDateNote），使用者改掉日期後提醒跟著消失
const importFlightNotes = ref<string[]>([]);
const importFilledNotes = computed(() => {
  const dateNote = defaultStartDateNote(state.value);
  return [...(dateNote ? [dateNote] : []), ...importFlightNotes.value];
});
function collectAllDayAlerts(): ImportCheckDay[] {
  const keep = activeDayIndex.value;
  const out = state.value.days.map((_, i) => {
    activeDayIndex.value = i;
    return { dayIndex: i, alerts: [...daySanityAlerts.value] };
  });
  activeDayIndex.value = keep;
  return out;
}
const importCheckIssueDays = computed(() => (importCheck.value || []).filter((d) => d.alerts.length));
function jumpToImportCheck(dayIndex: number, stopIdx?: number) {
  activeDayIndex.value = dayIndex;
  if (typeof stopIdx === "number") nextTick(() => jumpToAlertStop(stopIdx));
}

function applyOwnTripImport(sel: OwnTripSelection & { destination?: string; startDate?: string }) {
  if (isReadonly.value) return;
  pushUndoSnapshot();
  const notes: string[] = [];
  const resolvedDate = resolveImportedStartDate(sel.startDate, state.value.startDate);
  state.value.startDate = resolvedDate.startDate;
  state.value.startDateIsDefault = resolvedDate.startDateIsDefault;
  const target = ownTripDestination(sel.destination);
  if (target) {
    state.value.cityId = target.cityId;
    state.value.customDestination = target.customDestination;
  }
  const located = sel.days.flatMap((d) => d.stops.map((s) => s.location)).find((l) => !!l);
  const result = buildOwnTripFromText(sel, {
    cityId: state.value.cityId,
    cityLabel: currentCityLabel.value,
    country: resolveDestinationCountry(state.value.cityId, state.value.customDestination) || state.value.customDestination?.trim() || "",
    fallback: located ? { lat: located.lat, lng: located.lng } : cityAirportPlace.value ? { lat: cityAirportPlace.value.lat, lng: cityAirportPlace.value.lng } : { lat: 0, lng: 0 },
    // 目的地資料查證過的機場（含到市區交通時間）優先，跟自動排行程用同一個
    knownAirport: state.value.customDestination?.trim()
      ? customDestinationAirportPlace(state.value.customDestination.trim(), state.value.cityId)
      : cityAirportPlace.value || null,
  });
  // 只換掉系統預設的標題，使用者自己取的名字不動
  const defaultTitle = !state.value.title || /^我的新行程$|^自訂行程/.test(state.value.title);
  applyOwnTripToPlan(state.value, result, { title: defaultTitle && sel.title ? sel.title : undefined });
  const f = state.value.flight;
  if (f?.arrivalTime && !f.outboundDepartTime) notes.push(`去程起飛時間：原文只寫 ${f.arrivalTime} 落地，登機證上的起飛時間是推算的`);
  if (f && !f.departureTime) notes.push("回程航班：原文沒寫起飛時間，先空著（待填），最後一天的行程沒辦法檢查趕不趕得上飛機");
  importFlightNotes.value = notes;
  state.value.draftTouched = true;
  // 貼上自己／網友排好的行程後，立刻記下「排順前」基線，供分享複製連結自動比對差異
  setShareBaseline(state.value);
  showRouteTextImport.value = false;
  activeDayIndex.value = 0;
  if (plannerStep.value !== 3) plannerStep.value = 3;
  syncPlannerStepQuery(3, "replace");
  trackEvent("paste_check_apply", { days: result.days.length, hotels: result.hotels.length, flight: result.flight ? 1 : 0 });
  nextTick(() => {
    importCheck.value = collectAllDayAlerts();
    const issues = importCheckIssueDays.value.length;
    showActionToast(issues ? `已建好 ${result.days.length} 天，有 ${issues} 天要注意，看檢查結果` : `已建好 ${result.days.length} 天，沒發現接不上或打烊的問題`, true);
    // 手機上頂部卡片就佔滿一屏：直接捲到檢查結果，不用自己往下滑找
    nextTick(() => {
      importCheckRef.value?.scrollIntoView({ behavior: preferredScrollBehavior(), block: "start" });
    });
  });
}

// ?import=own（建立行程「我已經有行程」、首頁 ?import=1 深連結）：直接打開貼上檢查
function openOwnImportFromQuery() {
  if (route.query.import !== "own" || !import.meta.client) return;
  const url = new URL(window.location.href);
  url.searchParams.delete("import");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
  if (isReadonly.value) return;
  trackEvent("paste_check_open", { source: typeof route.query.utm_campaign === "string" ? route.query.utm_campaign : "create" });
  openedViaOwnImport.value = true;
  openRouteTextImport("own");
}
onBeforeUnmount(() => stopRemoteWatch?.());

const currentDay = computed(
  () => state.value.days[activeDayIndex.value] || state.value.days[0],
);

const {
  showHotelEditor,
  allHotels,
  newHotelCheckInDay,
  newHotelCheckOutDay,
  newHotelNote,
  tonightHotel,
  showPlaceholderHotelSheet,
  applyHotelAllDays,
  openPlaceholderHotelSheet,
  removePlaceholderFromCurrentDay,
  setTripHotel,
  updateHotelStay,
  removeHotelStay,
  isHotelNode,
} = usePlannerHotels({ state, currentDay, isReadonly, askConfirm });

// 當日開跑時間預設值：跟時間軸同一套（defaultDayStartMin）。D1 有班機時，第一站是機場＝落地時間，
// 不是機場＝落地後出關領行李再出發；其餘天數 09:30
const effectiveCurrentDayStartTime = computed<string>({
  get() {
    if (!currentDay.value) return "09:30";
    if (currentDay.value.startTime) return currentDay.value.startTime;
    return minutesToHhmm(defaultDayStartMin(currentDay.value.dayNumber, state.value.flight, currentDayPlaces.value[0]));
  },
  set(val: string) {
    if (isReadonly.value || !currentDay.value) return;
    currentDay.value.startTime = val || undefined;
  },
});


// 產生單站專屬獨立 ID 並複製一份地點資料存入 customPlaces（見 utils/stopBuilders.ts）
function clonePlaceAsIndependentStop(
  basePlace: Place,
  targetPlan: PlannerState = state.value,
): Place {
  return clonePlaceIntoPlan(basePlace, targetPlan);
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

// 近郊一日遊日（富士山、鎌倉江之島、姬路、有馬）：第一個進入近郊區的站卡裡給一條跟團一日遊比價
const currentDayTour = computed(() => dayTourHint(currentDayPlaces.value));
// 交通段底下一行就好：區名已在上面的交通路線名裡，不重複寫
const DAY_TOUR_LABEL = "不想自己轉車？跟團一日遊・三家比價看看";
function trackDayTourClick(provider: string) {
  trackEvent("click_affiliate", { offer_id: "stop_hint_day-tour", provider, source_page: `planner_day_tour:${state.value.cityId}` });
}

const currentDayPlaces = computed<Place[]>(() => {
  if (!currentDay.value) return [];
  const nameOverrides = currentDay.value.stopNameOverrides || {};
  // 絕不濾掉解析不到的站：濾掉會讓畫面 idx 與 placeIds／各覆寫表 idx 錯位，
  // 刪站刪到前一站、指定時間與站名套到別站。改保留佔位站維持 1:1 對齊。
  return currentDay.value.placeIds.map((id, idx) => {
    const customName = nameOverrides[idx]?.trim();
    const base = resolvePlaceById(id);
    if (!base) {
      return {
        id,
        name: customName || "未命名站點",
        cityId: state.value.cityId,
        cityName: "",
        country: "",
        category: "景點",
        lat: 0,
        lng: 0,
        stayMinutes: 60,
        openHours: "",
        summary: "尚未定位，請補上地點資料",
        estimatedCostTwd: 0,
        tags: [],
      } as Place;
    }
    return customName ? { ...base, name: customName } : base;
  });
});

// 時間軸渲染 key：以站點 id 為主（同 id 重複出現時加出現次序），
// 不用陣列 index，刪站後 Vue 不會把舊卡片狀態套到下一站。
const currentDayStopKeys = computed<string[]>(() => {
  const seen = new Map<string, number>();
  return (currentDay.value?.placeIds || []).map((id) => {
    const n = seen.get(id) || 0;
    seen.set(id, n + 1);
    return n === 0 ? id : `${id}#${n}`;
  });
});

// 當天沒站時手機分頁列不顯示「＋加景點」（空狀態卡已有按鈕）；
// 若正停在加景點分頁切到空天（或刪到沒站），回到時間軸才看得到空狀態卡。
watch(
  () => currentDayPlaces.value.length,
  (count) => {
    if (count === 0 && mobileStep3Tab.value === "places") {
      mobileStep3Tab.value = "timeline";
    }
  },
);

// 計算當日實際日期與星期，並檢查某景點是否剛好撞上公休日
const currentDayDateInfo = computed(() =>
  formatTripDayDate(state.value.startDate, currentDay.value?.dayNumber || 1),
);

function getClosedDayWarning(place: Place): string | null {
  if ((place.openHours || "").includes("已歇業")) return "注意：此地點已歇業";
  // 韓國超市／百貨每月公休不是每週公休，舊資料誤標的週X公休不跳警告
  if (isKoreanMonthlyClosedStore(place.name)) return null;
  const wd = currentDayDateInfo.value?.weekdayChar;
  if (!wd || !place.openHours) return null;
  if (isClosedOnWeekday(place.openHours, wd)) {
    return `注意：當日為週${wd}，此景點可能公休`;
  }
  return null;
}

// 檢核排到的抵達／離開時間是否與景點營業時間衝突（尚未開門或已打烊）：
// 營業時間照當天月份（北海道神宮冬季 16:00 關）；沒衝突再看時段（夜景排上午、朝市排下午）
function getOpenHoursConflict(place: Place, idx: number): string | null {
  const stop = delayedStops.value[idx];
  if (!stop) return null;
  // 開門前到場排隊是正常排法（樂園、要領整理券的店），不跳「尚未開門」黃字（見 effectiveHoursClash）
  const clash = effectiveHoursClash(place, stop.actualStartMin, stop.actualEndMin, currentDayDateInfo.value?.month);
  if (!clash) return timeSlotWarning(place, stop.actualStartMin);
  if (clash.kind === "early") {
    // 分段營業卡在中間：講「剛結束」而不是「尚未開門」（自由軒午餐 14:00 收、14:15 到）
    if (clash.prevCloseMin != null) {
      return `錯過營業時段：此處 ${minutesToHhmm(clash.prevCloseMin)} 剛結束，下一段 ${minutesToHhmm(clash.openMin)} 才開（目前排 ${minutesToHhmm(stop.actualStartMin)} 抵達）`;
    }
    return `尚未開門：此處 ${minutesToHhmm(clash.openMin)} 才營業（目前排 ${minutesToHhmm(stop.actualStartMin)} 抵達）`;
  }
  return `超過營業時間：此處 ${minutesToHhmm(clash.closeMin)} 打烊（目前排到 ${minutesToHhmm(stop.actualEndMin)}）`;
}

// 加景點挑位置用：假設新站插在 insertedAt，整天重算時間後有幾站跟營業時間衝突。
// 逐站的停留／開始時間覆寫跟著往後挪一格（跟實際插入時 remapDayIndexMaps 一致）。
function shiftIndexKeys<T>(map: Record<number, T> | undefined, at: number, dropKey?: number): Record<number, T> | undefined {
  if (!map) return map;
  const out: Record<number, T> = {};
  for (const [k, v] of Object.entries(map)) {
    const i = Number(k);
    if (i === dropKey) continue;
    out[i >= at ? i + 1 : i] = v;
  }
  return out;
}
const hhmmToMin = (t: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
};
// insertedAt 給 Infinity：沒插入，算現況。回傳每個跟營業時間衝突的站（key 用來比對插入前後）
type HoursClashInfo = { key: string; text: string };
function hoursClashesIfInserted(trial: Place[], insertedAt: number, day = currentDay.value): HoursClashInfo[] {
  if (!day) return [];
  const timeline = computeDayTimeline(
    trial,
    day.dayNumber || 1,
    day.transportMode || state.value.transportMode,
    state.value.flight,
    shiftIndexKeys(day.stayOverrides, insertedAt),
    day.startTime,
    shiftIndexKeys(day.stopStartOverrides, insertedAt),
    // 被拆開的那一段（前一站→下一站）交通覆寫不再適用
    shiftIndexKeys(day.segmentOverrides, insertedAt, insertedAt - 1),
  );
  const out: HoursClashInfo[] = [];
  const seen: Record<string, number> = {};
  const month = formatTripDayDate(state.value.startDate, day.dayNumber || 1)?.month;
  // 分鐘直接讀 TimelineItem 的 arrivalMin／departMin（見 routeMath 的型別註解）。
  // 以前是把顯示字串反解析回分鐘、再用「比前一站早就 +24 小時」自己還原跨日，
  // 但手動鎖定的站可以合法地比前一站早，那樣會多加 1440／2880 分，
  // 讓「還沒開門」被講成「已經打烊」。
  trial.forEach((place, i) => {
    const t = timeline[i];
    if (!t) return;
    const start = t.arrivalMin;
    const end = t.departMin;
    if (!Number.isFinite(start) || !Number.isFinite(end)) return;
    const clash = effectiveHoursClash(place, start, end, month);
    const slot = clash ? null : timeSlotWarning(place, start);
    if (!clash && !slot) return;
    seen[place.id] = (seen[place.id] || 0) + 1;
    if (!clash) {
      out.push({ key: `${place.id}#${seen[place.id]}`, text: `「${place.name}」${slot}` });
      return;
    }
    out.push({
      key: `${place.id}#${seen[place.id]}`,
      text:
        clash.kind === "late"
          ? `「${place.name}」會排到 ${t.arrivalTime}–${t.departTime}，但 ${minutesToHhmm(clash.closeMin)} 就關了`
          : `「${place.name}」${t.arrivalTime} 就到，但 ${minutesToHhmm(clash.openMin)} 才開`,
    });
  });
  return out;
}
function countHoursConflictsIfInserted(trial: Place[], insertedAt: number, day = currentDay.value): number {
  return hoursClashesIfInserted(trial, insertedAt, day).length;
}
/** 插進去之後「新多出來」的營業時間衝突（原本就衝突的不算） */
function newHoursClashes(places: Place[], trial: Place[], insertedAt: number, day = currentDay.value): HoursClashInfo[] {
  const before = new Set(hoursClashesIfInserted(places, Infinity, day).map((c) => c.key));
  return hoursClashesIfInserted(trial, insertedAt, day).filter((c) => !before.has(c.key));
}
const clashSummary = (clashes: HoursClashInfo[]) =>
  clashes.slice(0, 2).map((c) => c.text).join("；") + (clashes.length > 2 ? `，另外還有 ${clashes.length - 2} 站` : "");

// 即時路況快取與查詢（見 composables/usePlannerLiveTransit.ts）；交通段顯示在下方 getSegmentBetween
const { liveResultFor } = usePlannerLiveTransit({ state, currentDay, currentDayPlaces });

// 即時推算當日每一站的預估抵達與離開時間（穩定錨定基準與手動覆寫，不隨背景即時路況 API 自動飄移推歪行程）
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
  openSegmentSheet(index);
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
  const next = Math.max(0, Math.min(900, current + deltaMinutes));
  currentDay.value.stayOverrides[index] = next;
}

function setStopStayExact(index: number, rawMinutes: string) {
  if (isReadonly.value || !currentDay.value) return;
  const parsed = Number(rawMinutes);
  if (Number.isNaN(parsed) || parsed < 0) return;
  if (!currentDay.value.stayOverrides) {
    currentDay.value.stayOverrides = {};
  }
  currentDay.value.stayOverrides[index] = Math.max(0, Math.min(900, Math.round(parsed)));
}

function getStopDisplayName(place: Place, index: number): string {
  return currentDay.value?.stopNameOverrides?.[index]?.trim() || place.name;
}

const pendingHotelRename = ref<{ placeId: string; fromName: string } | null>(null);
// 飯店改名輸入完成：舊行程裡不連續住同一間（A→B→A）可能存成兩間，名字一樣就問要不要一起改。
// 可能是同品牌不同分店（東橫INN 博多口／天神），所以不自動改。
function commitStopDisplayName() {
  const pending = pendingHotelRename.value;
  pendingHotelRename.value = null;
  if (!pending || isReadonly.value) return;
  const stay = allHotels.value.find((h) => h.place.id === pending.placeId);
  if (!stay) return;
  const toName = stay.place.name;
  const others = sameNameOtherStays(allHotels.value, pending.placeId, pending.fromName, toName);
  if (others.length === 0) return;
  const days = others.map((h) => `第 ${h.checkInDay} 天`).join("、");
  askConfirm(
    `${days}也住「${pending.fromName}」`,
    `要一起改成「${toName}」嗎？如果是同品牌的不同分店，就不用改。`,
    "一起改",
    () => {
      for (const h of others) updateHotelStay(h.id, { name: toName });
      clearStayNameOverrides(state.value.days, others.map((h) => h.place.id));
    },
  );
}

function updateStopDisplayName(index: number, value: string) {
  if (isReadonly.value || !currentDay.value) return;
  const place = currentDayPlaces.value[index];
  const trimmed = value.trim();
  // 若修改的是行程中已登記的飯店，直接同步更新回 Step 2 住宿與整趟各天，避免兩邊不同步
  const matchedStay = place ? findStayForPlace(allHotels.value, place.id) : undefined;
  if (matchedStay && trimmed) {
    // 記下改名前的名字（每打一字就會進來一次，只記第一次），輸入完成時問同名的另一段住宿
    if (pendingHotelRename.value?.placeId !== matchedStay.place.id) {
      pendingHotelRename.value = { placeId: matchedStay.place.id, fromName: matchedStay.place.name };
    }
    updateHotelStay(matchedStay.id, { name: trimmed });
    clearStayNameOverrides(state.value.days, [place!.id, matchedStay.place.id]);
    return;
  }
  if (!currentDay.value.stopNameOverrides) {
    currentDay.value.stopNameOverrides = {};
  }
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

// 判斷該站是否尚未取得真實座標（規則見 utils/unlocatedStop.ts，出門手冊共用）
function isStopUnlocated(index: number): boolean {
  return isUnlocatedStopAt(currentDayPlaces.value, index);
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
      // 若該站是已登記的飯店，補定位時不拆副本，直接同步更新整趟該飯店的座標與 Step 2 住宿
      const matchedHotelStay = findStayForPlace(allHotels.value, place.id);
      // 若該站是內建共用 ID，或在整趟行程出現超過 1 次，先拆成這一站專屬的獨立複本再改座標，絕不影響其他站
      const isSharedOrBuiltin =
        !matchedHotelStay &&
        (Boolean(getPlaceById(place.id)) || countPlaceIdUsages(place.id) > 1);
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
      if (matchedHotelStay) {
        updateHotelStay(matchedHotelStay.id, {
          lat: res.lat,
          lng: res.lng,
        });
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
const showHoursCorrection = ref(false);
const hoursForm = ref({ open: "09:00", close: "18:00", closedDays: [] as string[], is24h: false, closedPermanently: false });
const hoursCorrectionMsg = ref("");
function openHoursCorrection(place: Place) {
  const m = (place.openHours || "").match(/(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})/);
  hoursForm.value = {
    open: m?.[1]?.padStart(5, "0") || "09:00",
    close: m?.[2]?.padStart(5, "0") || "18:00",
    closedDays: parseClosedWeekdays(place.openHours),
    is24h: (place.openHours || "").includes("24 小時"),
    closedPermanently: (place.openHours || "").includes("已歇業"),
  };
  hoursCorrectionMsg.value = "";
  showHoursCorrection.value = true;
}
async function submitHoursCorrection(place: Place) {
  const f = hoursForm.value;
  const text = f.closedPermanently
    ? "已歇業"
    : f.is24h
      ? "24 小時營業"
      : `${f.open}–${f.close}${f.closedDays.length ? `，週${f.closedDays.join("、週")}公休` : ""}`;
  // 立刻套用到這份行程（自訂站改 customPlaces，內建站也存一份覆寫）
  const target = (state.value.customPlaces || []).find((cp) => cp.id === place.id);
  if (target) target.openHours = text;
  else {
    if (!state.value.customPlaces) state.value.customPlaces = [];
    state.value.customPlaces.push({ ...place, openHours: text });
  }
  place.openHours = text;
  try {
    const res = await $fetch<{ ok: boolean; status: string }>("/api/place-hours-correction", {
      method: "POST",
      body: { name: place.name, lat: place.lat, lng: place.lng, ...f },
    });
    hoursCorrectionMsg.value =
      res.status === "verified"
        ? "已更新這份行程，並已通過社群驗證，全站同步。"
        : res.status === "rate-limited"
          ? "已更新這份行程。回報太頻繁，請稍後再送出全站修正。"
          : "已更新這份行程。全站修正待確認，另一位旅客回報相同時間後自動生效。";
  } catch {
    hoursCorrectionMsg.value = "已更新這份行程。";
  }
  showHoursCorrection.value = false;
}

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
    if (!queryValue) {
      // 自訂／AI 城市地點沒 Maps 連結：Gemini 查營業時間（後端快取，查過不再查）
      try {
        const res = await $fetch<{ openHours?: string }>("/api/place-hours", {
          method: "POST",
          body: { name: place.name, cityName: place.cityName, country: place.country, lat: place.lat, lng: place.lng },
        });
        const hours = cleanOpenHours(res?.openHours);
        if (hours) place.openHours = hours;
      } catch { /* 查不到維持空白 */ }
      continue;
    }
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

function updateStopPrivateNote(index: number, value: string) {
  if (isReadonly.value) return;
  const place = currentDayPlaces.value[index];
  if (!place) return;
  const stopNotes = { ...(state.value.privateNotes?.stopNotes || {}) };
  if (!value.trim()) delete stopNotes[place.id];
  else stopNotes[place.id] = value;
  const { stopNotes: _old, ...rest } = state.value.privateNotes || {};
  state.value.privateNotes = { ...rest, ...(Object.keys(stopNotes).length ? { stopNotes } : {}), updatedAt: new Date().toISOString() };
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


// 行程合理性即時健檢：有不合理處直接在時間軸上方醒目飆出警告（沒有問題時完全隱藏；
// 規則見 utils/daySanityAlerts.ts）
const daySanityAlerts = computed<SanityAlert[]>(() =>
  buildDaySanityAlerts({
    places: currentDayPlaces.value,
    stops: delayedStops.value,
    day: currentDay.value,
    totalDays: state.value.days.length,
    departureTime: state.value.flight?.departureTime,
    seniors: state.value.members?.seniors || 0,
    isReadonly: isReadonly.value,
    stayHours: dayTimeSummary.value.stayHours,
    getStopDisplayName,
    getHoursConflict: (place, idx) => getOpenHoursConflict(place, idx) || getClosedDayWarning(place),
    getSegment: getSegmentBetween,
    isHotelNode,
    gapsBefore: currentDayTimeline.value.map((t) => t.gapMinutesBefore || 0),
    transportMode: currentDay.value?.transportMode || state.value.transportMode,
  }),
);

function jumpToAlertStop(idx?: number) {
  if (typeof idx !== "number") return;
  highlightedStopIndex.value = idx;
  openStopSheet(idx);
  if (import.meta.client) {
    const el = document.getElementById(`planner-stop-${idx}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

// 固定行程鎖定（提前宣告，供順路推薦演算法與時間軸共用，避免初始化順序錯誤；
// 存取、重映與復原快照見 composables/usePlannerStopLocks.ts）
const {
  lockedStopIndices,
  syncStopLocksFromStorage,
  captureStopLocks,
  restoreStopLocks,
  remapStopLocks,
  remapStoredStopLocks,
  toggleStopLock
} = usePlannerStopLocks({
  state,
  currentDay,
  isReadonly,
  stopName: (index) => {
    const place = currentDayPlaces.value[index];
    return place ? getStopDisplayName(place, index) : undefined;
  },
  showActionToast,
});

// 當日時間表與目的地當地時間（見 composables/usePlannerTimeline.ts）
const { currentDayTimeline, delayedStops, lastAirportWait, getSegmentAccounting } =
  usePlannerTimeline({
    state,
    currentDay,
    currentDayPlaces,
    lockedStopIndices,
    getSegmentBetween,
  });
const { effectiveDestinationText, isCurrentDayToday } = useDestinationClock({
  state,
  currentDay,
});

// 即時計算是否能透過調整順序減少回頭路與移動距離（納入營業時間窗、餐別時段與固定鎖定站點）
// 順路建議的確認簽名：天數＋目前站序；使用者點「就照這樣排」後這天不再顯示，順序改了才重新提醒
const routeSuggestionKey = computed(
  () => `d${currentDay.value?.dayNumber || 1}:${(currentDay.value?.placeIds || []).join(">")}`,
);
const routeSuggestionDismissed = computed(() =>
  Boolean(state.value.dismissedRouteDays?.includes(routeSuggestionKey.value)),
);
function dismissRouteSuggestion() {
  if (isReadonly.value) return;
  const list = state.value.dismissedRouteDays || [];
  if (!list.includes(routeSuggestionKey.value)) {
    state.value.dismissedRouteDays = [...list, routeSuggestionKey.value];
  }
  previewOptimizedOnMap.value = false;
}

// 這天還沒定位的站：座標是假的（暫放前一站或 0,0），順路分數與推薦都算不準。
// 佔位飯店暫用市中心是刻意的估算起點，不算在內。
const unlocatedStopIndices = computed(() =>
  currentDayPlaces.value
    .map((_, i) => i)
    .filter((i) => isStopUnlocated(i) && !isPlaceholderHotelPlace(currentDayPlaces.value[i])),
);
const firstUnlocatedIdx = computed(() => firstUnlocatedStopIndex(currentDayPlaces.value, isPlaceholderHotelPlace));
function locateStop(idx: number) {
  jumpToAlertStop(idx);
  if (relocatePanelIdx.value !== idx) openRelocatePanel(idx);
}
function locateFirstUnlocatedStop() {
  const idx = unlocatedStopIndices.value[0];
  if (idx === undefined) return;
  locateStop(idx);
}

const routeSuggestion = computed(() => {
  const day = currentDay.value;
  const places = currentDayPlaces.value;
  const mode = day?.transportMode || state.value.transportMode;
  const timeIssueInput = (optimizedPlaces: Place[]) => ({
    day: day!,
    places,
    optimizedPlaces,
    transportMode: mode,
    flight: state.value.flight,
    lockedStopIndices: lockedStopIndices.value,
    month: currentDayDateInfo.value?.month,
  });
  const unlocatedCount = unlocatedStopIndices.value.length;
  const raw = suggestOptimizedDayOrder(places, mode, {
    dayNumber: day?.dayNumber || 1,
    flight: state.value.flight,
    stayOverrides: day?.stayOverrides,
    startTime: day?.startTime,
    lockedIndices: new Set(lockedStopIndices.value),
    mealOverrides: day?.stopMealOverrides,
    // 挑順序時就避開會多出打烊、時段或「你寫早上／晚上」衝突的走法
    // （跟真的套用一樣，停留、指定時間、交通段設定跟著站搬，見 utils/stopTimeIssues.ts）
    acceptOrder: day && unlocatedCount === 0 ? (ordered) => !reorderAddsTimeIssues(timeIssueInput(ordered)) : undefined,
  });
  const blocked = (block: RouteSuggestionBlock) => ({ ...raw, hasImprovement: false, block });
  // 0) 有站還沒定位：假座標算出的順序不可信，先請使用者補定位
  if (unlocatedCount > 0) return blocked({ kind: "unlocated", count: unlocatedCount });
  if (!raw.hasImprovement) {
    // 有更短的走法但會多出時間衝突：點名是哪幾站，「只重排」時講得出原因
    if (raw.rejectedPlaces && day) {
      const diff = reorderTimeIssueDiff(timeIssueInput(raw.rejectedPlaces));
      return blocked({ kind: "time", names: (diff?.newlyAffected || []).map((p) => p.name) });
    }
    return raw;
  }
  // 1) 實際順路分數不能比原本低（杜絕 93 分按「套用更順順序」反而掉成 89 分）
  const origRawScore = evaluateDayEfficiency(places).score;
  const optRawScore = evaluateDayEfficiency(raw.optimizedPlaces).score;
  if (optRawScore < origRawScore) return blocked({ kind: "worse" });
  // 2) 原本就已經 90 分以上且省不到 10 分鐘時，不要跳推薦卡打擾
  if (origRawScore >= 90 && raw.savedMinutes < 10) {
    return blocked({ kind: "small", savedMinutes: raw.savedMinutes, savedKm: raw.savedKm });
  }
  return raw;
});

// 順路評分與更順建議同一把尺：有實質可省路程時用 routeSuggestion 校正後分數，
// 不會出現「順路 100」同時又跳出「更順走法省 14%」的矛盾畫面
const efficiency = computed(() => {
  const base = evaluateDayEfficiency(currentDayPlaces.value);
  if (!routeSuggestion.value.hasImprovement) return base;
  const score = Math.min(base.score, routeSuggestion.value.originalScore);
  if (score === base.score) return base;
  return {
    ...base,
    score,
    label:
      score >= 85
        ? "動線非常順路"
        : score >= 68
          ? "順路度良好"
          : "略有回頭路，建議微調順序",
    tone: (score >= 85 ? "emerald" : score >= 68 ? "amber" : "rose") as
      | "emerald"
      | "amber"
      | "rose",
  };
});

const {
  previewOptimizedOnMap,
  applyOptimizedOrder,
  canUndoOptimizedOrder,
  undoOptimizedOrder,
  reorderConfirm,
  reorderNotice,
  fixedStartCount,
  requestReorderDay,
  confirmReorderDay,
  removePlaceAt,
  applyOrderIndices,
  draggingIndex,
  dragOverIndex,
  dragOverPosition,
  onDragStart,
  onDragOver,
  onDragEnd,
  onDrop,
} = usePlannerStopReorder({
  state,
  currentDay,
  currentDayPlaces,
  isReadonly,
  routeSuggestion,
  efficiency,
  dayTimeSummary: () => dayTimeSummary.value,
  pushUndoSnapshot,
  remapDayIndexMaps,
  showActionToast,
  askConfirm,
  onUndoOptimized: dismissRouteSuggestion,
});

// 計算「原本路線」每一站與往下一站的距離，並標出造成回頭折返的那一段
const originalRouteSegments = computed(() => {
  const list = currentDayPlaces.value;
  return list.map((place, idx) => {
    const next = list[idx + 1];
    const seg = next
      ? estimateTravelMinutes(place, next, currentDay.value?.transportMode || state.value.transportMode)
      : null;

    // 最後一段回飯店／回機場是必要聯外段，標「回飯店」不標回頭折返
    const returnLabel =
      idx === list.length - 2 ? returnBaseLegLabel(next) : null;
    // 判斷往下一站是否出現明顯折返（排除從機場／飯店出發與最後回飯店／回機場）
    let isBacktrack = false;
    const isBaseTransition =
      (idx === 1 && (isAirportPlace(list[0]) || isHotelPlace(list[0]))) ||
      !!returnLabel;
    const prevForLeg = idx > 0 ? list[idx - 1] : null;
    const isLongHaulTransition =
      !!prevForLeg &&
      !!next &&
      (calculateDistanceKm(prevForLeg.lat, prevForLeg.lng, place.lat, place.lng) > 30 ||
        calculateDistanceKm(place.lat, place.lng, next.lat, next.lng) > 30);
    if (idx > 0 && next && !isBaseTransition && !isLongHaulTransition) {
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

    return { place, index: idx + 1, seg, isBacktrack, returnLabel };
  });
});

// 計算「建議更順路線」每一站與往下一站的距離，並標出與原本相比有換位置的站點
const optimizedRouteSegments = computed(() => {
  const list = routeSuggestion.value.optimizedPlaces;
  return list.map((place, idx) => {
    const next = list[idx + 1];
    const seg = next
      ? estimateTravelMinutes(place, next, currentDay.value?.transportMode || state.value.transportMode)
      : null;
    const origIdx = currentDayPlaces.value.findIndex((p) => p.id === place.id);
    return {
      place,
      index: idx + 1,
      seg,
      returnLabel:
        idx === list.length - 2 ? returnBaseLegLabel(next) : null,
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
    savedPercent: routeSuggestion.value.savedPercent,
    optimizedWidth: ratio,
  };
});

// 不喜歡這一站想換掉：給同城市、這趟還沒排、離這一站近的替代選擇
const replaceAlternatives = computed(() => {
  const idx = sheetStopIdx.value;
  if (idx === null || !currentDay.value) return [];
  const current = currentDayPlaces.value[idx];
  if (!current || isAirportPlace(current) || isHotelNode(current)) return [];
  // 還沒定位的站座標是暫借前一站的，「附近」會算成前一站附近，先不列
  if (isStopUnlocated(idx)) return [];
  const usedIds = new Set(state.value.days.flatMap((d) => d.placeIds));
  const members = state.value.members;
  const partySize = members
    ? members.adults + members.seniors + (members.teens || 0) + members.kids + members.toddlers
    : 2;
  const sceneBoost = (p: Place) =>
    (members && members.seniors > 0 && (p.tags || []).includes("長輩好走") ? 3 : 0) +
    (partySize === 1 && (p.tags || []).includes("一人友善") ? 3 : 0) +
    (members && members.toddlers > 0 && (p.tags || []).includes("推車友善") ? 2 : 0);
  return placePool()
    .filter((p) => !usedIds.has(p.id) && !isAirportPlace(p) && !isHotelNode(p))
    .map((p) => ({ place: p, km: calculateDistanceKm(current.lat, current.lng, p.lat, p.lng) }))
    .sort((a, b) => (a.km - sceneBoost(a.place)) - (b.km - sceneBoost(b.place)))
    .slice(0, 3);
});
function replaceStopWith(placeId: string) {
  const idx = sheetStopIdx.value;
  if (idx === null || isReadonly.value || !currentDay.value) return;
  pushUndoSnapshot();
  const oldLen = currentDay.value.placeIds.length;
  currentDay.value.placeIds.splice(idx, 1, placeId);
  // 舊站的指定時間／停留／備註／票券、前後交通段都是給舊景點的，換站後清掉，避免掛錯
  remapDayIndexMaps(
    currentDay.value,
    Array.from({ length: oldLen }, (_, i) => (i === idx ? -1 : i)),
  );
  closeEditSheet();
  showActionToast("已換成新的景點，時間重新計算好了", true);
}

function getNaverSegmentUrl(index: number) {
  if (index >= currentDayPlaces.value.length - 1) return "";
  const from = currentDayPlaces.value[index];
  const to = currentDayPlaces.value[index + 1];
  if (from.country !== "韓國") return "";
  return buildNaverMapDirectionsUrl(from, to, currentDay.value?.transportMode || state.value.transportMode);
}

const dayTimeSummary = computed(() => {
  // 頁首總計必須跟時間軸上看到的數字加得起來，同一份來源、同一口徑：
  // - 移動距離／分鐘：逐段加總 getSegmentBetween 顯示的 distanceKm／minutes
  //   （含即時路況實測路程），不再用另一套直線估算，否則總計永遠對不上各段。
  // - 空檔分鐘：逐段「到達 − 出發 − 移動」的差額加總，與段上寫的空檔同一筆帳。
  // - 當日停留：逐站加總卡片上的停留分鐘（delayedStops），排除純交通假站
  //   與末站機場等飛機。住宿只計入住／放行李的短停留，絕不把過夜
  //   小時算進來（舊資料飯店 stayMinutes 可能是 750 分鐘，會灌成 15 小時）。
  const places = currentDayPlaces.value;
  const stayMinutes = places.reduce((sum, p, idx) => {
    if (isTransitPlaceholderPlace(p)) return sum;
    if (isAirportPlace(p) && idx > 0 && idx === places.length - 1) return sum;
    const rawStay = delayedStops.value[idx]?.stayMinutes ?? getStopStayMinutes(idx);
    if (isHotelNode(p)) {
      const override = currentDay.value?.stayOverrides?.[idx];
      const checkInStay =
        typeof override === "number" && override > 0
          ? Math.min(override, 120)
          : Math.min(rawStay, 45);
      return sum + checkInStay;
    }
    return sum + rawStay;
  }, 0);
  let travelMinutes = 0;
  let totalKm = 0;
  let gapMinutes = 0;
  let longestLegMinutes = 0;
  for (let i = 0; i < places.length - 1; i++) {
    const seg = getSegmentBetween(i);
    if (!seg) continue;
    travelMinutes += seg.minutes || 0;
    longestLegMinutes = Math.max(longestLegMinutes, seg.minutes || 0);
    totalKm += seg.distanceKm || 0;
    const depart = delayedStops.value[i]?.actualEndMin;
    const arrive = delayedStops.value[i + 1]?.actualStartMin;
    if (typeof depart === "number" && typeof arrive === "number") {
      gapMinutes += segmentTimeAccounting(depart, arrive, seg.minutes).gapMinutes;
    }
  }
  // 換住宿日（早上的住宿和晚上的不同，例如東京→京阪神、札幌→函館）：
  // 換城市那段車程是必要的，拉車提醒不算它
  const first = places[0];
  const last = places[places.length - 1];
  const isMoveDay = !!first && !!last && isHotelNode(first) && isHotelNode(last) && first.id !== last.id;
  return {
    stayHours: (stayMinutes / 60).toFixed(1),
    travelMinutes,
    avoidableTravelMinutes: isMoveDay ? travelMinutes - longestLegMinutes : travelMinutes,
    totalKm: Number(totalKm.toFixed(1)),
    gapMinutes,
  };
});

// 城市名稱跟目的地資料同一份（含多城市組合「東京＋京阪神」、北海道）
const cityNameMap = Object.fromEntries(
  Object.entries(BUILTIN_DESTINATION_PROFILES).map(([id, profile]) => [id, profile.label]),
) as Record<Place["cityId"], string>;


function isMealNode(place: Place): boolean {
  return place.id.startsWith("meal-");
}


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

function updateCustomPlaceName(placeId: string, nextName: string) {
  if (isReadonly.value || !state.value.customPlaces) return;
  const target = state.value.customPlaces.find((p) => p.id === placeId);
  if (target) target.name = nextName;
}

const currentCityLabel = computed(
  () => state.value.customDestination?.trim() || cityNameMap[state.value.cityId] || "當地",
);

// 新增站點與插入餐點（見 composables/usePlannerStopInsert.ts）
const {
  inlineInsertKind,
  insertMealAt,
  insertPlaceAt,
  addPlaceToCurrentDay,
  handleAutocompleteSelect,
  handleImportIgCandidates,
  sidebarAnchorPlace,
  geocodingCustom,
  geocodeFeedback,
  searchAndAddCustomPlace,
  insertPlaceIdAt,
} = usePlannerStopInsert({
  state,
  currentDay,
  currentDayPlaces,
  isReadonly,
  currentCityLabel,
  searchQuery,
  resolvePlaceById,
  clonePlaceAsIndependentStop,
  remapDayIndexMaps,
  pushUndoSnapshot,
  showActionToast,
  askConfirm,
  mealLabelAt: (idx) => {
    const place = currentDayPlaces.value[idx];
    return place ? getMealTypeLabel(place, idx) : null;
  },
  hoursConflicts: (trial, insertedAt) => countHoursConflictsIfInserted(trial, insertedAt),
  newHoursClashText: (places, trial, insertedAt) => {
    const clashes = newHoursClashes(places, trial, insertedAt);
    return clashes.length ? `注意：${clashSummary(clashes)}` : "";
  },
});

// 景點清單標示「已在 D1」：整趟每天的站點（解析不到的跳過）
const tripDayPlaces = computed<Place[][]>(() =>
  state.value.days.map((d) => d.placeIds.map((id) => resolvePlaceById(id)).filter((p): p is Place => Boolean(p))),
);
const scheduledDaysByName = computed(() => scheduledDayNumbersByName(tripDayPlaces.value));

// ── 每天標題跟著內容自動換（規則見 utils/autoDayTitle.ts）──
// 景點一改就換成新標題；使用者自己取的不動。只在內容真的變動時改，開頁載入不算編輯。
const autoDayTitles = computed(() =>
  state.value.days.map((d, i) =>
    autoDayTitle({
      dayNumber: d.dayNumber,
      totalDays: state.value.days.length,
      places: tripDayPlaces.value[i] || [],
      flight: state.value.tripKind === "local" ? undefined : state.value.flight,
    }),
  ),
);
watch(
  () => ({ id: state.value.id, titles: autoDayTitles.value }),
  (next, prev) => {
    if (isReadonly.value || !prev || prev.id !== next.id) return;
    state.value.days.forEach((d, i) => {
      const auto = next.titles[i];
      if (auto !== prev.titles[i] && d.title !== auto && shouldAutoRetitle(d.title, prev.titles[i])) d.title = auto;
    });
  },
);
// 頁首小標：清空就回到自動標題
function updateDayTitle(value: string) {
  if (!currentDay.value) return;
  currentDay.value.title = value;
}
function resetDayTitleIfEmpty() {
  if (!currentDay.value || currentDay.value.title.trim()) return;
  currentDay.value.title = autoDayTitles.value[activeDayIndex.value] || `第 ${currentDay.value.dayNumber} 天`;
}

// 已經排出行程、而且現在停在 STEP 1／2：使用者是回來「改一件事」，不是在走建立精靈。
// 這時主要動作是回時間軸看結果，不是再往下一步走——STEP 2 本來就在上方步驟列點一下就到。
// （建立表單送出後直接落在 STEP 3，所以會停在 1／2 的只有匯入、編輯、fork 這些路徑。）
const isEditingExistingTrip = computed(() => totalStopsCount.value > 0 && plannerStep.value < 3);

// STEP 4：出發前還要處理的事（重複的站、排太晚、沒住宿的晚上、預估的班機）
const readinessIssues = computed<ReadinessIssue[]>(() => {
  if (plannerStep.value !== 4) return [];
  return tripReadinessIssues({
    days: state.value.days.map((day, i) => {
      const places = tripDayPlaces.value[i] || [];
      return {
        places,
        timeline: computeDayTimeline(
          places,
          day.dayNumber,
          day.transportMode || state.value.transportMode,
          state.value.flight,
          day.stayOverrides,
          day.startTime,
          day.stopStartOverrides,
          day.segmentOverrides,
        ),
      };
    }),
    hotels: allHotels.value,
    flight: state.value.flight,
    localRoute: state.value.tripKind === "local",
  });
});
// 行程類型：切成「只排當地」會清掉航班、住宿與機場／住宿站，有東西會被清就先確認
function setTripKind(kind: "local" | undefined) {
  if (isReadonly.value) return;
  if (kind === state.value.tripKind) return;
  if (kind !== "local") {
    pushUndoSnapshot();
    state.value.tripKind = undefined;
    return;
  }
  const apply = () => {
    pushUndoSnapshot();
    state.value = toLocalPlan(state.value);
  };
  const r = localPlanRemovals(state.value);
  if (!r.flight && !r.hotels && !r.stops) {
    apply();
    return;
  }
  const parts = [
    r.flight ? "航班" : "",
    r.hotels ? `${r.hotels} 間住宿` : "",
    r.stops ? `時間軸上 ${r.stops} 個機場／住宿站` : "",
  ].filter(Boolean);
  askConfirm(
    "改成只排當地？",
    `會清掉${parts.join("、")}。之後想改回一般旅程，可以按「復原」或重新填。`,
    "改成只排當地",
    apply,
    { tone: "primary" },
  );
}

const readinessFixCount = computed(() => readinessIssues.value.filter((x) => x.level === "fix").length);
function goToReadinessIssue(issue: ReadinessIssue) {
  if (issue.goTo.step === 3) {
    activeDayIndex.value = Math.min(issue.goTo.dayIndex, state.value.days.length - 1);
    goToPlannerStep(3);
  } else {
    goToPlannerStep(2);
  }
}

const activePlaceCategory = ref<string>("all");
// 場景標籤篩選（雨天室內／一人友善／長輩好走／推車友善；選項在 PlannerPlacePicker），與分類篩選疊加
const activeSceneTag = ref<string>("");
async function copyLocalAddress(place: Place) {
  const text = [place.localName, place.localAddress].filter(Boolean).join(" ");
  if (!text || !import.meta.client) return;
  if (await copyText(text)) {
    showActionToast("已複製當地語言地址，貼到地圖 App 或給司機看都可以");
  } else {
    manualCopy.value = { title: "請手動複製當地語言地址", text };
  }
}

// 自訂目的地的 AI 景點：還沒有時自動抓一次，失敗可重試（見 composables/usePlannerPlaces.ts）
const { aiPlacesStatus, retryAiPlaces } = useAiCityPlacesLoader({
  state,
  isReadonly,
  isInitialLoading,
  builtinRecommendedPlaces,
  currentAiPlaces,
});

const cityPlaceCategories = computed(() => {
  const cats = new Set(recommendedPlaces.value.map((p) => p.category));
  return ["all", ...Array.from(cats)];
});

// 代表性景點周遊券篩選（釜山 Pass、大阪周遊卡…）：只列真的涵蓋
// 推薦池景點的券，想刷回本的人直接挑涵蓋站點進時間軸。
const attractionPassFilters = computed(() =>
  cityRecommendedPasses.value.filter(
    (pass) =>
      classifyPass(pass) === "attraction-pass" &&
      recommendedPlaces.value.some((place) =>
        passCoversStop(pass, { placeId: place.id, name: place.name, category: place.category, tags: place.tags }),
      ),
  ),
);

const availablePlaces = computed(() => {
  // 複合目的地（例如北九州含熊本・長崎・佐世保・福岡）依各城市
  // 合併推薦池；未知自訂目的地回傳空陣列，不混入錯誤城市景點。
  let cityPlaces = recommendedPlaces.value;
  if (activePlaceCategory.value.startsWith("pass:")) {
    const pass = cityRecommendedPasses.value.find(
      (candidate) => candidate.id === activePlaceCategory.value.slice(5),
    );
    cityPlaces = pass
      ? cityPlaces.filter((place) =>
          passCoversStop(pass, { placeId: place.id, name: place.name, category: place.category, tags: place.tags }),
        )
      : [];
  } else if (activePlaceCategory.value !== "all") {
    cityPlaces = cityPlaces.filter(
      (p) => p.category === activePlaceCategory.value,
    );
  }
  if (activeSceneTag.value) {
    cityPlaces = cityPlaces.filter((p) => (p.tags || []).includes(activeSceneTag.value));
  }
  const kw = searchQuery.value.trim();
  if (!kw) return cityPlaces;
  return cityPlaces.filter(
    (p) =>
      p.name.includes(kw) ||
      p.cityName.includes(kw) ||
      p.category.includes(kw) ||
      p.tags.some((t) => t.includes(kw)),
  );
});

const {
  showFlightEditor,
  showCarEditor,
  ensureFlightTime,
  startEditFlight,
  clearFlight,
  startEditCarRental,
  clearCarRental,
  cityAirportPlace,
  isLastDayMissingAirport,
  appendReturnAirport,
  flightWindowCheck,
  outboundFlightEvent,
  returnFlightEvent,
} = usePlannerFlight({
  state,
  currentDay,
  currentDayPlaces,
  activeDayIndex,
  isReadonly,
  currentCityLabel,
  askConfirm,
  pushUndoSnapshot,
  clonePlaceAsIndependentStop,
  clearStopMetadataAt,
});

// 改班機後補排首尾日：行程常先用預設班機生成，之後才填真的起降時間，
// 回程日只剩上午、下午整段空白。使用者改完時間（停 1.2 秒）就補午餐和附近景點，
// 只加不刪、可復原。載入、復原、旅伴同步換掉整份行程時不觸發。
// 機場站只在「第一次填」落地／起飛時間時自動補：之後再改時間，不把使用者自己刪掉的機場塞回去
// （抵達日缺機場時時間軸另有「＋ 從機場出發」）。這份行程打開時就有的時間不算第一次。
let flightRefillTimer: ReturnType<typeof setTimeout> | null = null;
const flightTimesSeen = new WeakMap<object, { arr: boolean; dep: boolean }>();
let pendingFirstFill = { arr: false, dep: false };
watch(
  () => [state.value, state.value.flight?.arrivalTime, state.value.flight?.departureTime] as const,
  ([plan, arr, dep], [prevPlan, prevArr, prevDep]) => {
    if (plan !== prevPlan || isInitialLoading.value || isReadonly.value) {
      flightTimesSeen.set(plan, { arr: Boolean(arr), dep: Boolean(dep) });
      return;
    }
    if (arr === prevArr && dep === prevDep) return;
    const seen = flightTimesSeen.get(plan) || { arr: Boolean(prevArr), dep: Boolean(prevDep) };
    pendingFirstFill = {
      arr: pendingFirstFill.arr || (!seen.arr && Boolean(arr)),
      dep: pendingFirstFill.dep || (!seen.dep && Boolean(dep)),
    };
    flightTimesSeen.set(plan, { arr: seen.arr || Boolean(arr), dep: seen.dep || Boolean(dep) });
    if (flightRefillTimer) clearTimeout(flightRefillTimer);
    flightRefillTimer = setTimeout(() => {
      flightRefillTimer = null;
      const firstFill = pendingFirstFill;
      pendingFirstFill = { arr: false, dep: false };
      if (state.value !== plan || isReadonly.value) return;
      let result: ReturnType<typeof refillEdgeDaysForFlight>;
      try {
        result = refillEdgeDaysForFlight(state.value, {
          addArrivalAirport: firstFill.arr,
          addDepartureAirport: firstFill.dep,
        });
      } catch {
        return; // 補排失敗就維持使用者改的樣子，不影響編輯
      }
      const { plan: next, added } = result;
      if (!added.length) return;
      pushUndoSnapshot();
      // 補上的機場站（舊行程沒有）要一起寫進自訂站點，不然下次改班機會再補一個
      if (next.customPlaces !== state.value.customPlaces) state.value.customPlaces = next.customPlaces;
      state.value.days = next.days;
      const parts = added.flatMap((a) => {
        const label = `D${state.value.days[a.dayIndex]?.dayNumber ?? a.dayIndex + 1}`;
        const out: string[] = [];
        // 班機改早、回程日排過頭被移掉的站要明說（可復原）
        if (a.removed?.length) out.push(`${label} 趕飛機移除了「${a.removed.join("、")}」`);
        if (a.startShifted) out.push(`${label} 出發時間提早到 ${a.startShifted}`);
        if (a.names.length) out.push(`${label} 補了 ${a.names.length} 站（${a.names.join("、")}）`);
        else if (a.extended?.length) out.push(`${label} 延長「${a.extended.join("、")}」的停留`);
        return out;
      });
      showActionToast(`${firstFill.arr || firstFill.dep ? "填好班機" : "班機時間改了"}，${parts.join("；")}`, true);
      trackEvent("flight_edge_refill", { days: added.length, stops: added.reduce((n, a) => n + a.names.length, 0) });
    }, 1200);
  },
);
onBeforeUnmount(() => {
  if (flightRefillTimer) clearTimeout(flightRefillTimer);
});

// 訂位截圖匯入（STEP 2 航班區的按鈕開啟）
const { showBookingImport, applyingBookingImport, missingHotelHint, applyBookingImport } = usePlannerBookingImport({
  state,
  isReadonly,
  currentCityLabel,
  newHotelCheckInDay,
  newHotelCheckOutDay,
  setTripHotel,
  showHotelEditor,
  pushUndoSnapshot,
  showActionToast,
});


// 刪除、上移／下移或拖曳站點時，同步重映所有以站點索引為鍵的附屬欄位，避免自訂名稱／備註／停留時間錯位
function remapDayIndexMaps(
  day: PlannerState["days"][number],
  newOrderOldIndices: number[],
) {
  // 逐站資料與交通段資料（純函式，見 utils/dayEdits.ts，有單元測試）
  remapDayRecords(day, newOrderOldIndices);
  remapStopLocks(newOrderOldIndices);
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

// ── 每日集合時間＋地點 ──
const showMeetupSheet = ref(false);
// 頁首出發鈕後半段：只講集合在哪（集合時間跟出發不同才另外寫），出發時間前面已經寫了
const currentMeetupChipText = computed(() => {
  const m = sanitizeMeetup(currentDay.value?.meetup);
  if (!m) return "";
  const time = m.time && m.time !== effectiveCurrentDayStartTime.value ? m.time : "";
  if (m.place) return time ? `${time} 在${m.place}集合` : `${m.place}集合`;
  return time ? `${time} 集合` : "";
});
const meetupSuggestions = computed(() => {
  const dayNum = currentDay.value?.dayNumber || 1;
  // 早上從前一晚住的飯店出發；第一天沒有前一晚就用當晚飯店
  const morningHotel =
    allHotels.value.find((h) => dayNum - 1 >= h.checkInDay && dayNum - 1 < h.checkOutDay) || tonightHotel.value;
  const hotelName = morningHotel && !isPlaceholderHotelPlace(morningHotel.place) ? morningHotel.place.name : undefined;
  const firstIdx = delayedStops.value.findIndex(
    (s) => !isHotelPlace(s.place) && !isPlaceholderHotelPlace(s.place) && !isAirportPlace(s.place),
  );
  const firstStopName =
    firstIdx >= 0
      ? currentDay.value?.stopNameOverrides?.[firstIdx] || delayedStops.value[firstIdx].place.name
      : undefined;
  return meetupPlaceSuggestions({ hotelName, firstStopName });
});
function saveCurrentDayMeetup(meetup: DayMeetup | undefined, startTime?: string) {
  showMeetupSheet.value = false;
  const day = currentDay.value;
  if (isReadonly.value || !day) return;
  const next = sanitizeMeetup(meetup);
  const meetupChanged = meetupLabel(next) !== meetupLabel(sanitizeMeetup(day.meetup));
  const startChanged = Boolean(startTime) && startTime !== effectiveCurrentDayStartTime.value;
  if (!meetupChanged && !startChanged) return;
  pushUndoSnapshot();
  if (startChanged) effectiveCurrentDayStartTime.value = startTime!;
  if (meetupChanged) {
    if (next) day.meetup = next;
    else delete day.meetup;
  }
  const parts = [
    ...(startChanged ? [`${startTime} 出發`] : []),
    ...(meetupChanged ? [next ? meetupLabel(next) : "已清除集合資訊"] : []),
  ];
  showActionToast(`D${day.dayNumber} ${parts.join("・")}`, true);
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
    meetup: src.meetup ? { ...src.meetup } : undefined,
  });
  activeDayIndex.value = state.value.days.length - 1;
  showActionToast(`已複製 D${src.dayNumber} 到 D${nextNum}`, true);
}

function switchCity(cityId: Place["cityId"]) {
  if (isReadonly.value) return;
  if (cityId === state.value.cityId && !state.value.customDestination?.trim()) return;
  // 同一個第一城、只是加減或換第二城（data/cityCombos.ts）：還是同一趟，不建議另開新行程
  if (!state.value.customDestination?.trim() && changeSecondCity(cityId)) return;
  requestDestinationChange(cityNameMap[cityId] || "新目的地", () => {
    state.value.cityId = cityId;
    state.value.customDestination = undefined;
    showCustomDestinationInput.value = false;
  });
}

/** 加減或換第二城：加城市直接套用（排好的站不動）；拿掉或換掉第二城時，那個城市的站和住宿不會自動刪，先講清楚 */
function changeSecondCity(cityId: Place["cityId"]): boolean {
  const oldParts = comboParts(state.value.cityId);
  const newParts = comboParts(cityId);
  const oldFirst = oldParts?.[0] ?? state.value.cityId;
  const newFirst = newParts?.[0] ?? cityId;
  if (oldFirst !== newFirst) return false;
  const apply = () => {
    const oldLabel = currentCityLabel.value;
    state.value.cityId = cityId;
    state.value.title = retitleForDestination(state.value.title, oldLabel, currentCityLabel.value);
  };
  const dropped = oldParts?.[1];
  const stops = totalStopsCount.value;
  if (!dropped || stops === 0) {
    apply();
    return true;
  }
  const droppedName = cityNameMap[dropped] || dropped;
  const added = newParts?.[1];
  const title = added ? `改成去${cityNameMap[added] || added}？` : `只去${cityNameMap[newFirst] || newFirst}？`;
  askConfirm(
    title,
    `已經排好的${droppedName}景點和住宿會留著，不會自動拿掉；不要的話到時間軸和第 2 步自己刪。`,
    added ? "改城市" : "拿掉" + droppedName,
    apply,
    { tone: "primary", cancelLabel: "取消" },
  );
  return true;
}

function changeCustomDestination(value: string) {
  if (isReadonly.value) return;
  const next = value.trim();
  // 清空自訂目的地不算換地方，直接套用
  if (!next) {
    state.value.customDestination = "";
    return;
  }
  requestDestinationChange(next, () => {
    state.value.customDestination = next;
  });
}

// 改目的地：還沒排站直接改；已排了站就先問——去別的地方通常是另一趟旅行，
// 舊的站、住宿、航班不會自動換掉，建議另開新行程。自動產生的標題跟著換地名。
function requestDestinationChange(newLabel: string, apply: () => void) {
  const oldLabel = currentCityLabel.value;
  const doApply = () => {
    apply();
    state.value.title = retitleForDestination(state.value.title, oldLabel, currentCityLabel.value);
  };
  const stops = totalStopsCount.value;
  if (stops === 0 || oldLabel === newLabel) {
    doApply();
    return;
  }
  askConfirm(
    `改成去${newLabel}？`,
    `這份行程已經排了 ${stops} 站（${oldLabel}）。改目的地後，這些站、住宿和航班都會留著，不會自動換成${newLabel}的。如果是另一趟旅行，建議另開一份新行程，這份保留不動。`,
    "另開新行程",
    () => startNewTripFor(newLabel),
    { tone: "primary", cancelLabel: "取消", secondaryLabel: "仍要修改這份", secondaryAction: doApply },
  );
}

// 另開新行程：沿用日期、天數、成員、風格與交通方式，目的地換成新的，從 STEP 1 開始
function startNewTripFor(newLabel: string) {
  const id = `trip-${Date.now().toString(36)}`;
  const next = createDefaultState(id);
  const builtin = (Object.keys(cityNameMap) as Place["cityId"][]).find((c) => cityNameMap[c] === newLabel);
  if (builtin) next.cityId = builtin;
  else next.customDestination = newLabel;
  next.startDate = state.value.startDate;
  next.days = state.value.days.map((d) => ({ dayNumber: d.dayNumber, title: `第 ${d.dayNumber} 天`, placeIds: [] }));
  next.members = state.value.members ? { ...state.value.members } : undefined;
  next.travelStyles = state.value.travelStyles ? [...state.value.travelStyles] : undefined;
  next.transportMode = state.value.transportMode;
  next.draftTouched = true;
  router.push(`/planner/${id}?data=${encodePlannerSharePayload(next)}&step=1`);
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

// 名單查不到的自訂目的地（例如「希臘」）：停止輸入 0.8 秒後請伺服器用 AI 查時區／機場／國家／幣別，
// 結果存進行程（customDestinationLookup），時差、機場、幣別各處自動帶入。
// 目的地改成名單內的、清空或改成別的地方，舊結果就拿掉。
const destinationLookupStatus = ref<"idle" | "loading" | "failed">("idle");
let destinationLookupTimer: ReturnType<typeof setTimeout> | null = null;
let destinationLookupSeq = 0;
watch(
  () => [state.value.customDestination, state.value.customDestinationLookup] as const,
  ([raw, lookup]) => {
    const text = raw?.trim() || "";
    if (destinationLookupTimer) clearTimeout(destinationLookupTimer);
    destinationLookupSeq++;
    destinationLookupStatus.value = "idle";
    if (lookup) {
      if (registerDestinationLookup(lookup, text)) return;
      // 目的地已改：舊的查詢結果不再適用（清掉後這個 watch 會再跑一次去查新的）
      if (!isReadonly.value) state.value.customDestinationLookup = undefined;
      return;
    }
    if (isReadonly.value || !import.meta.client || !text || isKnownDestination(text)) return;
    const seq = destinationLookupSeq;
    destinationLookupStatus.value = "loading";
    destinationLookupTimer = setTimeout(async () => {
      try {
        const res = await $fetch<{ lookup: DestinationLookup | null }>("/api/destination-profile", {
          method: "POST",
          body: { destination: text },
        });
        if (seq !== destinationLookupSeq) return;
        if (res?.lookup && registerDestinationLookup(res.lookup, state.value.customDestination?.trim() || "")) {
          state.value.customDestinationLookup = res.lookup;
        } else {
          destinationLookupStatus.value = "failed";
        }
      } catch {
        if (seq === destinationLookupSeq) destinationLookupStatus.value = "failed";
      }
    }, 800);
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  if (destinationLookupTimer) clearTimeout(destinationLookupTimer);
});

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
  if (!url || !import.meta.client) return;
  if (await copyText(url)) {
    trackEvent("trip_share", { method: type === "trip" ? "copy_handbook_link" : "copy_collab_link", city: state.value.cityId });
    copiedLinkType.value = type;
    setTimeout(() => {
      if (copiedLinkType.value === type) copiedLinkType.value = "";
    }, 3000);
  } else {
    manualCopy.value = {
      title: type === "trip" ? "請手動複製出門手冊連結" : "請手動複製共編連結",
      text: url,
    };
  }
}

// ── 許願池（入口在「分享與共編」旁，只給可編輯的人；資料見 composables/useTripWishes.ts）──
// 旅伴用共編連結打開就能丟想去的地方、按 +1；排進行程走一般加站流程
// （重複先問、遠站先問、可復原、插到最順的位置）。
// ── 分帳（入口在「更多」；帳本是獨立資料，行程只掛代碼，見 components/planner/PlannerSplitSheet.vue）──
const showSplitSheet = ref(false);
const splitDefaults = computed(() => {
  const c = getDestinationCurrency(state.value.cityId, state.value.customDestination);
  return { title: state.value.title || "旅行分帳", localCode: c?.code, localLabel: c?.label, rateToTwd: c?.rateToTwd };
});
const showWishPool = ref(false);
const wishNotice = ref("");
const tripWishes = useTripWishes({ tripId: cloudTripId, editKey: cloudEditKey });
const wishNickname = tripWishes.nickname;
// 「已排入 D3」照目前行程即時算：排進去又刪掉的站，許願會回到未排
const wishScheduledDays = computed<Record<string, number[]>>(() =>
  Object.fromEntries(
    tripWishes.wishes.value.map((w) => [w.id, scheduledDaysOf(scheduledDaysByName.value, { name: w.place.name } as Place)]),
  ),
);
// 這天排得下嗎：找得到一個位置，排進去不會讓營業時間衝突變多
function wishInsertClashes(dayIndex: number, place: Place): HoursClashInfo[] | null {
  const day = state.value.days[dayIndex];
  const places = tripDayPlaces.value[dayIndex];
  if (!day || !places) return null;
  const count = (trial: Place[], at: number) => countHoursConflictsIfInserted(trial, at, day);
  // 餐別跟實際插入時一樣：依那天的實際時間＋手動指定的餐別判斷（晚餐後面不插一般景點）
  const timeline = computeDayTimeline(
    places,
    day.dayNumber || 1,
    day.transportMode || state.value.transportMode,
    state.value.flight,
    day.stayOverrides,
    day.startTime,
    day.stopStartOverrides,
    day.segmentOverrides,
  );
  const mealLabelAt = (idx: number) => {
    if (!places[idx]) return null;
    const start = hhmmToMin(timeline[idx]?.arrivalTime || "");
    return inferStopMealLabel(places[idx], Number.isFinite(start) ? start : undefined, day.stopMealOverrides?.[idx]);
  };
  const at = bestInsertIndex(places, place, mealLabelAt, count);
  return newHoursClashes(places, [...places.slice(0, at), place, ...places.slice(at)], at, day);
}
function wishFitsDay(dayIndex: number, place: Place): boolean {
  return wishInsertClashes(dayIndex, place)?.length === 0;
}
const wishSuggestions = computed(() =>
  Object.fromEntries(
    tripWishes.wishes.value.map((w) => [
      w.id,
      suggestWishDay(tripDayPlaces.value, w.place, (dayIndex) => wishFitsDay(dayIndex, w.place as Place)),
    ]),
  ),
);
const openWishCount = computed(() => tripWishes.wishes.value.filter((w) => !wishScheduledDays.value[w.id]?.length).length);
let wishPollTimer: ReturnType<typeof setInterval> | null = null;
function stopWishPoll() {
  if (wishPollTimer) clearInterval(wishPollTimer);
  wishPollTimer = null;
}
watch(showWishPool, (open) => {
  stopWishPoll();
  // 開著時每 30 秒看一下旅伴有沒有新許願（分頁在背景就不抓）
  if (open && import.meta.client) {
    wishPollTimer = setInterval(() => {
      if (document.visibilityState === "visible") void tripWishes.refresh({ silent: true });
    }, 30000);
  }
});
onBeforeUnmount(stopWishPoll);
// 有共編金鑰就先抓一次，按鈕上顯示還沒排的數量
watch(
  () => tripWishes.available.value,
  (ok) => {
    if (ok && import.meta.client) void tripWishes.refresh({ silent: true });
  },
  { immediate: true },
);
async function openWishPool() {
  showWishPool.value = true;
  wishNotice.value = "";
  trackEvent("open_wish_pool", { has_cloud: tripWishes.available.value });
  await tripWishes.refresh();
}
async function createWishCloud() {
  await ensureCloudTrip();
  if (tripWishes.available.value) await tripWishes.refresh();
}
async function handleWishAdd(place: Place) {
  wishNotice.value = "";
  const res = await tripWishes.addWish(place);
  if (res) {
    wishNotice.value = res.merged ? `「${place.name}」已經有人提過，幫你按了「我也想去」` : `已加進許願池：「${place.name}」`;
    trackEvent("add_wish", { merged: Boolean(res.merged) });
  }
}
function handleWishRemove(wish: TripWish) {
  askConfirm(
    `刪除許願「${wish.place.name}」？`,
    "旅伴那邊也會一起消失。已經排進行程的站不會被刪。",
    "刪除",
    () => {
      wishNotice.value = "";
      void tripWishes.removeWish(wish);
    },
    { tone: "danger", cancelLabel: "不要" },
  );
}
function handleWishSchedule(wish: TripWish, dayIndex: number) {
  if (isReadonly.value || !state.value.days[dayIndex]) return;
  const base = wishPlaceForSchedule(wish);
  // 排進去會把別站（或它自己）排到打烊後：先講清楚哪站受影響，有排得下的天就給改排
  const clashes = wishInsertClashes(dayIndex, base) || [];
  if (clashes.length) {
    const alt = suggestWishDay(tripDayPlaces.value, wish.place, (i) => i !== dayIndex && wishFitsDay(i, base));
    const altDay = alt && !alt.full && alt.dayIndex !== dayIndex ? alt.dayIndex : null;
    const title = `排進 D${dayIndex + 1} 會超過營業時間`;
    const forceLabel = `還是排進 D${dayIndex + 1}`;
    const force = () => scheduleWishInto(wish, base, dayIndex);
    if (altDay !== null) {
      // 有排得下的天：主按鈕給改排，硬排放次要
      askConfirm(title, `${clashSummary(clashes)}。D${altDay + 1} 還排得下。`, `改排 D${altDay + 1}`, () => scheduleWishInto(wish, base, altDay), {
        tone: "primary",
        cancelLabel: "先不排",
        skipScrollRestore: true,
        secondaryLabel: forceLabel,
        secondaryAction: force,
      });
    } else {
      askConfirm(title, `${clashSummary(clashes)}。其他天也都排滿了，排進去後可以縮短停留或拿掉別站。`, forceLabel, force, {
        tone: "primary",
        cancelLabel: "先不排",
        skipScrollRestore: true,
      });
    }
    return;
  }
  scheduleWishInto(wish, base, dayIndex);
}
function wishPlaceForSchedule(wish: TripWish): Place {
  // 內建景點用資料庫那筆（營業時間、票券資料齊全）；其他用許願時的快照。
  // 許願搜尋常拿到外部地點 id，跟資料庫不同筆：同名或座標 300 公尺內也認成同一站，
  // 不然排進去會先顯示營業時間未確認，重新整理才對上。
  const builtin =
    getPlaceById(wish.place.id) ||
    placePool().find(
      (p) =>
        p.name === wish.place.name ||
        (wish.place.lat && wish.place.lng && calculateDistanceKm(p.lat, p.lng, wish.place.lat, wish.place.lng) < 0.3 && (p.name.includes(wish.place.name) || wish.place.name.includes(p.name))),
    );
  const base =
    builtin ||
    wishToPlace(wish, {
      cityId: state.value.cityId,
      cityName: currentCityLabel.value,
      country: resolveDestinationCountry(state.value.cityId, state.value.customDestination) || state.value.customDestination?.trim() || "",
    });
  return base;
}
function scheduleWishInto(wish: TripWish, base: Place, dayIndex: number) {
  if (isReadonly.value || !state.value.days[dayIndex]) return;
  showWishPool.value = false;
  if (plannerStep.value !== 3) goToPlannerStep(3);
  switchDay(dayIndex);
  handleAutocompleteSelect(base, !getPlaceById(base.id));
  trackEvent("schedule_wish", { votes: wish.voterIds.length });
}

async function handleOpenTripGuide() {
  // 0 站的手冊是空的：不建雲端行程、不跳過去（不然會多一份空行程躺在「我的行程」，還得再清）
  if (totalStopsCount.value === 0) {
    showActionToast("先加入至少 1 個景點，出門手冊才有內容");
    return;
  }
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

const {
  personalTickets,
  initPersonalTickets,
  getOwnedPassLink,
  updateOwnedPassLink,
  getOwnedPassSource,
  updateOwnedPassSource,
} = usePersonalTickets({
  state,
  tripKey: () => cloudTripId.value || plannerId.value,
});

const {
  cityRecommendedPasses,
  isPassOwned,
  togglePassOwned,
  ownedPassTicketUrl,
  editingTicketIdx,
  getStopTicket,
  toggleStopTicketEditor,
  updateStopTicket,
  clearStopTicket,
  openSegmentPickerIdx,
  getSegmentPass,
  getSegmentTicketLabel,
  getStopTicketPass,
  getStopTicketTag,
  eligiblePassesForSegment,
  setSegmentPass,
  getPassUsedSegmentCount,
  currentDayPasses,
  isPassMarkedOnCurrentDay,
  togglePassOnCurrentDay,
  passMarkedDayNumbers,
  passRangeButtonLabel,
  togglePassRange,
  getPlannerPassUrl,
  ticketTrial,
  showTicketTrial,
  ticketTrialCount,
  step4PrimaryRows,
  step4AlternativeRows,
  step4SupplementRows,
  step4EssentialRows,
  step4NotWorthRows,
  step4SummaryText,
  plannerEsimGroups,
  ticketCompareLinks,
  ownedTicketsSummary,
  tripSegments,
} = usePlannerPasses({
  state,
  currentDay,
  currentDayPlaces,
  activeDayIndex,
  isReadonly,
  resolvePlaceById,
  getSegmentBetween,
  getStopDisplayName,
  getStopNote,
  isHotelNode,
  getOwnedPassLink,
  getOwnedPassSource,
});

// 每天的交通費：整趟每一段交通（跟票券試算同一份）依城市票價粗估
const transportCostByDay = computed(() => {
  const ctx = {
    cityId: state.value.cityId,
    customDestination: state.value.customDestination,
    placeHint: `${currentCityLabel.value} ${state.value.customDestination || ""}`,
  };
  const byDay = new Map<number, typeof tripSegments.value>();
  for (const seg of tripSegments.value) byDay.set(seg.dayNumber, [...(byDay.get(seg.dayNumber) || []), seg]);
  return new Map([...byDay].map(([dayNumber, segs]) => [dayNumber, dayTransportCost(segs, ctx)]));
});
function dayCostFor(day: { dayNumber: number; placeIds: string[] } | undefined) {
  if (!day) return plannerDayCost([]);
  return plannerDayCost(
    day.placeIds.flatMap((id) => {
      const place = resolvePlaceById(id);
      if (!place || isAirportPlace(place) || isHotelNode(place) || isTransitPlaceholderPlace(place)) return [];
      return [{ name: place.name, estimatedCostTwd: place.estimatedCostTwd, verified: Boolean(getPlaceById(id)) }];
    }),
    transportCostByDay.value.get(day.dayNumber),
  );
}
const currentDayCost = computed(() => dayCostFor(currentDay.value));
const tripCostTwd = computed(() => state.value.days.reduce((sum, d) => sum + dayCostFor(d).totalTwd, 0));

// 右欄「本路線常用票券」每列的狀態（PlannerCityPasses 用）
const cityPassRows = computed(() =>
  cityRecommendedPasses.value.map((pass) => ({
    pass,
    usedSegments: getPassUsedSegmentCount(pass.id),
    owned: isPassOwned(pass.id),
    ownedLink: getOwnedPassLink(pass.id),
    buyUrl: getPlannerPassUrl(pass),
    markedToday: isPassMarkedOnCurrentDay(pass.id),
  })),
);

// 票券卡明細預設收合，點了才展開涵蓋清單
const expandedPassDetailIds = ref<Set<string>>(new Set());
function togglePassDetail(passId: string) {
  const next = new Set(expandedPassDetailIds.value);
  if (next.has(passId)) next.delete(passId);
  else next.add(passId);
  expandedPassDetailIds.value = next;
}
const showAlternativePasses = ref(false);
const step4LeftTab = ref<'tickets' | 'prep'>('tickets');
const step4MobileTab = ref<'share' | 'tickets' | 'prep'>('share');
const step4TicketBadgeCount = computed(
  () =>
    step4PrimaryRows.value.length +
    step4SupplementRows.value.length +
    step4EssentialRows.value.length +
    ticketTrial.value.singleTickets.length +
    (plannerEsimGroups.value.length > 0 ? 1 : 0)
);
const step4TodoBadge = computed(() => {
  const todos = state.privateNotes?.todos || [];
  if (!todos.length) return '';
  const done = todos.filter((t) => t.done).length;
  return `${done}/${todos.length}`;
});
const showNotWorthPasses = ref(false);

function openTicketSheet(passId?: string | null) {
  if (!showTicketTrial.value) return;
  ticketSheetFocusPassId.value = passId || null;
  showTicketSheet.value = true;
  if (passId && import.meta.client) {
    nextTick(() => {
      document
        .getElementById(`ticket-trial-${passId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }
}

function getSegmentBetween(index: number) {
  if (index >= currentDayPlaces.value.length - 1) return null;
  const from = currentDayPlaces.value[index];
  const to = currentDayPlaces.value[index + 1];
  const segOv = currentDay.value?.segmentOverrides?.[index];
  const live = liveResultFor(from, to, segOv);

  const resolved = resolveSegmentDisplay({
    from,
    to,
    dayTransportMode: currentDay.value?.transportMode || state.value.transportMode,
    override: segOv,
    live,
    isToday: isCurrentDayToday.value,
    gapMinutes: currentDayTimeline.value[index + 1]?.gapMinutesBefore || 0,
    placeHint: `${currentCityLabel.value} ${state.value.customDestination || ""}`,
    plainIncludeTotals: false,
  });

  return {
    ...resolved,
    liveSteps: live?.steps || ([] as LiveTransitStep[]),
    liveProvider: live?.provider,
  };
}

// 排順序面板：整天縮成一列一站，搬完按完成才套用
const reorderSheetOpen = ref(false);
const reorderStops = computed(() =>
  currentDayPlaces.value.map((place, idx) => ({
    id: currentDayStopKeys.value[idx] || place.id,
    name: getStopDisplayName(place, idx),
    timeLabel: delayedStops.value[idx]
      ? minutesToHhmm(delayedStops.value[idx]!.actualStartMin)
      : undefined,
  })),
);
function applyReorder(order: number[]) {
  applyOrderIndices(order);
}

// 左欄時間軸每一站要顯示的內容（PlannerTimelineList 用）：站點卡片＋往下一站的交通段
const timelineRows = computed(() =>
  currentDayPlaces.value.map((place, idx) => {
    const stop = delayedStops.value[idx];
    const isLast = idx === currentDayPlaces.value.length - 1;
    return {
      key: currentDayStopKeys.value[idx] || place.id,
      place,
      isPlaceholder: isPlaceholderHotelPlace(place),
      isMeal: isMealNode(place),
      isHotel: isHotelNode(place),
      delayedStop: stop,
      startLabel: stop ? minutesToHhmm(stop.actualStartMin) : undefined,
      endLabel: stop
        ? isLast && lastAirportWait.value
          ? state.value.flight?.departureTime
          : minutesToHhmm(stop.actualEndMin)
        : undefined,
      mealLabel: getMealTypeLabel(place, idx),
      mealOverrideNone: getStopMealOverride(idx) === "none",
      ticket: getStopTicket(idx),
      ticketTag: getStopTicketTag(place, idx),
      ticketPassId: getStopTicketPass(place, idx)?.id,
      displayName: getStopDisplayName(place, idx),
      note: getStopNote(idx),
      closedDayWarning: getClosedDayWarning(place),
      ticketUrl: normalizeTicketUrl(getStopTicket(idx)?.ticketUrl),
      stayLabel: getStopStayLabel(idx),
      unlocated: unlocatedStopIndices.value.includes(idx),
      // 第一個沒定位的站起，進站那段路程是 0 分，之後的時間都只是大概（規則見 utils/unlocatedStop.ts）
      timeUncertain: firstUnlocatedIdx.value >= 0 && idx >= firstUnlocatedIdx.value,
      segment: getSegmentBetween(idx),
      segmentRoughReason: isLast
        ? null
        : isStopUnlocated(idx) || isStopUnlocated(idx + 1)
          ? "有站還沒定位"
          : isPlaceholderHotelPlace(place) ||
              Boolean(currentDayPlaces.value[idx + 1] && isPlaceholderHotelPlace(currentDayPlaces.value[idx + 1]))
            ? "住宿還沒填"
            : null,
      segmentHasPass: !!getSegmentPass(idx),
      segmentAccountingSuffix: getSegmentAccounting(idx)?.suffix,
      segmentTicketLabel: getSegmentTicketLabel(idx),
      naverUrl: getNaverSegmentUrl(idx),
    };
  }),
);

// 抵達日第一站不是機場：時間軸提示「機場過去的路程沒算」，可一鍵把內建機場排成第一站
// （之後的車程用機場座標算，入境時間用機場的建議停留，不自己編分鐘）
const missingArrivalAirportName = computed(() => {
  if (!outboundFlightEvent.value || !cityAirportPlace.value) return null;
  // 飛別的機場進來（使用者填的落地機場不是城市內建機場）就不提示補內建機場
  if (!isSameArrivalAirport(state.value.flight, cityAirportPlace.value)) return null;
  const first = currentDayPlaces.value[0];
  if (!first || isAirportPlace(first)) return null;
  return cityAirportPlace.value.name;
});
function prependArrivalAirport() {
  if (isReadonly.value || !cityAirportPlace.value || !currentDay.value) return;
  pushUndoSnapshot();
  const cloned = clonePlaceAsIndependentStop(cityAirportPlace.value);
  insertPlaceIdAt(0, cloned.id);
  showActionToast(`已從「${cloned.name}」出發`, true);
}

// 左欄「DAY XX 使用票券」卡每列的狀態（PlannerDayTicketsCard 用）
const dayTicketRows = computed(() =>
  currentDayPasses.value.map((pass) => ({
    pass,
    owned: isPassOwned(pass.id),
    source: getOwnedPassSource(pass.id),
    ticketUrl: ownedPassTicketUrl(pass),
  })),
);

// DAY XX 使用票券卡右上角「全部票券夾」折疊，預設收合
const showAllOwnedTickets = ref(false);

// 順路／移動摘要條詳情折疊，預設收合
const showDaySummaryDetail = ref(false);
// 拉車提醒併入摘要條：順路分數高就只說拉車偏久，不說繞路，避免文案矛盾；
// 真的繞路時直接講出哪一段折返，不讓使用者自己猜
const dayTravelWarning = computed(() => {
  if (currentDayPlaces.value.length < 2) return "";
  if (dayTimeSummary.value.avoidableTravelMinutes >= DAY_TRAVEL_WARNING_MINUTES) return "拉車偏久";
  // 有站沒定位時分數是假座標算的，不說繞路（摘要條改提示先補定位）
  if (unlocatedStopIndices.value.length === 0 && efficiency.value.score < 65) return efficiency.value.detourDetail || "可能繞路";
  return "";
});

onMounted(() => {
  void initPersonalTickets();
});
watch(cloudTripId, (id) => {
  if (id) void initPersonalTickets();
});

// 進頁面讀回目前這天的固定行程鎖定
onMounted(() => {
  syncStopLocksFromStorage();
});

onBeforeUnmount(() => {
  // 離開規劃器（站內換頁）：等防抖的修改立刻送，不要丟掉
  flushScheduledSync();
  if (actionToastTimer) clearTimeout(actionToastTimer);
  if (import.meta.client) {
    window.removeEventListener("keydown", handleGlobalUndoKeydown);
  }
});

// 調整今日選單：瘦身／換一批／雨天換室內／整天對調（見 composables/usePlannerAdjustDay.ts）
const {
  showAdjustDaySheet,
  daySwapTargets,
  applyDaySwap,
  dayEndMin,
  dayOverfull,
  slimCandidates,
  emptiestOtherDay,
  applySlimRemove,
  applySlimMove,
  swapBatchCount,
  applySwapBatch,
  rainSwapTargets,
  applyRainSwap,
} = usePlannerAdjustDay({
  state,
  currentDay,
  currentDayPlaces,
  delayedStops,
  isReadonly,
  isHotelNode,
  placePool,
  resolvePlaceById,
  getStopStayMinutes,
  pushUndoSnapshot,
  remapDayIndexMaps,
  remapStopLocks,
  remapStoredStopLocks,
  showActionToast,
  captureStopLocks,
  restoreStopLocks,
});

// 天氣：這天預報會下雨就加一則提醒，有戶外站可一鍵換室內（utils/dayWeather.ts）
const { summary: currentDayWeather } = useDayWeather({
  startDate: computed(() => state.value.startDate),
  dayNumber: computed(() => currentDay.value?.dayNumber || 1),
  cityId: computed(() => state.value.cityId),
  customDestination: computed(() => state.value.customDestination),
  places: currentDayPlaces,
});
const weatherAlert = computed(() =>
  rainAlert(currentDayWeather.value, rainSwapTargets.value.map((p) => shortPlaceName(p.name))),
);
const allDayAlerts = computed<SanityAlert[]>(() =>
  weatherAlert.value ? [...daySanityAlerts.value, weatherAlert.value] : daySanityAlerts.value,
);
// 摘要條下的健檢警告：排太滿時只留收班的「太晚」；摘要條已放「先補定位」時不再重複「尚未取得真實座標」
const summaryBarAlerts = computed(() => {
  if (dayOverfull.value) return allDayAlerts.value.filter((a) => a.id !== "too-late" || a.detail.includes("收班"));
  if (unlocatedStopIndices.value.length > 0) return allDayAlerts.value.filter((a) => a.id !== "unlocated");
  return allDayAlerts.value;
});
function onAlertAction(key: "rain-swap") {
  if (key === "rain-swap") applyRainSwap();
}

</script>

<template>
  <div
    class="w-full min-w-0 max-w-6xl mx-auto px-3.5 sm:px-8 pt-6 sm:pt-8 pb-28 space-y-5 sm:space-y-6 [overflow-anchor:none]"
    :aria-busy="isInitialLoading"
  >
    <!-- 初始載入：雲端行程還沒回來前不要露出預設的半成品時間軸；
         不透明，否則會透出預設的「釜山・1 天・0 站」 -->
    <LoadingSpinner v-if="isInitialLoading" overlay opaque size="lg" label="正在載入行程…" />
    <!-- 多人共編版本衝突提醒條（不靜默覆蓋旅伴修改） -->
    <div
      v-if="cloudSyncStatus === 'conflict'"
      class="text-desc rounded-2xl bg-[#FDF2EC] border border-[#C97355] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div class="space-y-1">
        <p class="text-[#9A3E20] font-medium">
          <AppIcon name="warning" :size="14" /> 旅伴剛剛也改了這份行程（v{{ cloudConflictVersion }}），你的修改還沒存上去。
        </p>
        <p v-if="conflictDifferences.length" class="text-[#9A3E20]">
          兩邊不一樣的地方：{{ conflictDifferences.join("、") }}
        </p>
        <p class="text-[#7B5A4E]">你的修改先留在這台裝置，重新整理也不會不見；選好要用哪一份再繼續。</p>
      </div>
      <div class="flex shrink-0 flex-wrap gap-2">
        <button
          type="button"
          class="rounded-full bg-[#B84A27] hover:bg-[#9A3E20] text-white px-4 font-medium btn-h-sm"
          @click="confirmUseTheirs"
        >
          用旅伴的版本
        </button>
        <button
          type="button"
          class="rounded-full border border-[#C97355] bg-white text-[#9A3E20] hover:border-[#9A3E20] px-4 font-medium btn-h-sm"
          @click="confirmKeepMine"
        >
          用我的版本
        </button>
        <button
          type="button"
          class="rounded-full border border-[#C97355] bg-white text-[#9A3E20] hover:border-[#9A3E20] px-4 font-medium btn-h-sm"
          @click="saveMineAsCopy"
        >
          另存我的版本
        </button>
      </div>
    </div>

    <!-- 唯讀分享模式提示條 -->
    <div
      v-if="isReadonly"
      class="bg-[#DCEFE0] border border-[#4A6B5D]/30 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <p class="text-desc text-[#4A6B5D] font-medium">
        這是旅伴分享給你的行程表（目前僅供瀏覽）。想調整順序或加景點，點旁邊就能存一份自己改。
      </p>
      <button
        type="button"
        class="shrink-0 bg-[#4A6B5D] hover:bg-[#3A574B] text-[#FAF8F3] font-medium px-4 transition-colors btn-h-sm"
        @click="handleForkReadonly"
      >
        複製一份自己改
      </button>
    </div>

    <!-- 頂部標頭：桌機左標題＋切換行程膠囊、右動作按鈕同一行，第一屏更緊湊；手機標題與切換同列、動作精簡 -->
    <section class="px-1 py-3 sm:px-2 sm:py-4 space-y-3 sm:space-y-4">
      <div class="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex items-start gap-2 sm:items-center sm:gap-2.5">
            <div class="min-w-0 flex-1 sm:flex-initial">
              <h1 class="sr-only">{{ state.title }} — 我的行程</h1>
              <label for="trip-title" class="sr-only">行程名稱</label>
              <textarea
                id="trip-title"
                v-model="state.title"
                :disabled="isReadonly"
                rows="1"
                class="input-display text-page w-full resize-none overflow-hidden [field-sizing:content] font-bold text-[#3D2C24] bg-transparent border-b border-transparent hover:border-[#CFC3B1] focus:border-[#3D2C24] focus:outline-none pb-0.5 disabled:opacity-90"
                @keydown.enter.prevent
              />
            </div>

            <!-- 多行程切換：點擊開啟全站統一的 BottomSheet（含搜尋框與並排底部按鈕） -->
            <div v-if="!isReadonly" class="shrink-0 pt-0.5 sm:pt-0">
              <button
                type="button"
                class="text-mini sm:text-desc inline-flex items-center gap-1 rounded-full bg-[#F2EFE9] hover:bg-[#E7E1D6] px-3 py-1 font-semibold text-[#3D2C24] hover:text-[#3D2C24] transition-colors whitespace-nowrap"
                :aria-expanded="showTripsSwitcher"
                @click="toggleTripsSwitcher"
              >
                <span class="sm:hidden" :aria-label="`切換行程（${savedTripsList.length} 份）`">切換</span>
                <span class="hidden sm:inline">切換行程 ({{ savedTripsList.length }})</span>
                <ChevronIcon :open="showTripsSwitcher" />
              </button>

              <PlannerTripSwitcherSheet
                :open="showTripsSwitcher"
                :trips="savedTripsList"
                :current-trip-id="cloudTripId || plannerId"
                @close="showTripsSwitcher = false; openTripMenuId = ''"
                @select="switchToSavedTrip"
                @delete="deleteSavedTrip"
                @create="createBrandNewTrip"
              />
            </div>
          </div>

          <p class="text-desc flex w-full flex-wrap items-center gap-x-1 text-[#736862]">
            <span class="whitespace-nowrap">{{ currentCityLabel }}</span><span aria-hidden="true">・</span><span class="whitespace-nowrap">{{ state.days.length }} 天</span><span aria-hidden="true">・</span><span class="whitespace-nowrap">{{ totalStopsCount }} 站</span><template v-if="travelStyleLabels.length"><span aria-hidden="true" class="hidden sm:inline">・</span><span class="hidden min-w-0 sm:inline"><span v-for="(styleLabel, styleIdx) in travelStyleLabels" :key="styleLabel" class="whitespace-nowrap">{{ styleLabel }}{{ styleIdx < travelStyleLabels.length - 1 ? '、' : '' }}</span></span></template><span aria-hidden="true" class="hidden sm:inline">・</span><span class="hidden whitespace-nowrap sm:inline">{{ state.transportMode === 'car' ? '自駕' : state.transportMode === 'taxi' ? '計程車' : '大眾運輸' }}</span><span aria-hidden="true" :class="isReadonly ? '' : 'hidden sm:inline'">・</span><span class="whitespace-nowrap" :class="isReadonly ? '' : 'hidden sm:inline'">{{ isReadonly ? '只能看' : '可編輯' }}</span><template v-if="!isReadonly && cloudTripId && cloudEditKey"><span aria-hidden="true" class="hidden sm:inline">・</span><span class="hidden whitespace-nowrap sm:inline">可共編</span></template><template v-if="cloudSyncStatus === 'conflict'"><span aria-hidden="true">・</span><span class="whitespace-nowrap font-medium text-[#B84A27]">有修改還沒同步</span></template><template v-else-if="cloudSyncStatus === 'synced'"><span aria-hidden="true">・</span><span class="whitespace-nowrap font-medium text-[#4A6B5D]">已同步</span></template><template v-else-if="cloudSyncStatus === 'syncing'"><span aria-hidden="true">・</span><span class="whitespace-nowrap">同步中…</span></template><template v-else-if="lastSavedAt"><span aria-hidden="true">・</span><span class="whitespace-nowrap"><span class="hidden sm:inline">已自動</span>儲存 {{ lastSavedAt }}</span></template>
          </p>
        </div>

        <!-- 動作列：桌機靠右對齊標題列，手機維持「出門手冊」＋「更多 ▾」精簡版 -->
        <div class="flex shrink-0 items-center justify-end gap-1.5 sm:flex-wrap sm:gap-2">
          <!-- 還沒有站時手冊沒有內容，不佔最大的位置 -->
          <button
            v-if="totalStopsCount > 0"
            type="button"
            class="min-w-0 flex-1 sm:flex-none max-sm:text-desc inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-full bg-[#233034] hover:bg-[#192428] disabled:opacity-60 text-[#FAF8F3] font-bold px-3.5 sm:px-5 transition-colors h-9 sm:btn-h-sm whitespace-nowrap"
            :disabled="creatingCloudTrip"
            :aria-busy="creatingCloudTrip"
            @click="handleOpenTripGuide"
          >
            <LoadingSpinner v-if="creatingCloudTrip" size="sm" label="" />
            {{ creatingCloudTrip ? "準備中…" : "出門手冊" }} <ExternalIcon v-if="!creatingCloudTrip" />
          </button>

          <button
            v-if="plannerStep !== 4"
            type="button"
            class="max-sm:!hidden sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[#3D2C24] bg-white hover:bg-[#F6F1E7] disabled:opacity-60 text-[#3D2C24] font-bold px-4 transition-colors btn-h-sm whitespace-nowrap"
            :disabled="creatingCloudTrip"
            :aria-busy="creatingCloudTrip"
            @click="handleShareReadonly"
          >
            <LoadingSpinner v-if="creatingCloudTrip" size="sm" label="" />
            <template v-if="creatingCloudTrip">準備中…</template>
            <template v-else>分享與共編</template>
          </button>

          <button
            v-if="!isReadonly"
            type="button"
            class="max-sm:!hidden sm:shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#F2EFE9] hover:bg-[#E7E1D6] text-[#3D2C24] font-bold px-3.5 transition-colors btn-h-sm whitespace-nowrap"
            data-testid="open-wish-pool"
            @click="openWishPool"
          >
            許願池
            <span v-if="openWishCount" class="font-mono-num rounded-full bg-[#233034] px-1.5 text-mini leading-5 text-[#FAF8F3]" :aria-label="`${openWishCount} 個還沒排`">{{ openWishCount }}</span>
          </button>

          <!-- 手機收進「更多」；.btn-h-sm 會蓋掉 hidden 的 display，所以用 !important 藏 -->
          <button
            v-if="!isReadonly && undoStack.length > 0"
            type="button"
            title="復原上一步（Ctrl+Z）"
            class="max-sm:!hidden shrink-0 rounded-full border border-[#DDD3C4] bg-white hover:border-[#3D2C24] text-[#736862] hover:text-[#3D2C24] px-3.5 transition-colors btn-h-sm whitespace-nowrap"
            @click="handleUndo"
          >
            ↶ 復原
          </button>

          <div class="relative shrink-0">
            <button
              type="button"
              class="max-sm:text-desc inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-full px-2.5 text-[#736862] hover:bg-[#F2EFE9] hover:text-[#3D2C24] font-semibold transition-colors h-9 sm:btn-h-sm whitespace-nowrap"
              :aria-expanded="showMoreActions"
              @click="showMoreActions = !showMoreActions"
            >
              更多
              <span v-if="openWishCount" class="sm:hidden font-mono-num rounded-full bg-[#233034] px-1.5 text-mini leading-4 text-[#FAF8F3]">{{ openWishCount }}</span>
              <ChevronIcon :open="showMoreActions" />
            </button>

            <div
              v-if="showMoreActions"
              class="text-desc absolute right-0 mt-2 w-52 rounded-xl bg-white border border-[#DDD3C4] shadow-lg py-1.5 z-30"
            >
              <button
                v-if="plannerStep !== 4"
                type="button"
                class="sm:hidden w-full px-3.5 py-2 text-left text-[#3D2C24] hover:bg-[#FAF8F3]"
                @click="showMoreActions = false; handleShareReadonly()"
              >
                分享與共編
              </button>
              <button
                v-if="!isReadonly"
                type="button"
                class="sm:hidden w-full px-3.5 py-2 text-left text-[#3D2C24] hover:bg-[#FAF8F3] flex items-center justify-between border-b border-[#EDE6DA] mb-1"
                @click="showMoreActions = false; openWishPool()"
              >
                <span>許願池</span>
                <span v-if="openWishCount" class="font-mono-num rounded-full bg-[#233034] px-1.5 text-mini leading-5 text-[#FAF8F3]">{{ openWishCount }}</span>
              </button>
              <button
                v-if="!isReadonly && undoStack.length > 0"
                type="button"
                class="sm:hidden w-full px-3.5 py-2 text-left text-[#3D2C24] hover:bg-[#FAF8F3] border-b border-[#EDE6DA] mb-1"
                @click="showMoreActions = false; handleUndo()"
              >
                ↶ 復原上一步
              </button>
              <button
                type="button"
                class="w-full px-3.5 py-2 text-left text-[#3D2C24] hover:bg-[#FAF8F3] flex items-center justify-between"
                @click="showMoreActions = false; goToPlannerStep(4)"
              >
                <span>傳給旅伴</span>
                <ExternalIcon />
              </button>
              <button
                v-if="!isReadonly"
                type="button"
                class="w-full px-3.5 py-2 text-left text-[#3D2C24] hover:bg-[#FAF8F3]"
                data-testid="open-split"
                @click="showMoreActions = false; showSplitSheet = true"
              >
                分帳
              </button>
              <button
                v-if="!isReadonly"
                type="button"
                class="w-full px-3.5 py-2 text-left text-[#3D2C24] hover:bg-[#FAF8F3] flex items-center justify-between"
                @click="setTripTransportMode(state.transportMode === 'transit' ? 'taxi' : state.transportMode === 'taxi' ? 'car' : 'transit'); showMoreActions = false"
              >
                <span>改為{{ state.transportMode === 'transit' ? '計程車' : state.transportMode === 'taxi' ? '自駕' : '大眾運輸' }}</span>
              </button>
              <button
                v-if="!isReadonly"
                type="button"
                class="w-full px-3.5 py-2 text-left text-[#4A6B5D] hover:bg-[#DCEFE0]/50 border-t border-[#EDE6DA] mt-1 pt-2"
                @click="showMoreActions = false; togglePublishPanel()"
              >
                {{ showPublishPanel ? '收合' : '公開到行程靈感' }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div
        v-if="authLoaded && !authUser && !isReadonly && totalStopsCount > 0 && !guestSavePromptDismissed"
        class="text-desc flex items-center gap-2 text-[#736862]"
      >
        <span class="min-w-0 flex-1 sm:min-w-[200px]"><span class="sm:hidden">登入保存，換手機也找得到</span><span class="hidden sm:inline">登入後這份行程會存進你的帳號，換手機也找得到。</span></span>
        <button
          type="button"
          class="shrink-0 font-medium text-[#4A6B5D] underline underline-offset-4 hover:text-[#3D2C24]"
          @click="loginWithGoogle()"
        >
          <span class="sm:hidden">登入</span><span class="hidden sm:inline">用 Google 登入保存</span>
        </button>
        <button
          type="button"
          aria-label="關閉提示"
          class="btn-icon-sm btn-remove -mr-1.5 shrink-0"
          @click="guestSavePromptDismissed = true"
        ><CloseIcon /></button>
      </div>

      <!-- 公開分享投稿成功通知 -->
      <div
        v-if="publishedSlug"
        class="text-desc bg-[#DCEFE0] border border-[#4A6B5D]/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
      >
        <span class="text-[#4A6B5D] font-medium">
          已公開刊登至「行程攻略」，其他旅人現在可以瀏覽並複製你的路線！
        </span>
        <div class="flex items-center gap-3 shrink-0">
          <NuxtLink
            :to="`/itinerary/${publishedSlug}`"
            class="font-semibold text-[#3D2C24] underline underline-offset-4 hover:text-[#4A6B5D]"
          >
            查看公開頁面 →
          </NuxtLink>
          <NuxtLink
            to="/itinerary"
            class="text-[#736862] underline underline-offset-4 hover:text-[#3D2C24]"
          >
            看全部行程
          </NuxtLink>
        </div>
      </div>

      <p
        v-if="shareMessage"
        class="text-desc text-[#4A6B5D] bg-[#DCEFE0] border border-[#4A6B5D]/25 px-3.5 py-2"
      >
        {{ shareMessage }}
      </p>

      <!-- 4 步驟引導頁籤列（一次只專注一步，隨時可前後切換） -->
      <nav
        ref="plannerStepsRef"
        aria-label="行程規劃步驟"
        class="pt-3 border-t border-[#EDE6DA] grid grid-cols-4 gap-1.5 sm:gap-2 scroll-mt-32"
      >
        <PlannerStepTabs
          :steps="PLANNER_STEPS"
          :planner-step="plannerStep"
          :has-flight="!!state.flight"
          :has-hotel="allHotels.length > 0"
          :has-stops="totalStopsCount > 0"
          @select="goToPlannerStep"
        />
      </nav>
    </section>

    <!-- ==================== STEP 1：基本設定 ==================== -->
    <PlannerStep1 v-if="plannerStep === 1" :state="state" :readonly="isReadonly" :is-custom-destination="isCustomDestination" :destination-lookup-status="destinationLookupStatus" :is-auto-generated="Boolean(state.autoGenerate?.input)" :stop-count="totalStopsCount" :regenerating="regenerating" @regenerate="handleRegenerate" @toggle-style="toggleTravelStyle" @toggle-interest="toggleInterest" @switch-city="switchCity" @enable-custom="enableCustomDestination" @change-custom-destination="changeCustomDestination" @set-days="setDayCount" @set-transport-mode="setTripTransportMode" />
    <!-- ==================== STEP 2：喜好・班機・住宿 ==================== -->
    <PlannerStep2
      v-if="plannerStep === 2"
      v-model:show-hotel-editor="showHotelEditor"
      v-model:show-car-editor="showCarEditor"
      v-model:new-hotel-check-in-day="newHotelCheckInDay"
      v-model:new-hotel-check-out-day="newHotelCheckOutDay"
      v-model:new-hotel-note="newHotelNote"
      :state="state"
      :readonly="isReadonly"
      :is-custom-destination="isCustomDestination"
      :city-label="currentCityLabel"
      :effective-destination-text="effectiveDestinationText"
      :all-hotels="allHotels"
      :missing-hotel-hint="missingHotelHint"
      @adjust-member="adjustMember"
      @start-edit-flight="startEditFlight"
      @import-booking="showBookingImport = true"
      @clear-flight="clearFlight"
      @ensure-flight-time="ensureFlightTime"
      @remove-hotel-stay="removeHotelStay"
      @update-hotel-stay="updateHotelStay"
      @select-hotel="setTripHotel"
      @start-edit-car-rental="startEditCarRental"
      @clear-car-rental="clearCarRental"
      @set-trip-kind="setTripKind"
    />

    <!-- ==================== STEP 3：排每日景點與餐廳（主畫面 100% 專注時間軸與地圖） ==================== -->
    <div v-if="plannerStep === 3" class="w-full min-w-0 max-w-full space-y-4 pb-6">
      <!-- 天數頁籤與當日開跑時間條：手機分兩列（日期＋票券試算／開跑＋複製＋新增），
           按鈕可換行，絕不把整頁撐出水平捲動；桌機維持單列 -->
      <div ref="step3TopRef">
        <PlannerDayHeader
          :day-number="currentDay?.dayNumber || 1"
          :date-label="currentDayDateInfo?.shortLabel"
          :stop-count="currentDayStopCount"
          :has-stops="totalStopsCount > 0"
          :ticket-trial-count="ticketTrialCount"
          :show-ticket-trial="showTicketTrial"
          :has-day="!!currentDay"
          :start-time="effectiveCurrentDayStartTime"
          :readonly="isReadonly"
          @open-ticket-sheet="openTicketSheet()"
          :meetup-text="currentMeetupChipText"
          :transport-mode="currentDay?.transportMode || state.transportMode"
          @update:transport-mode="currentDay && (currentDay.transportMode = $event as typeof state.transportMode)"
          :can-apply-mode-to-all="dayModeDiffersSomewhere"
          @apply-mode-to-all="setTripTransportMode(($event || state.transportMode) as typeof state.transportMode)"
          :day-title="dayTitleBody(currentDay?.title)"
          @update:day-title="updateDayTitle"
          @commit-day-title="resetDayTitleIfEmpty"
          @open-meetup="showMeetupSheet = true"
          @duplicate-day="duplicateCurrentDay"
        />
        <PlannerMeetupSheet
          :open="showMeetupSheet"
          :day-number="currentDay?.dayNumber || 1"
          :meetup="currentDay?.meetup"
          :suggestions="meetupSuggestions"
          :start-time="effectiveCurrentDayStartTime"
          @close="showMeetupSheet = false"
          @save="saveCurrentDayMeetup"
        />
      </div>

      <!-- 手機／平板專屬 Step 3 分頁列（時間軸｜地圖｜加景點，一指秒切免狂滑；
           當天還沒排站時不顯示「＋加景點」分頁，避免與空狀態卡內的按鈕重複） -->
      <PlannerStep3MobileTabs
        ref="mobileStep3TabsRef"
        :tab="mobileStep3Tab"
        :stop-count="currentDayStopCount"
        :show-places-tab="!isReadonly && currentDayPlaces.length > 0"
        @select="setMobileStep3Tab"
      />

      <!-- 雙欄工作區（主畫面專注於順路評分、時間軸與地圖） -->
      <div class="grid w-full min-w-0 max-w-full grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      <!-- 左側：每日行程排序列表 -->
      <section
        class="min-w-0 max-w-full lg:col-span-7 space-y-4"
        :class="mobileStep3Tab === 'timeline' ? 'block' : 'hidden lg:block'"
      >

        <!-- 班機時間窗與趕機風險檢查條（於 Day 1 與最後一天自動顯示） -->
        <PlannerFlightWindowBar
          v-if="flightWindowCheck.active && flightWindowCheck.status !== 'ok'"
          :check="flightWindowCheck"
        />

        <!-- DAY XX 使用票券：當日標記票券與隨身票券夾合併成一張卡，
             已購顯示已購票標籤並可整列點開，未購維持票價與外部連結；
             整趟已購票券收在右上角折疊入口，預設收合 -->
        <PlannerDayTicketsCard
          v-if="currentDayPasses.length > 0 || ownedTicketsSummary.length > 0"
          v-model:show-all="showAllOwnedTickets"
          :day-number="currentDay?.dayNumber || 1"
          :rows="dayTicketRows"
          :owned-tickets="ownedTicketsSummary"
          :owned-count="state.ownedPassIds?.length || 0"
          :readonly="isReadonly"
          @open-ticket="openTicketSheet"
          @unmark="togglePassOnCurrentDay"
        />

        <!-- 生成時沒排進去的必去口袋：明說哪個、為什麼，不默默消失 -->
        <section
          v-if="state.generationNotes?.length"
          data-testid="generation-notes"
          class="rounded-2xl border border-[#F0D9A8] bg-[#FFF9EC] px-4 py-3"
          aria-label="必去景點提醒"
        >
          <div class="flex items-start justify-between gap-2">
            <p class="text-card font-bold text-[#3D2C24]">有必去景點沒排進去</p>
            <button type="button" class="text-desc shrink-0 text-[#736862] underline underline-offset-4" @click="state.generationNotes = undefined">知道了</button>
          </div>
          <ul class="mt-1 space-y-0.5">
            <li v-for="(n, i) in state.generationNotes" :key="i" class="text-desc break-words text-[#8A5A00]"><AppIcon name="warning" :size="14" /> {{ n }}</li>
          </ul>
        </section>

        <!-- 換據點建議：不是「沒排進去」，是「可以更順」，所以綠底不是黃底，
             而且發布檢查不擋 -->
        <section
          v-if="state.stayAdvices?.length"
          data-testid="stay-advices"
          class="rounded-2xl border border-[#DCE6E0] bg-[#F2F6F4] px-4 py-3"
          aria-label="換據點建議"
        >
          <div class="flex items-start justify-between gap-2">
            <p class="text-card font-bold text-[#3D2C24]">換個地方住會更順</p>
            <button type="button" class="text-desc shrink-0 text-[#736862] underline underline-offset-4" @click="state.stayAdvices = undefined">知道了</button>
          </div>
          <ul class="mt-1 space-y-0.5">
            <li v-for="(n, i) in state.stayAdvices" :key="i" class="text-desc break-words text-[#4A6B5D]"><AppIcon name="bulb" :size="14" /> {{ n }}</li>
          </ul>
        </section>

        <!-- 貼上排好的行程後：整份每天的檢查結果 -->
        <section
          v-if="importCheck"
          ref="importCheckRef"
          data-testid="import-check"
          class="scroll-mt-24 rounded-2xl border px-4 py-3"
          :class="importCheckIssueDays.length ? 'border-[#F0D9A8] bg-[#FFF9EC]' : 'border-[#B9CFC2] bg-[#EFF5F1]'"
          aria-label="行程檢查結果"
        >
          <div class="flex items-start justify-between gap-2">
            <p class="text-card font-bold text-[#3D2C24]">
              {{ importCheckIssueDays.length ? `檢查結果：${importCheckIssueDays.length} 天要注意` : "檢查結果：沒發現大問題" }}
            </p>
            <button type="button" class="text-desc shrink-0 text-[#736862] underline underline-offset-4" @click="importCheck = null">收起</button>
          </div>
          <p v-if="!importCheckIssueDays.length" class="text-desc mt-1 text-[#385347]">每天的交通段都接得上，也沒有排到打烊或公休。改了行程，每天上方會即時提醒。</p>
          <ul v-if="importCheckIssueDays.length" class="mt-2 space-y-2" data-testid="import-check-days">
            <li v-for="d in importCheckIssueDays" :key="d.dayIndex">
              <p class="text-label font-bold text-[#3D2C24]">D{{ state.days[d.dayIndex]?.dayNumber ?? d.dayIndex + 1 }}</p>
              <ul class="mt-0.5 space-y-0.5">
                <li v-for="a in d.alerts" :key="a.id">
                  <button
                    type="button"
                    class="text-desc w-full text-left break-words hover:underline"
                    :class="a.level === 'error' ? 'text-[#9A3E20]' : 'text-[#8A5A00]'"
                    @click="jumpToImportCheck(d.dayIndex, a.stopIdx)"
                  >
                    <AppIcon :name="a.level === 'error' ? 'ban' : 'warning'" :size="14" /> {{ a.title }}
                  </button>
                </li>
              </ul>
            </li>
          </ul>
          <div v-if="importFilledNotes.length" class="mt-3 rounded-xl bg-white/70 px-3 py-2" data-testid="import-filled-notes">
            <p class="text-label font-bold text-[#3D2C24]">系統先補上的（原文沒寫）</p>
            <ul class="mt-0.5 space-y-0.5">
              <li v-for="(n, i) in importFilledNotes" :key="i" class="text-desc break-words text-[#736862]">・{{ n }}</li>
            </ul>
          </div>
        </section>

        <!-- 當日 0 站時若仍有提醒（例如完整天過空），單獨顯示；有站點時與下方摘要條合併成一張卡 -->
        <PlannerSanityAlerts
          v-if="currentDayPlaces.length === 0"
          :alerts="allDayAlerts"
          @jump-stop="jumpToAlertStop"
          @action="onAlertAction"
          @remove-stop="removePlaceAt"
        />

        <!-- 順路／移動摘要＋當日注意事項合併成同一張卡；下方摘要條已顯示「排太滿（至 HH:MM）」時，
             不再重複列純深夜／凌晨提醒（有末班車收班風險或其他問題才在下半部展開） -->
        <PlannerDaySummaryBar
          v-if="currentDayPlaces.length > 0"
          v-model:show-detail="showDaySummaryDetail"
          :stop-count="currentDayPlaces.length"
          :overfull="dayOverfull"
          :day-end-label="minutesToHhmm(dayEndMin)"
          :score="efficiency.score"
          :travel-warning="dayTravelWarning"
          :summary="dayTimeSummary"
          :can-adjust="!isReadonly && (currentDayPlaces.length >= 3 || daySwapTargets.length > 0)"
          :day-cost="currentDayCost"
          :trip-cost-twd="tripCostTwd"
          :unlocated-count="unlocatedStopIndices.length"
          @adjust="showAdjustDaySheet = true"
          @locate="locateFirstUnlocatedStop"
        >
          <template #alerts>
            <PlannerSanityAlerts
              embedded
              :alerts="summaryBarAlerts"
              @jump-stop="jumpToAlertStop"
              @action="onAlertAction"
              @remove-stop="removePlaceAt"
            />
          </template>
        </PlannerDaySummaryBar>

        <!-- 一鍵重排：已有指定時間先提示；已是最順則直接告知 -->
        <PlannerReorderNotice
          :confirming="reorderConfirm"
          :fixed-start-count="fixedStartCount"
          :notice="reorderNotice"
          @confirm="confirmReorderDay"
          @cancel="reorderConfirm = false"
          @dismiss-notice="reorderNotice = ''"
        />

        <!-- 順路自動推薦卡片（抽離至 PlannerRouteComparisonCard.vue） -->
        <PlannerRouteComparisonCard
          v-if="!isReadonly && routeSuggestion.hasImprovement && !routeSuggestionDismissed"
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
          @dismiss="dismissRouteSuggestion"
        />

        <!-- 套用後的還原提示條 -->
        <div
          v-else-if="!isReadonly && canUndoOptimizedOrder"
          class="text-desc bg-[#DCEFE0] border border-[#4A6B5D]/25 px-4 py-2.5 flex items-center justify-between gap-3"
        >
          <span class="text-[#4A6B5D] font-medium">
            已套用最佳順路順序，地圖與移動時間已同步更新。
          </span>
          <button
            type="button"
            class="text-[#3D2C24] underline underline-offset-4 hover:text-[#B84A27]"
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
          <p class="text-card font-semibold text-[#3D2C24]">
            這天還沒安排景點
          </p>
          <p v-if="!isReadonly" class="text-desc text-[#736862]">
            加入景點後，移動時間會自動算好。
          </p>
          <button
            v-if="!isReadonly"
            type="button"
            class="btn btn-brand btn-pill mx-auto mt-3 inline-flex items-center font-medium btn-h-md"
            @click="openAddSheet(0)"
          >
            ＋ 加景點
          </button>
          <p v-if="!isReadonly" class="pt-1">
            <button
              type="button"
              data-testid="route-text-open-empty"
              class="text-desc text-[#4A6B5D] underline underline-offset-4 hover:text-[#3D2C24]"
              @click="openRouteTextImport('guide')"
            >
              或貼上網路上看到的行程，自動分天加進來
            </button>
          </p>
          <p v-if="!isReadonly" class="pt-1">
            <button
              type="button"
              data-testid="route-text-own-open-empty"
              class="text-desc text-[#4A6B5D] underline underline-offset-4 hover:text-[#3D2C24]"
              @click="openRouteTextImport('own')"
            >
              已經自己排好了？貼上來幫你檢查
            </button>
          </p>
        </div>

        <template v-else>
          <!-- 排順序入口（手機）：站卡太高滑不完，三站以上才出現；桌機用拖曳 -->
          <div
            v-if="!isReadonly && currentDayPlaces.length >= 3"
            class="flex justify-end sm:hidden"
          >
            <button
              type="button"
              class="text-desc inline-flex items-center gap-1.5 rounded-full border border-[#E8E0D2] bg-[#FFFDF8] px-3 py-1.5 font-medium text-[#4A6B5D]"
              @click="reorderSheetOpen = true"
            >
              <span aria-hidden="true">⇅</span>排順序
            </button>
          </div>

          <!-- 可拖曳景點卡片清單 -->
          <PlannerTimelineList
            :rows="timelineRows"
            :readonly="isReadonly"
            :country-hint="resolveDestinationCountry(state.cityId, state.customDestination)"
            :dragging-index="draggingIndex"
            :highlighted-index="highlightedStopIndex"
            :drag-over-index="dragOverIndex"
            :drag-over-position="dragOverPosition"
            :outbound-flight="outboundFlightEvent"
            :return-flight="returnFlightEvent"
            :last-airport-wait="lastAirportWait"
            :missing-airport-name="isLastDayMissingAirport && cityAirportPlace ? cityAirportPlace.name : null"
            :missing-arrival-airport-name="missingArrivalAirportName"
            @open-add="openAddSheet"
            @open-stop="openStopSheet"
            @open-placeholder="openPlaceholderHotelSheet"
            @open-ticket="openTicketSheet"
            @dragstart="onDragStart"
            @dragover="onDragOver"
            @drop="onDrop"
            @dragend="onDragEnd"
            @open-segment="openSegmentSheet"
            @append-airport="appendReturnAirport"
            @prepend-airport="prependArrivalAirport"
            @relocate="locateStop"
          >
            <!-- 近郊日跟團比價：掛在「往近郊區」那段交通底下，跟自己轉車擺在同一個決定點；
                 第一站就在近郊區（前面沒有交通段）才退回放進站卡 -->
            <template #segment-extra="{ idx }">
              <div v-if="currentDayTour && currentDayTour.stopIdx === idx + 1" class="pb-1" data-testid="day-tour-links">
                <AffiliateCompareButtons
                  inline
                  :label="DAY_TOUR_LABEL"
                  :links="ticketCompareLinks(currentDayTour.hint.searchKeyword)"
                  @click="trackDayTourClick"
                />
              </div>
            </template>
            <template #stop-extra="{ idx }">
              <div v-if="currentDayTour && currentDayTour.stopIdx === 0 && idx === 0" class="mt-1.5" data-testid="day-tour-links">
                <AffiliateCompareButtons
                  inline
                  :label="DAY_TOUR_LABEL"
                  :links="ticketCompareLinks(currentDayTour.hint.searchKeyword)"
                  @click="trackDayTourClick"
                />
              </div>
            </template>
          </PlannerTimelineList>
        </template>
      </section>

      <!-- 右側：真實街道地圖與景點資料庫 -->
      <aside
        class="min-w-0 max-w-full lg:col-span-5 space-y-6 lg:sticky lg:top-24"
        :class="mobileStep3Tab !== 'timeline' ? 'block' : 'hidden lg:block'"
      >
        <!-- 真實街道地圖（可切換建議路線對比） -->
        <PlannerStep3Map
          :class="mobileStep3Tab === 'map' ? 'block' : 'hidden lg:block'"
          :day-number="currentDay?.dayNumber || 1"
          :places="currentDayPlaces"
          :delayed-stops="delayedStops"
          :show-optimized="previewOptimizedOnMap && routeSuggestion.hasImprovement && !routeSuggestionDismissed"
          :optimized-places="routeSuggestion.optimizedPlaces"
          :transport-mode="currentDay?.transportMode || state.transportMode"
          :unlocated-indices="unlocatedStopIndices"
          @select-place="handleSelectMapPlace"
        />

        <PlannerPlacePicker
          v-if="!isReadonly"
          v-model:active-place-category="activePlaceCategory"
          v-model:active-scene-tag="activeSceneTag"
          v-model:search-query="searchQuery"
          :class="mobileStep3Tab === 'places' ? 'block' : 'hidden lg:block'"
          :city-id="state.cityId"
          :city-label="currentCityLabel"
          :custom-destination="state.customDestination"
          :readonly="isReadonly"
          :places="availablePlaces"
          :ai-status="aiPlacesStatus"
          :anchor-place="sidebarAnchorPlace"
          :exclude-ids="state.days.flatMap(d => d.placeIds)"
          :existing-places="tripExistingPlaces"
          :scheduled-days="scheduledDaysByName"
          :geocode-feedback="geocodeFeedback"
          :geocoding-custom="geocodingCustom"
          :categories="cityPlaceCategories"
          :attraction-pass-filters="attractionPassFilters"
          @retry-ai="retryAiPlaces"
          @select-autocomplete="handleAutocompleteSelect"
          @import-ig="handleImportIgCandidates"
          @import-route-text="openRouteTextImport('guide')"
          @search-and-add="searchAndAddCustomPlace"
          @add-place="addPlaceToCurrentDay"
        />

        <!-- 本城市適用交通套票速查（自動隨切換城市更新） -->
        <PlannerCityPasses
          v-if="cityRecommendedPasses.length > 0"
          :rows="cityPassRows"
          :city-id="state.cityId"
          :city-label="currentCityLabel"
          :day-number="currentDay?.dayNumber || 1"
          :readonly="isReadonly"
          @toggle-owned="togglePassOwned"
          @toggle-on-day="togglePassOnCurrentDay"
          @update-link="updateOwnedPassLink"
        />
      </aside>
    </div>


    </div>

      <!-- 排順序：整天縮成一列一站，按完成才一次套用（內含 BottomSheet 自帶 Teleport 與 Transition） -->
      <PlannerReorderSheet
        :open="reorderSheetOpen"
        :stops="reorderStops"
        @close="reorderSheetOpen = false"
        @apply="applyReorder"
      />

      <!-- 編輯底部抽屜：點概覽站點／交通段開啟，風格同新增行程 sheet -->
      <Teleport to="body">
       <Transition name="sheet">
        <PlannerAdjustDaySheet
          :open="showAdjustDaySheet"
          :overfull="dayOverfull"
          :day-end-label="minutesToHhmm(dayEndMin)"
          :slim-candidates="slimCandidates.map((c) => ({ idx: c.idx, name: getStopDisplayName(c.place, c.idx), endAfterLabel: minutesToHhmm(c.endAfter) }))"
          :emptiest-other-day="emptiestOtherDay"
          :swap-batch-count="swapBatchCount"
          :rain-swap-count="rainSwapTargets.length"
          :has-route-improvement="routeSuggestion.hasImprovement"
          :unlocated-count="unlocatedStopIndices.length"
          :day-swap-targets="daySwapTargets"
          :can-regenerate="canRegenerate && !regenerating"
          @close="showAdjustDaySheet = false"
          @regenerate="showAdjustDaySheet = false; handleRegenerate()"
          @day-swap="applyDaySwap"
          @slim-move="applySlimMove"
          @slim-remove="applySlimRemove"
          @swap-batch="applySwapBatch"
          @rain-swap="applyRainSwap"
          @reorder="showAdjustDaySheet = false; requestReorderDay()"
        />
       </Transition>
       <Transition name="sheet">
        <BookingImportSheet
          :open="showBookingImport"
          :applying="applyingBookingImport"
          :start-date="state.startDate"
          :days-count="state.days.length"
          @close="showBookingImport = false"
          @apply="applyBookingImport"
        />
       </Transition>
       <Transition name="sheet">
        <PlannerPlaceholderHotelSheet
          :open="showPlaceholderHotelSheet"
          :city-id="state.cityId"
          :city-label="currentCityLabel"
          :custom-city="state.customDestination"
          :start-date="state.startDate"
          :days-count="state.days.length"
          v-model:apply-all-days="applyHotelAllDays"
          @close="showPlaceholderHotelSheet = false"
          @select-hotel="setTripHotel"
          @remove-placeholder="removePlaceholderFromCurrentDay"
        />
       </Transition>
       <Transition name="sheet">
        <BottomSheet :open="sheetStopIdx !== null || sheetSegmentIdx !== null" :label="sheetStopIdx !== null ? '編輯站點' : '編輯交通段'" panel-class="flex max-h-[92dvh] flex-col overflow-hidden sm:max-w-lg" @close="closeEditSheet">
            <div class="flex items-center gap-2 px-5 pt-4 pb-2">
              <h2 class="text-section font-editorial flex-1 min-w-0 break-words font-bold text-[#3D2C24]">
                <template v-if="sheetStopIdx !== null && currentDayPlaces[sheetStopIdx]">{{ getStopDisplayName(currentDayPlaces[sheetStopIdx], sheetStopIdx) }}</template>
                <template v-else-if="sheetSegmentIdx !== null">交通：{{ currentDayPlaces[sheetSegmentIdx] ? getStopDisplayName(currentDayPlaces[sheetSegmentIdx], sheetSegmentIdx) : '' }} → {{ currentDayPlaces[sheetSegmentIdx + 1] ? getStopDisplayName(currentDayPlaces[sheetSegmentIdx + 1], sheetSegmentIdx + 1) : '' }}</template>
              </h2>
              <button type="button" aria-label="關閉" class="btn-icon-md btn-close shrink-0" @click="closeEditSheet"><CloseIcon :size="18" /></button>
            </div>

            <div v-if="sheetStopIdx !== null && currentDayPlaces[sheetStopIdx]" data-scroll-lock-allow class="flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
              <PlannerStopEditPanel
                v-model:show-hours-correction="showHoursCorrection"
                v-model:hours-form="hoursForm"
                v-model:relocate-input-text="relocateInputText"
                v-model:relocate-address-input="relocateAddressInput"
                :place="currentDayPlaces[sheetStopIdx]"
                :display-name="getStopDisplayName(currentDayPlaces[sheetStopIdx], sheetStopIdx)"
                :readonly="isReadonly"
                :delayed-stop="delayedStops[sheetStopIdx]"
                :stay-label="getStopStayLabel(sheetStopIdx)"
                :stay-minutes="getStopStayMinutes(sheetStopIdx)"
                :start-override="currentDay?.stopStartOverrides?.[sheetStopIdx] || ''"
                :meal-override="getStopMealOverride(sheetStopIdx)"
                :name-override="currentDay?.stopNameOverrides?.[sheetStopIdx] ?? ''"
                :raw-note="currentDay?.stopNotes?.[sheetStopIdx] ?? ''"
                :private-note="state.privateNotes?.stopNotes?.[currentDayPlaces[sheetStopIdx].id] ?? ''"
                :note="getStopNote(sheetStopIdx)"
                :note-has-maps-link="!!extractGoogleMapsUrlFromText(getStopNote(sheetStopIdx))"
                :is-meal="isMealNode(currentDayPlaces[sheetStopIdx])"
                :unlocated="isStopUnlocated(sheetStopIdx)"
                :time-uncertain="timelineRows[sheetStopIdx]?.timeUncertain"
                :map-search-link="isStopUnlocated(sheetStopIdx) ? buildPlaceSearchLink(getStopDisplayName(currentDayPlaces[sheetStopIdx], sheetStopIdx), currentCityLabel, resolveDestinationCountry(state.cityId, state.customDestination)) : null"
                :open-hours-conflict="getOpenHoursConflict(currentDayPlaces[sheetStopIdx], sheetStopIdx)"
                :replace-alternatives="replaceAlternatives"
                :ticket="getStopTicket(sheetStopIdx)"
                :editing-ticket="editingTicketIdx === sheetStopIdx"
                :relocate-open="relocatePanelIdx === sheetStopIdx"
                :relocating="relocatingStopIdx === sheetStopIdx"
                :address-fallback="relocateAddressFallbackIdx === sheetStopIdx"
                :relocate-error-msg="relocateErrorMsg"
                :hours-correction-msg="hoursCorrectionMsg"
                @set-start-override="setStopStartOverride(sheetStopIdx!, $event)"
                @adjust-stay="adjustStopStay(sheetStopIdx!, $event)"
                @set-stay-exact="setStopStayExact(sheetStopIdx!, $event)"
                @set-meal="setStopMealOverride(sheetStopIdx!, $event)"
                @update-display-name="updateStopDisplayName(sheetStopIdx!, $event)"
                @commit-display-name="commitStopDisplayName()"
                @update-note="updateStopNote(sheetStopIdx!, $event)"
                @update-private-note="updateStopPrivateNote(sheetStopIdx!, $event)"
                @update-custom-name="updateCustomPlaceName"
                @relocate-from-note="relocateStopFromGoogleMaps(sheetStopIdx!, $event)"
                @open-hours-correction="openHoursCorrection"
                @submit-hours-correction="submitHoursCorrection"
                @copy-address="copyLocalAddress"
                @replace-with="replaceStopWith"
                @toggle-ticket-editor="toggleStopTicketEditor(sheetStopIdx!)"
                @clear-ticket="clearStopTicket(sheetStopIdx!)"
                @update-ticket="updateStopTicket(sheetStopIdx!, $event)"
                @toggle-relocate="openRelocatePanel(sheetStopIdx!)"
                @close-relocate="relocatePanelIdx = null"
                @relocate-query="(text, mode) => relocateStopFromQuery(sheetStopIdx!, text, mode)"
                @toggle-lock="toggleStopLock(sheetStopIdx!)"
                @remove="removeSheetStop"
              />
            </div>

            <div v-else-if="sheetSegmentIdx !== null" data-scroll-lock-allow class="flex-1 overflow-y-auto overscroll-contain px-5 pb-6">
              <PlannerSegmentEditPanel
                :segment="getSegmentBetween(sheetSegmentIdx)"
                :override="getSegmentOverride(sheetSegmentIdx)"
                :naver-url="getNaverSegmentUrl(sheetSegmentIdx)"
                :pass="getSegmentPass(sheetSegmentIdx)"
                :pass-url="getSegmentPass(sheetSegmentIdx) ? getPlannerPassUrl(getSegmentPass(sheetSegmentIdx)!) : null"
                :has-city-passes="cityRecommendedPasses.length > 0"
                :picker-open="openSegmentPickerIdx === sheetSegmentIdx"
                :eligible-passes="openSegmentPickerIdx === sheetSegmentIdx ? eligiblePassesForSegment(sheetSegmentIdx) : []"
                @set-mode="setSegmentMode(sheetSegmentIdx!, $event)"
                @update-override="updateSegmentOverride(sheetSegmentIdx!, $event)"
                @insert-after="insertAfterSheetSegment"
                @set-pass="setSegmentPass(sheetSegmentIdx!, $event)"
                @toggle-picker="openSegmentPickerIdx = openSegmentPickerIdx === sheetSegmentIdx ? null : sheetSegmentIdx"
                @relocate-next="relocateNextStopFromSegment"
              />
            </div>
        </BottomSheet>
       </Transition>
       <Transition name="sheet">
        <PlannerAddPlaceSheet
          :open="addSheetInsertIdx !== null"
          :insert-idx="addSheetInsertIdx ?? 0"
          :day-places-count="currentDayPlaces.length"
          v-model:kind="inlineInsertKind"
          :city-id="state.cityId"
          :city-label="currentCityLabel"
          :custom-city="state.customDestination"
          :near-place="currentDayPlaces[Math.max(0, Math.min(addSheetInsertIdx ?? 0, currentDayPlaces.length) - 1)]"
          :exclude-ids="state.days.flatMap(d => d.placeIds)"
          :extra-places="tripExistingPlaces"
          @close="closeAddSheet"
          @select="handleAddSheetSelect"
          @add-meal-placeholder="handleAddSheetMeal"
        />
             </Transition>
      </Teleport>

      <!-- 票券試算抽屜：Step 3 膠囊／站點票券標籤共用，先排再算 -->
      <Teleport to="body">
       <Transition name="sheet">
        <PlannerTicketSheet
          :open="showTicketSheet"
          :trial="ticketTrial"
          :focus-pass-id="ticketSheetFocusPassId"
          :expanded-pass-detail-ids="expandedPassDetailIds"
          :readonly="isReadonly"
          :pass-marked-day-numbers="passMarkedDayNumbers"
          :pass-range-button-label="passRangeButtonLabel"
          :is-pass-owned="isPassOwned"
          :get-owned-pass-source="getOwnedPassSource"
          :get-owned-pass-link="getOwnedPassLink"
          :ticket-compare-links="ticketCompareLinks"
          @close="showTicketSheet = false"
          @toggle-detail="togglePassDetail"
          @toggle-range="togglePassRange"
          @toggle-owned="togglePassOwned"
          @update-source="updateOwnedPassSource"
          @update-link="updateOwnedPassLink"
          @track-affiliate="(offerId, provider) => trackEvent('click_affiliate', { offer_id: offerId, provider, source_page: `planner_ticket_trial:${state.cityId}` })"
        />
       </Transition>
      </Teleport>

    <!-- ==================== STEP 4：傳給旅伴與行前準備（桌機雙欄：左行前分頁 × 右 sticky 傳給旅伴主角框） ==================== -->
    <section v-if="plannerStep === 4" class="space-y-5 pb-6">
      <!-- 1. 頂部精簡出發前狀態帶（不再佔一大張白卡） -->
      <div
        class="rounded-2xl border px-4 py-3.5 space-y-2.5"
        :class="
          totalStopsCount === 0 || readinessFixCount > 0
            ? 'border-[#F0D9B5] bg-[#FFF8EC]'
            : 'border-[#5E806C]/30 bg-[#DCEFE0]/50'
        "
      >
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div class="min-w-0 space-y-0.5">
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="rounded-full px-2.5 py-0.5 text-mini font-bold"
                :class="
                  totalStopsCount === 0 || readinessFixCount > 0
                    ? 'bg-[#F5E6C4] text-[#3D2C24]'
                    : 'bg-[#233034] text-[#FAF8F3]'
                "
              >
                {{ totalStopsCount === 0 ? "還沒排景點" : readinessFixCount > 0 ? `出發前 ${readinessFixCount} 件事待確認` : "行程準備完成" }}
              </span>
              <!-- 城市／天數／站數頁首已經寫了，這裡不再重複；缺什麼由下面的待確認清單說 -->
            </div>
            <p v-if="totalStopsCount === 0" class="text-desc text-[#736862]">
              這份行程目前 0 站，先回時間軸加入至少 1 個景點，才能公開分享。
              <button type="button" class="font-semibold text-[#4A6B5D] underline underline-offset-4" @click="goToPlannerStep(3)">去加景點 →</button>
            </p>
            <p v-else class="text-desc text-[#3D2C24]">{{ step4SummaryText }}</p>
          </div>
        </div>

        <ul v-if="totalStopsCount > 0 && readinessIssues.length" class="space-y-1.5" data-testid="readiness-issues">
          <li v-for="issue in readinessIssues" :key="issue.id">
            <button
              type="button"
              class="flex w-full items-start gap-2.5 rounded-xl border bg-white/85 px-3 py-2 text-left transition-colors hover:bg-white"
              :class="issue.level === 'fix' ? 'border-[#F0D9B5]' : 'border-[#EDE6DA]'"
              @click="goToReadinessIssue(issue)"
            >
              <!-- 小圓點分輕重（紅＝要處理、綠＝提醒），不用 emoji -->
              <span aria-hidden="true" class="mt-[7px] h-2 w-2 shrink-0 rounded-full" :class="issue.level === 'fix' ? 'bg-[#B84A27]' : 'bg-[#5E806C]'" />
              <span class="min-w-0 flex-1">
                <span class="text-desc block font-bold text-[#3D2C24]">{{ issue.title }}</span>
                <span class="text-desc block text-[#736862]">{{ issue.detail }}</span>
              </span>
              <span class="text-desc shrink-0 self-center font-semibold text-[#4A6B5D]">{{ issue.goTo.step === 2 ? '去填' : `看 D${issue.goTo.dayIndex + 1}` }} →</span>
            </button>
          </li>
        </ul>
      </div>

      <!-- 手機專用無框底線分頁：預設先露出「傳給旅伴」，不用往下滑 5 大塊才找得到分享鈕 -->
      <div class="flex lg:hidden items-center gap-6 overflow-x-auto border-b border-[#DDD3C4] no-scrollbar" role="tablist" aria-label="出發前準備與分享">
        <button
          type="button"
          role="tab"
          :aria-selected="step4MobileTab === 'share'"
          class="relative shrink-0 pb-2.5 pt-1 text-body transition-colors"
          :class="step4MobileTab === 'share' ? 'font-black text-[#3D2C24]' : 'font-medium text-[#736862]'"
          @click="step4MobileTab = 'share'"
        >
          傳給旅伴
          <span v-if="step4MobileTab === 'share'" class="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-[#3D2C24]" aria-hidden="true" />
        </button>
        <button
          v-if="totalStopsCount > 0"
          type="button"
          role="tab"
          :aria-selected="step4MobileTab === 'tickets'"
          class="relative inline-flex shrink-0 items-center gap-1.5 pb-2.5 pt-1 text-body transition-colors"
          :class="step4MobileTab === 'tickets' ? 'font-black text-[#3D2C24]' : 'font-medium text-[#736862]'"
          @click="step4MobileTab = 'tickets'; step4LeftTab = 'tickets'"
        >
          <span>票券與 eSIM</span>
          <span v-if="step4TicketBadgeCount > 0" class="font-mono-num rounded-full bg-[#F5E6C4] px-1.5 py-0.5 text-mini font-bold leading-none text-[#3D2C24]">{{ step4TicketBadgeCount }}</span>
          <span v-if="step4MobileTab === 'tickets'" class="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-[#3D2C24]" aria-hidden="true" />
        </button>
        <button
          v-if="!isReadonly"
          type="button"
          role="tab"
          :aria-selected="step4MobileTab === 'prep'"
          class="relative inline-flex shrink-0 items-center gap-1.5 pb-2.5 pt-1 text-body transition-colors"
          :class="step4MobileTab === 'prep' ? 'font-black text-[#3D2C24]' : 'font-medium text-[#736862]'"
          @click="step4MobileTab = 'prep'; step4LeftTab = 'prep'"
        >
          <span>代辦與備註</span>
          <span v-if="step4TodoBadge" class="font-mono-num rounded-full bg-[#F2EFE9] px-1.5 py-0.5 text-mini font-semibold leading-none text-[#736862]">{{ step4TodoBadge }}</span>
          <span v-if="step4MobileTab === 'prep'" class="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-[#3D2C24]" aria-hidden="true" />
        </button>
      </div>

      <!-- 2. 主工作區：桌機左 7 欄主角（傳給旅伴）× 右 5 欄（票券與 eSIM ／ 代辦與備註） -->
      <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
        <!-- 右欄 5（桌機 order-2）：票券與 eSIM ／ 代辦與備註 -->
        <div
          class="min-w-0 space-y-4 lg:order-2 lg:col-span-5"
          :class="step4MobileTab !== 'share' ? 'block' : 'hidden lg:block'"
        >
          <!-- 桌機左欄無框底線分頁 -->
          <div
            v-if="totalStopsCount > 0 && !isReadonly"
            class="hidden lg:flex items-center gap-6 border-b border-[#DDD3C4]"
            role="tablist"
            aria-label="行前準備項目"
          >
            <button
              type="button"
              role="tab"
              :aria-selected="step4LeftTab === 'tickets'"
              class="relative inline-flex shrink-0 items-center gap-1.5 pb-3 pt-1 text-body transition-colors"
              :class="step4LeftTab === 'tickets' ? 'font-black text-[#3D2C24]' : 'font-medium text-[#736862] hover:text-[#3D2C24]'"
              @click="step4LeftTab = 'tickets'"
            >
              <span>票券與 eSIM</span>
              <span v-if="step4TicketBadgeCount > 0" class="font-mono-num rounded-full bg-[#F5E6C4] px-1.5 py-0.5 text-mini font-bold leading-none text-[#3D2C24]">{{ step4TicketBadgeCount }}</span>
              <span v-if="step4LeftTab === 'tickets'" class="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-[#3D2C24]" aria-hidden="true" />
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="step4LeftTab === 'prep'"
              class="relative inline-flex shrink-0 items-center gap-1.5 pb-3 pt-1 text-body transition-colors"
              :class="step4LeftTab === 'prep' ? 'font-black text-[#3D2C24]' : 'font-medium text-[#736862] hover:text-[#3D2C24]'"
              @click="step4LeftTab = 'prep'"
            >
              <span>代辦與備註</span>
              <span v-if="step4TodoBadge" class="font-mono-num rounded-full bg-[#F2EFE9] px-1.5 py-0.5 text-mini font-semibold leading-none text-[#736862]">{{ step4TodoBadge }}</span>
              <span v-if="step4LeftTab === 'prep'" class="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-[#3D2C24]" aria-hidden="true" />
            </button>
          </div>

          <!-- 左分頁 1：票券區 -->
          <div v-if="totalStopsCount > 0" :class="step4LeftTab === 'tickets' ? 'space-y-4' : 'hidden'">
            <PlannerStep4Tickets
              v-model:show-alternative-passes="showAlternativePasses"
              v-model:show-not-worth-passes="showNotWorthPasses"
              :city-id="state.cityId"
              :readonly="isReadonly"
              :primary-rows="step4PrimaryRows"
              :alternative-rows="step4AlternativeRows"
              :supplement-rows="step4SupplementRows"
              :essential-rows="step4EssentialRows"
              :not-worth-rows="step4NotWorthRows"
              :single-tickets="ticketTrial.singleTickets"
              :esim-groups="plannerEsimGroups"
              :owned-pass-ids="state.ownedPassIds || []"
              :personal-tickets="personalTickets"
              :expanded-ids="expandedPassDetailIds"
              @toggle-owned="togglePassOwned"
              @update-source="updateOwnedPassSource"
              @update-link="updateOwnedPassLink"
              @toggle-detail="togglePassDetail"
            />
          </div>

          <!-- 左分頁 2：代辦與備註（僅擁有者與共編者可見） -->
          <div v-if="!isReadonly" :class="step4LeftTab === 'prep' || totalStopsCount === 0 ? 'space-y-4' : 'hidden'">
            <!-- 隱私說明只寫一次，兩張卡不再各寫一遍 -->
            <p class="px-1 text-desc text-[#736862]">這一頁只有你和共編旅伴看得到，公開頁、手冊連結和分享圖片都不會出現。</p>
            <PlannerTodoList :state="state" />
            <PlannerPrivateNote :state="state" />
          </div>
        </div>

        <!-- 左欄 7（桌機 order-1）：全頁主角框「傳給旅伴」（左選風格 × 右即時預覽） -->
        <aside
          class="min-w-0 space-y-2.5 lg:order-1 lg:col-span-7"
          :class="step4MobileTab === 'share' ? 'block' : 'hidden lg:block'"
        >
          <!-- 手機上面的分頁已經寫「傳給旅伴」，標題只在桌機（左欄沒有分頁）顯示 -->
          <h3 class="hidden px-1 text-section font-bold text-[#3D2C24] lg:block">傳給旅伴</h3>
          <TripExportModal
            inline
            hero-card
            :state="state"
            :city-label="currentCityLabel"
            :handbook-url="cloudTripId ? tripGuideShareUrl : ''"
            @update:theme="(t) => { if (!isReadonly) state.handbookTheme = t; }"
            @update:season-style="(s) => { if (!isReadonly) state.handbookSeasonStyle = s ?? 'off'; }"
          >
            <template #share-links>
              <div v-if="creatingCloudTrip" class="inline-flex h-11 items-center px-2">
                <LoadingSpinner size="sm" label="準備共編連結…" />
              </div>
              <button
                v-else-if="collabEditShareUrl"
                type="button"
                class="btn-line doodle-press btn-h-md flex-1 min-w-[140px] px-4 font-semibold"
                aria-label="複製能一起改的連結（共編）"
                @click="copyCloudLink('collab')"
              >
                {{ copiedLinkType === "collab" ? "✓ 已複製" : "複製・一起改" }}
              </button>
            </template>
            <template #publish>
              <PlannerShareCopyButton
                v-if="!isReadonly"
                :state="state"
                :disabled="totalStopsCount === 0"
              />
              <!-- 跟「送一份讓他自己改」同一種排法：手機說明在上、按鈕在下 -->
              <div v-if="!isReadonly" class="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <p class="text-card font-bold text-[#3D2C24]">公開到行程靈感</p>
                    <span
                      v-if="ownPublishedSlug"
                      class="rounded-full bg-[#DCEFE0] px-2 py-0.5 text-mini font-semibold text-[#4A6B5D]"
                    >
                      已公開
                    </span>
                  </div>
                  <p class="text-desc text-[#736862] mt-0.5">
                    <template v-if="ownPublishedSlug">
                      行程改過可以更新，不想公開了也能下架。
                    </template>
                    <template v-else-if="publishRealStopsCount < 3">
                      排滿 3 個景點或餐廳，就能公開給其他旅人參考。
                    </template>
                    <template v-else>
                      所有人都能看到、複製這條路線；私人備註和票券不會公開。
                    </template>
                  </p>
                </div>
                <div class="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    class="btn-subtle btn-h-sm"
                    :disabled="totalStopsCount === 0 && !ownPublishedSlug"
                    :aria-expanded="showPublishPanel"
                    @click="togglePublishPanel"
                  >
                    {{ ownPublishedSlug ? "更新／下架" : "公開" }}
                  </button>
                  <a
                    v-if="ownPublishedSlug"
                    :href="`/itinerary/${ownPublishedSlug}`"
                    target="_blank"
                    rel="noopener"
                    class="btn-h-sm px-2 font-semibold text-[#4A6B5D] underline-offset-2 hover:underline"
                  >
                    看公開頁 <ExternalIcon />
                  </a>
                </div>
              </div>
            </template>
          </TripExportModal>
        </aside>
      </div>
    </section>

      <!-- 四步共用底部固定列：下一步永遠在右下同位置同尺寸；左邊 STEP3 放天數切換、其他步放上一步 -->
      <div class="fixed inset-x-0 bottom-0 z-[45] border-t border-[#3D2C24]/20 bg-[#FAF8F3]/95 backdrop-blur shadow-[0_-4px_16px_rgba(61,44,36,0.06)] print:hidden">
        <div class="max-w-6xl mx-auto px-3 sm:px-8 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center gap-2.5">
          <button
            v-if="plannerStep > 1 && plannerStep !== 3"
            type="button"
            class="shrink-0 w-[104px] sm:w-[176px] rounded-full border border-[#3D2C24]/25 bg-white hover:border-[#3D2C24] text-[#3D2C24] hover:text-[#3D2C24] font-semibold transition-colors btn-h-md whitespace-nowrap"
            :title="plannerStep === 4 ? '上一步：時間軸' : '上一步：目的地與日期'"
            @click="goToPlannerStep((plannerStep - 1) as PlannerStep)"
          >
            ← 上一步
          </button>
          <div v-if="plannerStep !== 3" class="flex-1 min-w-0"></div>
          <div v-if="plannerStep === 3" class="relative flex-1 min-w-0">
          <nav
            ref="bottomDayTabsRef"
            aria-label="切換天數"
            class="flex w-full min-w-0 touch-pan-x items-center gap-1.5 overflow-x-auto overscroll-x-contain no-scrollbar pl-1 pr-10 scroll-pl-1 [-webkit-overflow-scrolling:touch]"
          >
            <button
              v-for="(day, idx) in state.days"
              :key="`bottom-day-tab-${day.dayNumber}`"
              :data-day-tab-idx="idx"
              type="button"
              class="h-[36px] min-w-[40px] shrink-0 whitespace-nowrap rounded-full font-mono-num px-3 border text-label font-bold transition-colors"
              :class="
                activeDayIndex === idx
                  ? 'bg-[#233034] text-[#FAF8F3] border-[#233034]'
                  : 'bg-white text-[#3D2C24] border-[#3D2C24]/20 hover:border-[#3D2C24] hover:bg-[#F2EFE9]'
              "
              :aria-current="activeDayIndex === idx ? 'true' : undefined"
              :aria-label="formatTripDayDate(state.startDate, day.dayNumber) ? `D${day.dayNumber} ${formatTripDayDate(state.startDate, day.dayNumber)?.shortLabel}` : `D${day.dayNumber}`"
              :title="formatTripDayDate(state.startDate, day.dayNumber)?.shortLabel"
              @click="switchDay(idx)"
            >
              D{{ day.dayNumber }}
            </button>
            <button
              v-if="!isReadonly"
              type="button"
              class="text-label h-[36px] shrink-0 whitespace-nowrap rounded-full px-3 border border-dashed border-[#3D2C24]/30 text-[#736862] hover:border-[#3D2C24] hover:bg-[#F2EFE9] hover:text-[#3D2C24] transition-colors"
              @click="addDay"
            >
              ＋ 一天
            </button>
            <!-- 整趟重排會換掉每一天：放在天數列（整趟的地方），不放在單日標題下，免得看起來只改今天。
                 手機天數列要滑才看得到，改放在「調整今日」選單最下面（隔線分開） -->
            <button
              v-if="canRegenerate && !isReadonly"
              type="button"
              class="hidden sm:inline-block text-label h-[36px] shrink-0 whitespace-nowrap rounded-full px-3 border border-[#3D2C24]/20 bg-white text-[#3D2C24] hover:border-[#3D2C24] hover:bg-[#F2EFE9] transition-colors disabled:opacity-60"
              :disabled="regenerating"
              :aria-busy="regenerating"
              title="D1 到最後一天全部換一組新的排法"
              data-testid="regenerate-trip"
              @click="handleRegenerate"
            >
              {{ regenerating ? "排行程中…" : "↻ 整趟重排" }}
            </button>
          </nav>
          <div aria-hidden="true" class="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#FAF8F3] to-transparent"></div>
          </div>
          <button
            v-if="plannerStep < 4"
            type="button"
            class="h-[42px] shrink-0 w-[104px] sm:w-[176px] rounded-full bg-[#233034] hover:bg-[#192428] text-[#FAF8F3] font-bold transition-colors whitespace-nowrap"
            :title="isEditingExistingTrip ? '回時間軸看改動結果' : plannerStep === 1 ? `下一步：${PLANNER_STEPS[1].title}` : plannerStep === 2 ? '下一步：時間軸' : '下一步：傳給旅伴'"
            @click="goToPlannerStep(isEditingExistingTrip ? 3 : ((plannerStep + 1) as PlannerStep))"
          >
            {{ isEditingExistingTrip ? '回時間軸 →' : '下一步 →' }}
          </button>
          <!-- 第 4 步排完了，右下「下一步」的位置接著出門手冊（跟頂部按鈕同一個動作） -->
          <button
            v-else-if="totalStopsCount > 0"
            type="button"
            class="h-[42px] shrink-0 w-[104px] sm:w-[176px] rounded-full bg-[#233034] hover:bg-[#192428] disabled:opacity-60 text-[#FAF8F3] font-bold transition-colors whitespace-nowrap"
            :disabled="creatingCloudTrip"
            :aria-busy="creatingCloudTrip"
            @click="handleOpenTripGuide"
          >
            {{ creatingCloudTrip ? "準備中…" : "出門手冊 →" }}
          </button>
          <div v-else class="shrink-0 w-[104px] sm:w-[176px]"></div>
        </div>
      </div>

    <!-- 操作完成即時回饋 Toast（含一鍵復原） -->
    <Teleport to="body">
      <div
        v-if="actionToast"
        class="text-desc fixed bottom-[calc(1.5rem+var(--planner-bottom-bar-h,0px))] inset-x-4 mx-auto w-fit z-50 rounded-full bg-[#233034] text-white pl-5 pr-2 py-2 shadow-lg flex items-center gap-3"
      >
        <!-- 以前用 left-1/2＋位移置中，瀏覽器只給半個螢幕寬，訊息會擠成三行；改成左右留 1rem、w-fit 置中 -->
        <span class="min-w-0">{{ actionToast.message }}</span>
        <button
          v-if="actionToast.canUndo"
          type="button"
          class="shrink-0 whitespace-nowrap rounded-full bg-white/15 hover:bg-white/25 px-3 font-medium btn-h-sm"
          @click="handleUndo"
        >
          復原
        </button>
      </div>
    </Teleport>

      <!-- 作者自願公開分享表單 -->
      <Teleport to="body">
       <Transition name="sheet">
        <BottomSheet :open="showPublishPanel && !isReadonly" label="公開到行程靈感" panel-id="publish-panel" panel-class="flex max-h-[88dvh] flex-col overflow-hidden sm:max-w-lg" @close="showPublishPanel = false">
            <div class="flex shrink-0 items-start justify-between gap-3 px-5 pt-4 pb-1">
              <div class="min-w-0">
                <h2 class="text-card font-bold text-[#3D2C24]">公開到行程靈感</h2>
                <p class="text-mini mt-0.5 text-[#736862]">只公開路線與署名，私人備註、訂房與票券絕不外露</p>
              </div>
              <button type="button" aria-label="關閉" class="btn-icon-md btn-close shrink-0" @click="showPublishPanel = false"><CloseIcon :size="18" /></button>
            </div>
            <div data-scroll-lock-allow class="flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-5 pt-2.5 pb-6">

        <!-- 只在未達公開門檻時顯示精簡提醒，達標不佔空間 -->
        <p
          v-if="!publishMeetsMinimum"
          class="rounded-xl bg-[#FFF6DF] px-3 py-2 text-mini font-medium text-[#8A5A00]"
        >
          公開至少需要 3 個景點或餐廳（目前 {{ publishRealStopsCount }} 個）
        </p>

        <!-- 未登入軟提示 -->
        <div
          v-if="authLoaded && !authUser"
          class="flex items-center justify-between gap-2 rounded-xl bg-[#FAF8F3] border border-[#DDD3C4] px-3 py-2 text-mini text-[#54473F]"
        >
          <span>免登入即可分享；登入可保留更新與下架權限</span>
          <button
            type="button"
            class="shrink-0 rounded-full border border-[#DDD3C4] bg-white px-3 py-1 text-mini font-medium text-[#3D2C24] hover:border-[#3D2C24]"
            @click="loginForPublish"
          >
            Google 登入
          </button>
        </div>

        <div class="text-desc grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="text-mini block font-medium text-[#736862] mb-1">
              署名 / @Threads <span class="text-[#B84A27]">＊</span>
            </label>
            <input
              aria-label="作者署名（暱稱或 Threads 帳號）"
              v-model="publishAuthor"
              type="text"
              required
              placeholder="暱稱或 @帳號"
              class="text-body input input-sm w-full"
            />
          </div>
          <div>
            <label class="text-mini block font-medium text-[#736862] mb-1">
              風格標籤
            </label>
            <input
              aria-label="旅遊風格標籤"
              v-model="publishStyle"
              type="text"
              placeholder="例如：一日快閃、美食"
              class="text-body input input-sm w-full"
            />
          </div>
        </div>

        <div class="text-desc">
          <label class="text-mini block font-medium text-[#736862] mb-1">
            一句話心得（選填）
          </label>
          <input
            aria-label="一句話心得或這趟適合誰（選填）"
            v-model="publishSummary"
            type="text"
            placeholder="例如：帶爸媽走完全不趕路，下午剛好銜接海景夕陽！"
            class="text-body input input-sm w-full"
          />
        </div>

        <PublishCoverPicker
          v-model="publishCoverUrl"
          :trip-preview="publishCoverTripPreview"
        />

        <div v-if="publishCheckIssues.length" class="rounded-xl border border-[#E8D9B8] bg-[#FFF8E8] px-3.5 py-3">
          <p class="text-desc font-medium text-[#8A5A00]">發布前檢查</p>
          <ul class="mt-1.5 space-y-1">
            <li v-for="(issue, i) in publishChecksExpanded ? publishCheckIssues : publishCheckIssues.slice(0, 12)" :key="i" class="text-desc break-words" :class="issue.level === 'error' ? 'text-[#B84A27]' : 'text-[#8A5A00]'">
              <AppIcon :name="issue.level === 'error' ? 'ban' : 'warning'" :size="14" /> {{ issue.message }}
            </li>
            <li v-if="publishCheckIssues.length > 12">
              <button type="button" class="text-desc font-medium text-[#8A5A00] underline underline-offset-2" @click="publishChecksExpanded = !publishChecksExpanded">
                {{ publishChecksExpanded ? '收起' : `…另外還有 ${publishCheckIssues.length - 12} 項，展開全部` }}
              </button>
            </li>
          </ul>
          <label v-if="publishCheckErrors.length" class="text-desc mt-2 flex cursor-pointer items-start gap-2.5 text-[#54473F]">
            <input v-model="publishChecksConfirmed" type="checkbox" class="mt-0.5 h-4 w-4 shrink-0 accent-[#4A6B5D]" />
            <span>我知道上面有問題，還是要公開</span>
          </label>
        </div>

        <label class="text-mini flex items-center gap-2 cursor-pointer text-[#54473F]">
          <input
            v-model="publishConsent"
            type="checkbox"
            class="accent-[#4A6B5D] h-4 w-4 shrink-0"
          />
          <span>同意公開於「行程靈感」供其他旅人複製參考</span>
        </label>

        <p v-if="publishError" class="text-desc text-[#B84A27] font-medium">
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
            class="rounded-full border border-[#CFC3B1] bg-white px-4 text-[#736862] hover:border-[#3D2C24] btn-h-sm"
            @click="showPublishPanel = false"
          >
            取消
          </button>
          <button
            type="button"
            :disabled="!publishMeetsMinimum || !publishConsent || !publishAuthor.trim() || publishing || (publishCheckErrors.length > 0 && !publishChecksConfirmed)"
            class="btn-ink doodle-press inline-flex items-center gap-1.5 px-5 text-label disabled:opacity-50 btn-h-sm"
            :aria-busy="publishing"
            @click="handlePublishPublic"
          >
            <LoadingSpinner v-if="publishing" size="sm" label="" />
            {{ publishing ? "刊登中…" : ownPublishedSlug ? "更新公開內容" : "公開到行程靈感" }}
          </button>
        </div>
            </div>
        </BottomSheet>
       </Transition>
      </Teleport>

    <!-- 刪除／下架等破壞性操作確認 -->
    <PlannerRouteTextImportSheet
      :open="showRouteTextImport && !isReadonly"
      :city-id="state.cityId"
      :custom-destination="state.customDestination"
      :day-labels="addRouteDayLabels"
      :day-stop-counts="addRouteStopCounts"
      :default-targets="(n: number) => defaultRouteTextTargets(state, n)"
      :existing-points="routeTextExistingPoints"
      :mode="routeTextMode"
      :own-geo-context="ownGeoContext"
      :current-trip-id="plannerId"
      :current-start-date="state.startDate"
      @close="closeRouteTextImport"
      @apply="applyRouteTextImport"
      @apply-own="applyOwnTripImport"
    />
    <PlannerAddRouteSheet
      :open="!!addRouteDay"
      :route="addRouteDay"
      :day-stop-counts="addRouteStopCounts"
      :day-labels="addRouteDayLabels"
      :default-target="addRouteTarget"
      :destination-mismatch="addRouteMismatch"
      @close="closeAddRoute"
      @confirm="confirmAddRoute"
    />
    <ConfirmDialog
      :open="pendingConfirm !== null"
      :title="pendingConfirm?.title || ''"
      :message="pendingConfirm?.message || ''"
      :confirm-label="pendingConfirm?.confirmLabel || '刪除'"
      :cancel-label="pendingConfirm?.cancelLabel || '取消'"
      :tone="pendingConfirm?.tone || 'danger'"
      :secondary-label="pendingConfirm?.secondaryLabel"
      @confirm="handlePendingConfirm"
      @secondary="handlePendingSecondary"
      @cancel="pendingConfirm = null"
    />

    <ManualCopySheet
      :text="manualCopy?.text || ''"
      :title="manualCopy?.title"
      @close="manualCopy = null"
    />

    <PlannerSplitSheet
      v-if="!isReadonly"
      :open="showSplitSheet"
      :trip-id="cloudTripId"
      :trip-edit-key="cloudEditKey"
      :ensure-cloud="ensureCloudTrip"
      :defaults="splitDefaults"
      @close="showSplitSheet = false"
    />
    <PlannerWishPoolSheet
      v-model:nickname="wishNickname"
      :open="showWishPool"
      :available="tripWishes.available.value"
      :creating-cloud="creatingCloudTrip"
      :wishes="tripWishes.sorted.value"
      :loading="tripWishes.loading.value"
      :busy="tripWishes.busy.value"
      :error="tripWishes.error.value"
      :notice="wishNotice"
      :has-voted="tripWishes.hasVoted"
      :scheduled-days="wishScheduledDays"
      :suggestions="wishSuggestions"
      :day-count="state.days.length"
      :current-day-index="activeDayIndex"
      :city-id="state.cityId"
      :city-label="currentCityLabel"
      :custom-city="state.customDestination"
      @close="showWishPool = false"
      @create-cloud="createWishCloud"
      @copy-link="copyCloudLink('collab')"
      @add="handleWishAdd"
      @vote="(w) => tripWishes.toggleVote(w)"
      @remove="handleWishRemove"
      @schedule="handleWishSchedule"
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
      @open-wish-pool="showShareCollabModal = false; openWishPool()"
    />
  </div>
</template>
