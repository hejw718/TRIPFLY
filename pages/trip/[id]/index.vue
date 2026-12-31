<script setup lang="ts">
import PencilIcon from "~/components/ui/PencilIcon.vue";
import CloseIcon from "~/components/ui/CloseIcon.vue";
import { useDayWeather } from "~/composables/useDayWeather";
import { noteLines } from "~/utils/tipLines";
import { WEATHER_SOURCE, isRainyDay, rainAmountText } from "~/utils/dayWeather";
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import { useTripPwaManifest } from "~/composables/usePwaManifest";
import { normalizeTicketUrl } from '~/utils/sharedLinks'
import BoardingPassCards from "~/components/planner/BoardingPassCards.vue";
import HandDrawnJourneyMap from "~/components/map/HandDrawnJourneyMap.vue";
import TripProgressCard from "~/components/planner/TripProgressCard.vue";
import TripPreDepartureCard, { type PreDepartureItem } from "~/components/trip/TripPreDepartureCard.vue";
import { buildEsimOfferGroups } from "~/utils/esimOffers";
import { directTicketLinksFor } from "~/config/affiliates";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import HandbookStyleSheet from "~/components/planner/HandbookStyleSheet.vue";
import LoadingSpinner from "~/components/ui/LoadingSpinner.vue";
import ShoppingCouponHint from "~/components/ui/ShoppingCouponHint.vue";
import SegmentModeIcon from "~/components/planner/SegmentModeIcon.vue";
import { firstUnlocatedStopIndex } from "~/utils/unlocatedStop";
import { UNLOCATED_SEGMENT_LABEL } from "~/utils/segmentDisplay";
import TimelineConnector from "~/components/planner/TimelineConnector.vue";
import FlightTimelineEvent from "~/components/planner/FlightTimelineEvent.vue";
import TripExportModal from "~/components/planner/TripExportModal.vue";
import PictureBookSheet from "~/components/planner/PictureBookSheet.vue";
import SeasonDecor from "~/components/planner/SeasonDecor.vue";
import ThemeBand from "~/components/planner/ThemeBand.vue";
import { SEASON_LABEL, decorSeasonFor } from "~/utils/bookSeason";
import { readSeasonStyleLocal, resolveSeasonStyle, saveSeasonStyle, seasonStyleToValue, type SeasonCard, type SeasonCardStyle } from "~/utils/seasonStyle";
import { loadHuninnFont } from "~/utils/loadHuninnFont";
import { DEFAULT_TRIP_THEME, HANDBOOK_THEME_TOKENS, parseTripTheme, resolveHandbookTheme, tripThemeLabel, type TripThemeId } from "~/utils/tripTheme";
import { pickTripTrinkets } from "~/utils/tripTrinkets";
import { stopStickerUrl } from "~/utils/stopSticker";
import { seasonCssVars } from "~/utils/seasonPalette";
import { flightEventsForDay } from "~/utils/flightTimeline";
import { loadPersonalTickets, savePersonalTickets, fetchAccountTickets, pushAccountTickets, mergePersonalTickets } from "~/utils/personalTickets";
import { getRecommendedPassesFor, inferDestinationText, registerDestinationLookup, resolveDestinationCountry } from "~/utils/destination";
import { buildPlaceMapLink, openPlaceMapLink } from "~/utils/placeMapLink";
import { isPlaceholderHotelId, isPlaceholderHotelPlace } from "~/data/sampleHotels";
import { segmentTicketLabel } from "~/utils/segmentPassLabel";
import {
  classifyPass,
  passCoverageNote,
  passCoversStop,
  getStopTicketStatus,
} from "~/utils/ticketBinding";
import { formatOpenHoursLabel } from "~/utils/openHours";
import { splitStopNote, stopCategoryIcon, stopCategoryLabel } from "~/utils/stopNoteSections";
import AppIcon from "~/components/ui/AppIcon.vue";
import type { AppIconName } from "~/utils/appIcons";
import {
  buildBaseStopsFromTimeline,
  computeDelayedSchedule,
  evaluateJourneyProgressForDate,
  getDestinationNow,
  loadDelayStateFromStorage,
  minutesToHhmm,
  resolveJourneyDateContext,
  saveDelayStateToStorage,
  stopStayLabel,
} from "~/utils/scheduleDelay";
import { buildTripExportModel } from "~/utils/tripExportModel";
import { parseDayQuery, withDayQuery } from "~/utils/deepLinkDay";
import { sanitizeMeetup } from "~/utils/dayMeetup";
import { cancelDeadlineStatus, hotelBookingSummary, sanitizeHotelBookings, telHref } from "~/utils/hotelBooking";
import { tripReadHeaders } from "~/utils/privateNotes";
import {
  airportWaitSummary,
  decodePlannerSharePayload,
  describeSegmentShort,
  segmentDistanceSuffix,
  encodePlannerSharePayload,
  formatDurationZh,
  formatTripDayDate,
  inferStopMealLabel,
  isAirportPlace,
  isHotelPlace,
  segmentTimeAccounting,
} from "~/utils/routeMath";
import type { HotelBookingPrivate, HotelStayItem, ItineraryPassItem, Place, PlaceTicketInfo, PlannerState, SegmentOverride } from "~/types/travel";

definePageMeta({
  layout: "app",
});

const route = useRoute();
const router = useRouter();

const tripId = computed(() => String(route.params.id || "new"));

const state = ref<PlannerState | null>(null);

// 手冊風格：網址 ?theme= ＞ 這台裝置選過的 ＞ 行程存的（作者選的，旅伴打開也一樣）；
// 任何風格都是同一個手冊，倒數、延誤、票券都在，只換外觀（蠟筆手帳多一個「繪本」分頁看全程）；沒選過＝小物標本
const localTheme = ref("");
const handbookTheme = computed<TripThemeId>(
  () => resolveHandbookTheme({ query: route.query.theme, local: localTheme.value, saved: state.value?.handbookTheme }) || DEFAULT_TRIP_THEME,
);
const isPicturebookTheme = computed(() => false);
// 季節裝飾看出發日月份（冬天整季都是聖誕老公公那套），每種風格都套；
// 款式跟風格同三層來源：網址 ?season= ＞ 這台裝置 ＞ 行程存的，沒選過預設繪本風
const handbookSeason = computed(() => (state.value ? decorSeasonFor(state.value.startDate) : null));
const localSeasonStyle = ref<string | null>(null);
const seasonStyle = computed<SeasonCardStyle | null>(() =>
  resolveSeasonStyle({ query: route.query.season, local: localSeasonStyle.value, saved: state.value?.handbookSeasonStyle }),
);
const handbookSeasonCard = computed<SeasonCard | null>(() =>
  handbookSeason.value && seasonStyle.value ? { season: handbookSeason.value, style: seasonStyle.value } : null,
);
const showStyleSheet = ref(false);
const savingTheme = ref(false);
// 名單查不到、由規劃器 AI 查得的目的地資料（時區／機場／幣別）存在行程裡，旅伴打開時登記起來
watch(
  () => [state.value?.customDestination, state.value?.customDestinationLookup] as const,
  ([raw, lookup]) => {
    registerDestinationLookup(lookup, raw?.trim() || "");
  },
  { immediate: true },
);
const loading = ref(true);
const loadError = ref("");
const activeDayIndex = ref(0);
const showExportModal = ref(false);
const cloudVersion = ref<number | null>(null);
// 雲端有這份行程時，分享的手冊連結用乾淨網址（旅伴看到的跟著編輯更新）
const cloudHandbookUrl = computed(() =>
  import.meta.client && cloudVersion.value !== null
    ? `${window.location.origin}/trip/${encodeURIComponent(tripId.value)}`
    : "",
);
const syncToast = ref("");
const localEditKey = ref("");
// 訂房私人資料：只有這台裝置有共編金鑰時才另外用金鑰讀一次；只放記憶體，
// 不進 state（手冊存風格時才不會把舊資料送回雲端）、不寫 localStorage、不進離線快取
const privateBookings = ref<Record<string, HotelBookingPrivate>>({});
async function loadPrivateBookings() {
  const key = localEditKey.value;
  if (!key || !tripId.value || tripId.value === "new") return;
  try {
    const res = await $fetch<{ plan?: PlannerState }>(`/api/trips/${encodeURIComponent(tripId.value)}`, {
      headers: tripReadHeaders(key),
    });
    if (localEditKey.value !== key) return;
    privateBookings.value = sanitizeHotelBookings(res?.plan?.privateNotes?.hotelBookings);
  } catch {
    // 離線或金鑰失效：就是不顯示
  }
}
const canReturnToEdit = ref(false);
const showLogisticsSheet = ref(false);
const activeTab = ref<"timeline" | "map" | "book">("timeline");
watch(isPicturebookTheme, (on) => {
  if (!on && activeTab.value === "book") activeTab.value = "timeline";
});
const stopSheetIdx = ref<number | null>(null);
const showInstallGuide = ref(false);
const isStandalonePwa = ref(false);
const installDismissed = ref(false);
const isIosDevice = ref(false);
const deferredPrompt = ref<{ prompt: () => Promise<void> } | null>(null);

// 從手冊頁加入主畫面時開啟這份手冊（專屬 manifest，見 composables/usePwaManifest.ts），不是首頁
useTripPwaManifest(() => tripId.value);

useSeoMeta({
  title: () => (state.value?.title ? `${state.value.title}｜出門手冊` : "出門手冊"),
  robots: "noindex, nofollow",
  description: "免登入離線隨身旅遊手冊：即時出發倒數、手繪地圖、延誤時自動往後排與隨身票券。",
});

const CITY_LABELS: Record<string, string> = {
  busan: "釜山",
  seoul: "首爾",
  kansai: "京阪神",
  tokyo: "東京",
  okinawa: "沖繩",
  shikoku: "四國",
};

// 與 PNG / Excel / LINE / A4 列印共用同一份靜態基準 Model（再於手冊層疊加現場延誤與個人票券）
// 01 小物標本的四格小物：從整趟站點挑
const handbookTrinkets = computed(() =>
  exportModel.value ? pickTripTrinkets(exportModel.value.days, exportModel.value.transportModeLabel) : [],
);
const exportModel = computed(() =>
  state.value ? buildTripExportModel(state.value) : null,
);

const activeExportDay = computed(
  () => exportModel.value?.days[activeDayIndex.value] || exportModel.value?.days[0],
);

const cityLabel = computed(() => exportModel.value?.cityLabel || "自由行");

const currentDay = computed(
  () => state.value?.days[activeDayIndex.value] || state.value?.days[0],
);

// 當天集合時間＋地點（規劃器設定，手冊最上面給旅伴看）
const currentMeetup = computed(() => sanitizeMeetup(currentDay.value?.meetup));

const currentDayPlaces = computed<Place[]>(
  () => activeExportDay.value?.rawPlaces || [],
);

// 當天白天預報會下雨就在手冊最上面提醒帶傘（跟規劃器同一套，utils/dayWeather.ts）
const { summary: currentDayWeather } = useDayWeather({
  startDate: computed(() => state.value?.startDate),
  dayNumber: computed(() => currentDay.value?.dayNumber || activeDayIndex.value + 1),
  cityId: computed(() => state.value?.cityId),
  customDestination: computed(() => state.value?.customDestination),
  places: currentDayPlaces,
});
const rainyToday = computed(() => (isRainyDay(currentDayWeather.value) ? currentDayWeather.value : null));

const allHotels = computed<HotelStayItem[]>(
  () => exportModel.value?.hotels || [],
);

// 繪本手冊吃同一份共用 Model；個人票券憑證連結不進分享手冊，只留已購票狀態
const picturebookDays = computed(() =>
  (exportModel.value?.days || []).map((day) => ({
    dayNumber: day.dayNumber,
    title: day.title,
    dateLabel: day.dateLabel,
    items: day.exportStops.map((stop) => ({
      place: {
        ...stop.place,
        name: stop.displayName,
        summary: noteLines(stop.note).join("\n") || stop.place.summary || "",
      },
      time: {
        arrivalTime: stop.time.arrivalTime,
        departTime: stop.time.departTime,
        stayMinutes: stop.stayMinutes,
      },
      badge: stop.badge,
      seg: stop.segmentToNext
        ? {
            distanceKm: stop.segmentToNext.distanceKm || 0,
            minutes: stop.segmentToNext.minutes,
            modeLabel: stop.segmentToNext.modeShort,
          }
        : null,
      segPass: stop.segmentPass,
      ticket: stop.ticket
        ? { purchased: stop.ticket.purchased, entryTime: stop.ticket.entryTime }
        : undefined,
    })),
  })),
);

// 計算當日原始時間軸（直接吃共用 Model）與延誤順延狀態
const dayTimeline = computed(() => activeExportDay.value?.rawTimeline || []);

const lockedIndices = ref<number[]>([]);
const manualDelays = ref<Record<number, number>>({});
const highlightedStopIndex = ref<number | null>(null);

const baseStops = computed(() =>
  buildBaseStopsFromTimeline(
    currentDayPlaces.value,
    dayTimeline.value,
    currentDay.value?.transportMode || state.value?.transportMode || "transit",
    currentDay.value?.segmentOverrides,
  ),
);

const delayedStops = computed(() =>
  computeDelayedSchedule(
    baseStops.value,
    new Set(lockedIndices.value),
    manualDelays.value,
  ),
);

const hasAnyDelay = computed(() =>
  Object.values(manualDelays.value).some((m) => m > 0),
);

// 航班併入當日時間序（與編輯頁／公開頁同一寫法，不算站數）
const currentFlightEvents = computed(() =>
  state.value
    ? flightEventsForDay(
        state.value.flight,
        currentDay.value?.dayNumber || 1,
        state.value.days.length,
        cityLabel.value,
        currentDay.value?.startTime ? undefined : currentDayPlaces.value[0],
      )
    : [],
);
const airportNameOf = (place?: Place) =>
  place && isAirportPlace(place) ? place.name.replace(/（.*?）/g, "").trim() : undefined;
// 站點取自共用 Model 已解析好的 rawPlaces（含自訂站），與時間軸同一來源
const outboundAirportName = computed(() => {
  const places = exportModel.value?.days[0]?.rawPlaces || [];
  return airportNameOf(places.find((pl) => isAirportPlace(pl)));
});
const returnAirportName = computed(() => {
  const days = exportModel.value?.days || [];
  const places = days[days.length - 1]?.rawPlaces || [];
  return airportNameOf([...places].reverse().find((pl) => isAirportPlace(pl)));
});
const outboundFlightEvent = computed(() =>
  currentFlightEvents.value.find((e) => e.kind === "outbound"),
);
const returnFlightEvent = computed(() =>
  currentFlightEvents.value.find((e) => e.kind === "return"),
);

// 站點停留標籤：首站機場是入境、末站機場是在機場等飛機（與編輯頁同一寫法）
// 分鐘數以時間軸（delayedStops）為準，與上方區間同一來源
function getStopStayLabel(idx: number): string {
  const place = currentDayPlaces.value[idx];
  if (!place) return "";
  const mins =
    delayedStops.value[idx]?.stayMinutes || place.stayMinutes;
  return stopStayLabel(
    place,
    idx,
    mins,
    currentDayPlaces.value.length,
    Boolean(lastAirportWait.value),
    currentDay.value?.dayNumber || 1,
  );
}

// 站間移動（直接吃共用 buildTripExportModel 的 segmentToNext，與匯出版本完全一致）
function getSegmentBetween(idx: number) {
  return activeExportDay.value?.stops[idx]?.segmentToNext || null;
}

function getSegmentPass(idx: number): ItineraryPassItem | undefined {
  return activeExportDay.value?.stops[idx]?.segmentPass;
}

// 交通段票券膠囊（不用 emoji）：適用：X／自駕／單程票，點按開底部抽屜看狀態。
function getSegmentTicketLabel(idx: number): string | null {
  const seg = getSegmentBetween(idx);
  if (!seg || !state.value) return null;
  const pass = getSegmentPass(idx);
  const modeLabel =
    pass && classifyPass(pass) === "rental-car" && seg.displayMode === "car"
      ? "自駕"
      : seg.modeLabel;
  return segmentTicketLabel(seg.displayMode, pass, modeLabel);
}

const ticketSheet = ref<{
  title: string;
  label: string;
  status: string;
  note?: string;
  url?: string;
  passId?: string;
} | null>(null);
watch([ticketSheet, showLogisticsSheet, stopSheetIdx], ([ticket, logistics, stopIdx], [prevTicket, prevLogistics, prevStopIdx]) => {
  const open = Boolean(ticket || logistics || stopIdx !== null);
  const wasOpen = Boolean(prevTicket || prevLogistics || prevStopIdx !== null);
  if (open && !wasOpen) lockBodyScroll();
  if (!open && wasOpen) unlockBodyScroll();
});
onBeforeUnmount(() => {
  if (ticketSheet.value || showLogisticsSheet.value || stopSheetIdx.value !== null) unlockBodyScroll();
});

function getStopTicketTag(place: Place, idx: number): string | null {
  if (!state.value || getStopTicket(idx)?.purchased) return null;
  const stopInfo = {
    placeId: place.id,
    name: getStopDisplayName(place, idx),
    category: place.category,
    tags: place.tags,
    estimatedCostTwd: place.estimatedCostTwd,
    note: getStopNote(idx),
  };
  // 跟規劃器共用同一支，不然兩個畫面會對同一站說相反的話
  const status = getStopTicketStatus(
    stopInfo,
    getRecommendedPassesFor(state.value.cityId, state.value.customDestination),
    [...(state.value.ownedPassIds || []), ...(currentDay.value?.passIds || [])],
  );
  return status.label ? [status.label, status.hint].filter(Boolean).join("・") : null;
}

function openStopTicketSheet(place: Place, idx: number) {
  if (!state.value) return;
  const ticket = getStopTicket(idx);
  const stopInfo = {
    placeId: place.id,
    name: getStopDisplayName(place, idx),
    category: place.category,
    tags: place.tags,
    estimatedCostTwd: place.estimatedCostTwd,
    note: getStopNote(idx),
  };
  const pass = getRecommendedPassesFor(state.value.cityId, state.value.customDestination).find(
    (candidate) => passCoversStop(candidate, stopInfo),
  );
  ticketSheet.value = {
    title: getStopDisplayName(place, idx),
    label: ticket?.purchased
      ? ticket.entryTime
        ? `已預約 ${ticket.entryTime}`
        : "已購票"
      : getStopTicketTag(place, idx) || "票券",
    status: ticket?.purchased
      ? "已購票／已預約"
      : pass && (state.value.ownedPassIds?.includes(pass.id) || currentDay.value?.passIds?.includes(pass.id))
        ? `已標記使用 ${pass.name}`
        : "尚未標記購票",
    note: ticket?.note || (pass ? passCoverageNote(pass) : "這個景點需要另外買票。"),
    url: normalizeTicketUrl(ticket?.ticketUrl) || undefined,
  };
}

function openSegmentTicketSheet(idx: number) {
  const seg = getSegmentBetween(idx);
  const pass = getSegmentPass(idx);
  const label = getSegmentTicketLabel(idx);
  if (!seg || !label) return;
  ticketSheet.value = {
    title: `${currentDayPlaces.value[idx] ? getStopDisplayName(currentDayPlaces.value[idx], idx) : ""} → ${currentDayPlaces.value[idx + 1] ? getStopDisplayName(currentDayPlaces.value[idx + 1], idx + 1) : ""}`,
    label,
    status: pass
      ? state.value?.ownedPassIds?.includes(pass.id)
        ? `已持有 ${pass.name}`
        : `已標記使用 ${pass.name}，尚未標記持有`
      : "這段單程買票",
    note: pass ? passCoverageNote(pass) : seg.plainText,
    passId: pass?.id,
    url: pass ? normalizeTicketUrl(loadPersonalTickets(route.params.id as string)[pass.id]?.link) || undefined : undefined,
  };
}

// 住宿日期補實際日期：9/27 (D1) 入住，櫃檯核對不用換算
function stayDateLabel(dayNumber: number): string {
  const start = state.value?.startDate;
  if (!start) return `D${dayNumber}`;
  const parts = start.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return `D${dayNumber}`;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  date.setDate(date.getDate() + Math.max(0, dayNumber - 1));
  return `${date.getMonth() + 1}/${date.getDate()} (D${dayNumber})`;
}

// 登入帳號有存個人票券就合併到本機（無痕登入也看得到自己的憑證）
onMounted(() => {
  void fetchAccountTickets(tripId.value).then((account) => {
    if (!account) return;
    const merged = mergePersonalTickets(loadPersonalTickets(tripId.value), account);
    savePersonalTickets(tripId.value, merged);
  });
});

// 憑證連結存這台裝置：同行的人貼自己的，不會看到作者的票
function saveMyTicketLink(passId: string, url: string) {
  const tickets = loadPersonalTickets(tripId.value);
  tickets[passId] = { ...tickets[passId], link: url };
  savePersonalTickets(tripId.value, tickets);
  pushAccountTickets(tripId.value, tickets);
  if (ticketSheet.value) {
    ticketSheet.value = { ...ticketSheet.value, url: normalizeTicketUrl(url) || undefined };
  }
}

// 站間時間帳（與編輯頁同一口徑）：上下卡片已寫離開／抵達，連接線不重複時間；
// 這裡只補差額——有空檔明寫空檔，移動比可用時間長明寫會晚到。
function getSegmentAccountingText(idx: number): string {
  const seg = getSegmentBetween(idx);
  const depart = delayedStops.value[idx]?.actualEndMin;
  const arrive = delayedStops.value[idx + 1]?.actualStartMin;
  if (!seg || typeof depart !== "number" || typeof arrive !== "number") return "";
  const { gapMinutes, overlapMinutes } = segmentTimeAccounting(
    depart,
    arrive,
    seg.minutes,
  );
  // 沒指定時間的站不講晚到（後面整串順延即可），只有下一站有指定時間才講
  if (overlapMinutes > 0 && currentDay.value?.stopStartOverrides?.[idx + 1]) {
    return `，照這樣排趕不上指定時間，會晚 ${overlapMinutes} 分鐘`;
  }
  if (gapMinutes > 0) {
    return `，中間空出 ${gapMinutes} 分鐘`;
  }
  return "";
}

// 回程機場等待只在最後一站講一次（僅最後一天、末站是機場時）：
// 以抵達機場到起飛的總時長為準，不切成停留＋等待兩段
const lastAirportWait = computed(() => {
  if (!state.value?.flight?.departureTime) return null;
  const dayNum = currentDay.value?.dayNumber || 1;
  if (dayNum !== state.value.days.length) return null;
  const last = delayedStops.value[delayedStops.value.length - 1];
  if (!last || !isAirportPlace(last.place)) return null;
  return airportWaitSummary(last.actualStartMin, state.value.flight.departureTime);
});

const nowTick = ref(Date.now());
const previewTimeMinutes = ref<number | null>(null);
let clockTimer: ReturnType<typeof setInterval> | null = null;

const effectiveDestinationText = computed(() =>
  state.value
    ? inferDestinationText({
        customDestination: state.value.customDestination,
        title: state.value.title,
        placeHints: [
          ...(state.value.customPlaces || []).flatMap((pl) => [pl.country, pl.cityName, pl.name]),
          ...(state.value.hotels || []).map((h) => h.place.name),
          state.value.hotel?.name,
        ],
      })
    : undefined,
);
const destinationNow = computed(() => {
  void nowTick.value;
  return getDestinationNow(
    state.value?.cityId || "busan",
    undefined,
    effectiveDestinationText.value,
  );
});

// 先比日期再比時刻：12/25 才出發的行程，12/11 打開手冊不能顯示旅程完成
const journeyContext = computed(() =>
  resolveJourneyDateContext({
    startDate: state.value?.startDate,
    dayNumber: currentDay.value?.dayNumber || 1,
    totalDays: state.value?.days.length || 1,
    todayDateStr: destinationNow.value.dateStr,
  }),
);

const activeJourneyMinutes = computed(() =>
  previewTimeMinutes.value !== null
    ? previewTimeMinutes.value
    : destinationNow.value.minutes,
);

const journeyProgress = computed(() =>
  evaluateJourneyProgressForDate(
    delayedStops.value,
    activeJourneyMinutes.value,
    journeyContext.value,
    previewTimeMinutes.value !== null,
  ),
);
// 只有目前進行中／下一站露出延後快捷鍵，其餘收進調整抽屜
function isFocusStop(idx: number): boolean {
  return (
    journeyProgress.value.currentStop?.index === idx ||
    journeyProgress.value.nextStop?.index === idx
  );
}

function getDelayStorageKey(): string {
  const dayNum = currentDay.value?.dayNumber || 1;
  return `tripfly_delay_${tripId.value}_d${dayNum}`;
}

function loadCurrentDayDelayState() {
  const saved = loadDelayStateFromStorage(getDelayStorageKey());
  lockedIndices.value = [...saved.lockedIndices];
  manualDelays.value = { ...saved.manualDelays };
}

function persistDelayState() {
  saveDelayStateToStorage(getDelayStorageKey(), {
    lockedIndices: lockedIndices.value,
    manualDelays: manualDelays.value,
  });
}

function toggleStopLock(idx: number) {
  if (lockedIndices.value.includes(idx)) {
    lockedIndices.value = lockedIndices.value.filter((n) => n !== idx);
  } else {
    lockedIndices.value = [...lockedIndices.value, idx];
  }
  persistDelayState();
}

function addStopDelay(idx: number, deltaMin: number) {
  if (lockedIndices.value.includes(idx)) return;
  manualDelays.value = {
    ...manualDelays.value,
    [idx]: (manualDelays.value[idx] || 0) + deltaMin,
  };
  persistDelayState();
}

function resetDayDelays() {
  manualDelays.value = {};
  persistDelayState();
}

function getStopDisplayName(place: Place, idx: number): string {
  // 規劃時的住宿佔位（「住宿（暫以市中心出發）」）給旅伴看會以為住那裡
  if (isPlaceholderHotelPlace(place)) return "住宿（還沒訂）";
  return activeExportDay.value?.stops[idx]?.displayName || place.name;
}

// 立體剪紙與 Q版文創：站卡右側大貼圖目前關閉，保留介面相容
function getStopStickerUrl(_place: Place, _idx: number): string | null {
  return null;
}

// 當地語言名稱：站名裡已經包含（例如「姐妹麵條（자매국수・黑豬肉湯麵）」）就不再重複一行
function getStopLocalName(place: Place, idx: number): string {
  const local = (place.localName || "").trim();
  if (!local) return "";
  return getStopDisplayName(place, idx).includes(local) ? "" : local;
}

// 站間交通短句：上下卡片已寫站名，只講怎麼走・多久・多遠
// 第一個沒定位的站起，進站那段路程是 0 分，之後的時間只是大概（跟規劃器一樣標「約」）
const firstUnlocatedIdx = computed(() => firstUnlocatedStopIndex(currentDayPlaces.value, isPlaceholderHotelPlace));

function getSegmentShortText(idx: number): string {
  const seg = getSegmentBetween(idx);
  if (!seg) return "";
  // 沒定位的路段跟規劃器同一個說法（手冊不能編輯，不寫「可補貼連結」）
  if (seg.unlocated) return `${UNLOCATED_SEGMENT_LABEL}・沒算進時間`;
  // 距離不併進來：那一行在 390px 上放不下（方式＋分鐘＋公里＋票券膠囊約 334px，
  // 可用只有約 322px），換行會讓中間那條虛線從兩行之間穿過去。
  // 公里數比分鐘數次要，所以窄螢幕只藏距離。
  return describeSegmentShort({
    modeLabel: seg.modeLabel,
    minutes: seg.minutes,
    distanceKm: seg.distanceKm,
    isVerified: seg.isVerified,
    includeDistance: false,
  });
}

/** 站間距離（含前置「・」）：窄螢幕藏起來，sm 以上才顯示 */
function getSegmentDistanceText(idx: number): string {
  return segmentDistanceSuffix(getSegmentBetween(idx)?.distanceKm);
}

function getStopNote(idx: number): string {
  return activeExportDay.value?.stops[idx]?.note || "";
}

function getStopMealLabel(place: Place, idx: number): string | null {
  return inferStopMealLabel(
    place,
    delayedStops.value[idx]?.actualStartMin,
    currentDay.value?.stopMealOverrides?.[idx],
  );
}

function getStopCategoryPill(place: Place, idx: number): { icon: AppIconName; label: string } | null {
  const mealLabel = getStopMealLabel(place, idx);
  const label = stopCategoryLabel({ mealLabel, name: getStopDisplayName(place, idx), category: place.category });
  if (!label) return null;
  return { icon: stopCategoryIcon({ mealLabel, name: getStopDisplayName(place, idx), category: place.category }), label };
}

function getStopTicket(idx: number): PlaceTicketInfo | undefined {
  return currentDay.value?.tickets?.[idx];
}


// 站點地圖外連：韓國 Naver Map，其他 Google Maps
function placeMapLink(place: Place) {
  // 未填飯店佔位卡沒有實際地點，不給導航連結
  if (isPlaceholderHotelId(place.id)) return null;
  return buildPlaceMapLink(
    place,
    state.value ? resolveDestinationCountry(state.value.cityId, state.value.customDestination) : null,
  );
}

// 手機韓國站開 Naver App 圖釘，桌機維持網頁版新分頁
function onPlaceMapClick(event: MouseEvent, place: Place) {
  if (openPlaceMapLink(placeMapLink(place))) event.preventDefault();
}

function handleSelectMapStop(index: number) {
  highlightedStopIndex.value = index;
  activeTab.value = "timeline";
  if (import.meta.client) {
    nextTick(() => {
      document
        .getElementById(`trip-stop-${index}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }
  setTimeout(() => {
    if (highlightedStopIndex.value === index) {
      highlightedStopIndex.value = null;
    }
  }, 1600);
}

function formatDayLabel(dayNumber: number): string {
  if (!state.value?.startDate) return `Day ${dayNumber}`;
  const formatted = formatTripDayDate(state.value.startDate, dayNumber);
  return formatted ? `D${dayNumber} · ${formatted.shortLabel}` : `Day ${dayNumber}`;
}

function showToast(msg: string) {
  syncToast.value = msg;
  setTimeout(() => {
    if (syncToast.value === msg) syncToast.value = "";
  }, 3500);
}

async function fetchFromCloud(silent = false): Promise<boolean> {
  if (!tripId.value || tripId.value === "new") return false;
  try {
    const res = await $fetch<{
      id: string;
      version: number;
      updatedAt: string;
      plan: PlannerState;
    }>(`/api/trips/${encodeURIComponent(tripId.value)}`);
    if (res?.plan && Array.isArray(res.plan.days)) {
      const changed = cloudVersion.value !== null && res.version > cloudVersion.value;
      state.value = res.plan;
      cloudVersion.value = res.version;
      try {
        localStorage.setItem(`tripfly_planner_v2_${tripId.value}`, JSON.stringify(res.plan));
      } catch {
        // 忽略無痕模式儲存限制
      }
      if (changed && silent) {
        showToast("已自動同步旅伴最新修改的行程");
      }
      void loadPrivateBookings();
      return true;
    }
  } catch {
    // 離線或純本機草稿時靜默回退至 localStorage
  }
  return false;
}

// 選風格：有共編金鑰（作者／共編旅伴）就存進雲端行程，大家打開都是這個風格；
// 沒有金鑰只記在這台裝置，不影響別人
function rememberLocalTheme(theme: TripThemeId | "") {
  localTheme.value = theme;
  try {
    if (theme) localStorage.setItem(`tripfly_handbook_theme_${tripId.value}`, theme);
    else localStorage.removeItem(`tripfly_handbook_theme_${tripId.value}`);
  } catch {
    // 無痕模式忽略
  }
}

async function saveAppearanceToCloud(patch: Partial<PlannerState>): Promise<boolean> {
  // 版本衝突（旅伴剛改過）就拿最新版再存一次
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!state.value || cloudVersion.value === null) return false;
    const res = await $fetch<{ conflict: boolean; trip?: { version: number } }>(
      `/api/trips/${encodeURIComponent(tripId.value)}`,
      {
        method: "PUT",
        body: { editKey: localEditKey.value, version: cloudVersion.value, plan: { ...state.value, ...patch } },
      },
    );
    if (!res?.conflict && res?.trip) {
      state.value = { ...state.value, ...patch };
      cloudVersion.value = res.trip.version;
      return true;
    }
    await fetchFromCloud(false);
  }
  return false;
}

async function setHandbookTheme(theme: TripThemeId) {
  if (!state.value || savingTheme.value) return;
  const clearingSeason = Boolean(seasonStyle.value);
  if (route.query.theme || (clearingSeason && route.query.season)) {
    void router.replace({
      query: {
        ...route.query,
        ...(route.query.theme ? { theme } : {}),
        ...(clearingSeason && route.query.season ? { season: "off" } : {}),
      },
    });
  }
  const canSaveToCloud = Boolean(localEditKey.value) && cloudVersion.value !== null;
  if (!canSaveToCloud) {
    if (theme === handbookTheme.value && !clearingSeason) return;
    rememberLocalTheme(theme);
    if (clearingSeason) {
      localSeasonStyle.value = "off";
      saveSeasonStyle(tripId.value, null);
    }
    showToast(`已換成「${tripThemeLabel(theme)}」，只改這台裝置的外觀`);
    return;
  }
  if (theme === (parseTripTheme(state.value.handbookTheme) || DEFAULT_TRIP_THEME) && !localTheme.value && !clearingSeason) return;
  // 先換外觀；存進雲端後清掉裝置設定，之後在規劃器改風格才不會被這台的舊選擇蓋掉
  rememberLocalTheme(theme);
  if (clearingSeason) {
    localSeasonStyle.value = "off";
    saveSeasonStyle(tripId.value, null);
  }
  savingTheme.value = true;
  try {
    const saved = await saveAppearanceToCloud({
      handbookTheme: theme,
      ...(clearingSeason ? { handbookSeasonStyle: "off" } : {}),
    });
    if (saved) {
      rememberLocalTheme("");
      if (clearingSeason) {
        localSeasonStyle.value = null;
        saveSeasonStyle(tripId.value, "");
      }
      showToast(`已換成「${tripThemeLabel(theme)}」，旅伴打開也是這個風格`);
    } else {
      showToast("旅伴正在改行程，風格先只換這台，等一下再選一次");
    }
  } catch {
    showToast(`已換成「${tripThemeLabel(theme)}」，但沒存到雲端（可能離線），只改這台裝置`);
  } finally {
    savingTheme.value = false;
  }
}

// 選季節款式比照風格：有共編金鑰存進雲端行程，旅伴打開同一個款式（選「不用」也一樣）；
// 沒有金鑰只記在這台裝置
async function setSeasonStyle(style: SeasonCardStyle | null) {
  if (!state.value) return;
  if (route.query.season) {
    void router.replace({ query: { ...route.query, season: seasonStyleToValue(style) } });
  }
  const canSaveToCloud = Boolean(localEditKey.value) && cloudVersion.value !== null;
  if (!canSaveToCloud) {
    if (style === seasonStyle.value) return;
    localSeasonStyle.value = seasonStyleToValue(style);
    saveSeasonStyle(tripId.value, style);
    showToast("季節裝飾只改這台裝置的外觀");
    return;
  }
  if (style === resolveSeasonStyle({ saved: state.value.handbookSeasonStyle }) && !localSeasonStyle.value) return;
  localSeasonStyle.value = seasonStyleToValue(style);
  saveSeasonStyle(tripId.value, style);
  try {
    const saved = await saveAppearanceToCloud({ handbookSeasonStyle: seasonStyleToValue(style) });
    if (saved) {
      localSeasonStyle.value = null;
      saveSeasonStyle(tripId.value, "");
      showToast("季節裝飾已存好，旅伴打開也是這個款式");
    } else {
      showToast("旅伴正在改行程，季節裝飾先只換這台，等一下再選一次");
    }
  } catch {
    showToast("季節裝飾沒存到雲端（可能離線），只改這台裝置");
  }
}

const preDepartureItems = computed<PreDepartureItem[]>(() => {
  const s = state.value;
  if (!s) return [];
  const items: PreDepartureItem[] = [];
  const owned = new Set(s.ownedPassIds || []);

  // 1. 該國 eSIM（從第一天站點抓國家，有直達商品頁才顯示）
  const countries = currentDayPlaces.value.map((p) => p.country).filter(Boolean);
  if (countries.length > 0) {
    const groups = buildEsimOfferGroups(countries, `trip_predep_${route.params.id}`);
    const top = groups[0];
    if (top && top.links[0]) {
      items.push({
        id: `predep_esim_${top.country}`,
        title: `${top.country} eSIM 網卡（${s.days.length} 天）`,
        desc: "落地掃碼直接上網・免換實體卡",
        provider: top.links[0].provider,
        url: top.links[0].url,
      });
    }
  }

  // 2. 本趟行程用到但尚未勾選「已購買」的套票（已購絕不顯示）
  const allPasses = getRecommendedPassesFor(s.cityId, s.customDestination);
  const seenPass = new Set<string>();
  for (const day of s.days) {
    for (const pid of day.passIds || []) {
      if (owned.has(pid) || seenPass.has(pid)) continue;
      seenPass.add(pid);
      const pass = allPasses.find((p) => p.id === pid);
      if (!pass) continue;
      const links = directTicketLinksFor(pass.name, `trip_predep_pass_${route.params.id}`, pass);
      if (links[0]) {
        items.push({
          id: `predep_pass_${pass.id}`,
          title: pass.name,
          desc: "先訂好憑證，到當地不用現場排隊購票",
          provider: links[0].provider,
          url: links[0].url,
        });
      }
      if (items.length >= 3) break;
    }
    if (items.length >= 3) break;
  }

  return items;
});

function handleReturnToEdit() {
  if (localEditKey.value) {
    router.push(`/planner/${tripId.value}?step=3#key=${encodeURIComponent(localEditKey.value)}`);
    return;
  }
  router.push(`/planner/${tripId.value}?step=3`);
}

function handleForkToMyPlanner() {
  if (!state.value) return;
  const token = encodePlannerSharePayload(state.value);
  router.push(`/planner/fork-${Date.now().toString(36)}?data=${token}&step=3`);
}

async function handleInstallPwa() {
  if (deferredPrompt.value) {
    await deferredPrompt.value.prompt();
    deferredPrompt.value = null;
    return;
  }
  showInstallGuide.value = !showInstallGuide.value;
}

function dismissInstallCard() {
  installDismissed.value = true;
  try {
    localStorage.setItem(`tripfly_install_dismissed_${tripId.value}`, "1");
  } catch {
    // 無痕模式忽略
  }
}

// 第一次打開就把手冊頁面、行程資料與已載入的資產放進快取，
// 不等 Service Worker 接管下一次造訪，離線也打得開（快取名與 public/sw.js 一致）
async function cacheHandbookForOffline() {
  if (!("caches" in window)) return;
  try {
    const cache = await caches.open("tripfly-v4");
    const urls = new Set<string>([
      `/trip/${encodeURIComponent(tripId.value)}`,
      `/api/trips/${encodeURIComponent(tripId.value)}`,
      "/manifest.json",
      "/icons/icon-192.png",
      "/icons/icon-512.png",
    ]);
    for (const entry of performance.getEntriesByType("resource")) {
      try {
        const u = new URL(entry.name);
        if (
          u.origin === window.location.origin &&
          (u.pathname.startsWith("/_nuxt/") || u.pathname.startsWith("/fonts/"))
        ) {
          urls.add(u.pathname + u.search);
        }
      } catch {
        // 忽略無法解析的資源網址
      }
    }
    await Promise.allSettled([...urls].map((u) => cache.add(u)));
  } catch {
    // 快取失敗不影響使用，行程資料仍在 localStorage
  }
}

watch(
  () => activeDayIndex.value,
  () => {
    loadCurrentDayDelayState();
  },
);

// 點天數頁籤：同步 ?day=N 到網址（utm 等參數保留），分享出去直接開該天
function selectDay(idx: number) {
  activeDayIndex.value = idx;
  const dayNumber = state.value?.days[idx]?.dayNumber;
  if (dayNumber && String(route.query.day ?? "") !== String(dayNumber)) {
    void router.replace({ query: withDayQuery(route.query, dayNumber) });
  }
}

function handleVisibilityChange() {
  if (document.visibilityState === "visible") {
    void fetchFromCloud(true);
  }
}

onMounted(async () => {
  const handbookLoadStartedAt = Date.now();
  clockTimer = setInterval(() => {
    nowTick.value = Date.now();
  }, 30_000);

  isStandalonePwa.value =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((window.navigator as { standalone?: boolean }).standalone);
  isIosDevice.value =
    /iPad|iPhone|iPod/.test(window.navigator.userAgent) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
  try {
    installDismissed.value = Boolean(
      localStorage.getItem(`tripfly_install_dismissed_${tripId.value}`),
    );
  } catch {
    installDismissed.value = false;
  }

  window.addEventListener("beforeinstallprompt", (e: Event) => {
    e.preventDefault();
    deferredPrompt.value = e as unknown as { prompt: () => Promise<void> };
  });
  window.addEventListener("appinstalled", () => {
    isStandalonePwa.value = true;
    deferredPrompt.value = null;
  });
  document.addEventListener("visibilitychange", handleVisibilityChange);

  // 檢查本機是否有此行程的編輯權限
  try {
    localTheme.value = localStorage.getItem(`tripfly_handbook_theme_${tripId.value}`) || "";
    localSeasonStyle.value = readSeasonStyleLocal(tripId.value);
    const savedKey = localStorage.getItem(`tripfly_edit_key_${tripId.value}`) || "";
    localEditKey.value = savedKey;
    const hasLocalDraft = Boolean(localStorage.getItem(`tripfly_planner_v2_${tripId.value}`));
    canReturnToEdit.value = Boolean(savedKey || (hasLocalDraft && !route.query.data));
  } catch {
    canReturnToEdit.value = false;
  }

  // 1. 先嘗試雲端最新資料
  const loadedCloud = await fetchFromCloud(false);

  // 2. 若無雲端資料，嘗試網址快照 ?data=
  if (!loadedCloud) {
    const encoded = typeof route.query.data === "string" ? route.query.data : "";
    if (encoded) {
      const decoded = decodePlannerSharePayload(encoded, tripId.value);
      if (decoded) {
        state.value = decoded;
      }
    }
  }

  // 3. 若仍無資料，回退至本機快取（離線模式仍可正常打開）
  if (!state.value) {
    try {
      const saved = localStorage.getItem(`tripfly_planner_v2_${tripId.value}`);
      if (saved) {
        const parsed = JSON.parse(saved) as PlannerState;
        if (parsed && Array.isArray(parsed.days)) {
          state.value = parsed;
        }
      }
    } catch {
      // 忽略解析錯誤
    }
  }

  if (!state.value) {
    loadError.value = "找不到這份行程資料，請確認分享連結是否完整，或回首頁重新建立。";
  } else {
    // 深連結 ?day=N：打開直接切到該天；格式錯誤或超出範圍就照常開第 1 天
    const deepDay = parseDayQuery(
      route.query.day,
      state.value.days.map((d) => d.dayNumber),
    );
    if (deepDay !== null) {
      const idx = state.value.days.findIndex((d) => d.dayNumber === deepDay);
      if (idx >= 0) activeDayIndex.value = idx;
    }
    loadCurrentDayDelayState();
    void cacheHandbookForOffline();
  }
  const remain = 1000 - (Date.now() - handbookLoadStartedAt);
  if (remain > 0) {
    await new Promise((resolve) => setTimeout(resolve, remain));
  }
  loading.value = false;
});

onBeforeUnmount(() => {
  if (clockTimer) clearInterval(clockTimer);
  document.removeEventListener("visibilitychange", handleVisibilityChange);
});
</script>

<template>
  <div
    class="max-w-2xl mx-auto min-h-screen flex flex-col pb-safe"
    :class="handbookSeasonCard ? 'handbook-theme handbook-theme-season' : `handbook-theme handbook-theme-${handbookTheme}`"
    :data-handbook-theme="handbookSeasonCard ? `${handbookSeasonCard.season}-${handbookSeasonCard.style}` : handbookTheme"
    :style="{
      '--hb-ink': (HANDBOOK_THEME_TOKENS[handbookTheme] || HANDBOOK_THEME_TOKENS[DEFAULT_TRIP_THEME]).ink,
      '--hb-sub': (HANDBOOK_THEME_TOKENS[handbookTheme] || HANDBOOK_THEME_TOKENS[DEFAULT_TRIP_THEME]).sub,
      '--hb-accent': (HANDBOOK_THEME_TOKENS[handbookTheme] || HANDBOOK_THEME_TOKENS[DEFAULT_TRIP_THEME]).accent,
      '--hb-accent-ink': (HANDBOOK_THEME_TOKENS[handbookTheme] || HANDBOOK_THEME_TOKENS[DEFAULT_TRIP_THEME]).accentInk,
      '--hb-secondary': (HANDBOOK_THEME_TOKENS[handbookTheme] || HANDBOOK_THEME_TOKENS[DEFAULT_TRIP_THEME]).secondary,
      '--hb-secondary-soft': (HANDBOOK_THEME_TOKENS[handbookTheme] || HANDBOOK_THEME_TOKENS[DEFAULT_TRIP_THEME]).secondarySoft,
      '--hb-nav-bg': (HANDBOOK_THEME_TOKENS[handbookTheme] || HANDBOOK_THEME_TOKENS[DEFAULT_TRIP_THEME]).navBg,
      '--hb-nav-ink': (HANDBOOK_THEME_TOKENS[handbookTheme] || HANDBOOK_THEME_TOKENS[DEFAULT_TRIP_THEME]).navInk,
      '--hb-divider': (HANDBOOK_THEME_TOKENS[handbookTheme] || HANDBOOK_THEME_TOKENS[DEFAULT_TRIP_THEME]).divider,
    }"
  >
    <!-- 載入中 -->
    <LoadingSpinner v-if="loading" overlay size="lg" label="正在載入出門手冊…" />

    <!-- 找不到行程 -->
    <div v-else-if="loadError || !state" class="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
      <p class="text-card font-bold text-[#1E3240]">{{ loadError }}</p>
      <NuxtLink
        to="/"
        class="btn btn-brand btn-pill font-medium btn-h-md"
      >
        回直直走首頁
      </NuxtLink>
    </div>

    <!-- 獨立 PWA 出門手冊主畫面（所有風格共用） -->
    <template v-else>
      <!-- 標題列不吸頂，往下滑只留天數切換條 -->
      <header
        class="relative px-4 pt-3 pb-2.5 space-y-2.5"
        :class="handbookSeasonCard ? 'season-head-storybook' : `hb-head-${handbookTheme}`"
        :data-season="handbookSeasonCard ? `${handbookSeasonCard.season}-${handbookSeasonCard.style}` : undefined"
        :style="handbookSeasonCard ? seasonCssVars(handbookSeasonCard.season, handbookSeasonCard.style) : undefined"
      >
        <!-- 頂部統一單色細線無框工具列（回編輯／換樣子／傳給旅伴全外露，不搶主角導航按鈕） -->
        <div
          class="flex items-center justify-between gap-2 pb-2 border-b border-dashed"
          :style="{ borderColor: 'var(--hb-divider)', color: 'var(--hb-ink)' }"
        >
          <button
            v-if="canReturnToEdit"
            type="button"
            class="inline-flex items-center gap-1 h-8 px-1.5 -ml-1.5 rounded-lg text-desc font-semibold opacity-80 hover:opacity-100 transition-opacity shrink-0"
            @click="handleReturnToEdit"
          >
            <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg>
            <span>回編輯</span>
          </button>
          <button
            v-else
            type="button"
            class="inline-flex items-center gap-1 h-8 px-1.5 -ml-1.5 rounded-lg text-desc font-semibold opacity-85 hover:opacity-100 transition-opacity shrink-0 whitespace-nowrap"
            @click="handleForkToMyPlanner"
          >
            <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></svg>
            <span>複製自己改</span>
          </button>

          <div class="flex items-center gap-1 shrink-0">
            <button
              type="button"
              class="inline-flex items-center gap-1 h-8 px-2 rounded-lg text-desc font-semibold opacity-80 hover:opacity-100 transition-opacity whitespace-nowrap"
              aria-haspopup="dialog"
              data-testid="handbook-style-button"
              @click="showStyleSheet = true"
            >
              <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor" /><circle cx="17.5" cy="10.5" r=".5" fill="currentColor" /><circle cx="8.5" cy="7.5" r=".5" fill="currentColor" /><circle cx="6.5" cy="12.5" r=".5" fill="currentColor" /><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.5-.7 1.5-1.5 0-.4-.1-.7-.4-1-.3-.3-.4-.6-.4-1 0-.8.7-1.5 1.5-1.5H16c3.3 0 6-2.7 6-6 0-5-4.5-9-10-9Z" /></svg>
              <span>換樣子</span>
            </button>
            <span class="h-3.5 w-px" :style="{ backgroundColor: 'var(--hb-divider)' }" aria-hidden="true" />
            <button
              type="button"
              class="inline-flex items-center gap-1 h-8 px-2 -mr-1.5 rounded-lg text-desc font-bold hover:opacity-80 transition-opacity whitespace-nowrap"
              @click="showExportModal = true"
            >
              <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline points="16 6 12 2 8 6" /><line x1="12" x2="12" y1="2" y2="15" /></svg>
              <span>傳給旅伴</span>
            </button>
          </div>
        </div>

        <!-- 季節裝飾：上緣吊飾／彩旗＋聖誕老公公或雪橇，每種風格都掛（裝飾不吃點擊） -->
        <SeasonDecor v-if="handbookSeasonCard" :season="handbookSeasonCard.season" :variant="handbookSeasonCard.style" part="top" />
        <!-- 沒有季節裝飾時：該風格的裝飾帶（新 5 款主插畫／01 小物格／02 貼紙／03 路線刻度／04 太陽小花） -->
        <ThemeBand v-else :theme="handbookTheme" :trinkets="handbookTrinkets" :destination="`${cityLabel} ${state.title}`" :summary="`${state.days.length} 天・${exportModel?.totalStops ?? 0} 站`" />
        <div
          class="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-mini font-mono-num uppercase tracking-[0.14em]"
          :style="{ color: 'var(--hb-secondary)' }"
        >
          <!-- 回首頁入口：手冊沒有網站導覽列，品牌名連回 / -->
          <NuxtLink
            to="/"
            class="shrink-0 font-sans font-bold normal-case tracking-[0.06em] underline underline-offset-2"
            :style="{ color: 'var(--hb-ink)' }"
            aria-label="直直走 SmoothWay 首頁"
          >直直走</NuxtLink>
          <span aria-hidden="true">›</span>
          <span class="truncate">{{ cityLabel }} · 出門手冊</span>
          <span v-if="handbookSeasonCard" class="shrink-0 rounded-full bg-[#B5432E] px-2 py-px text-mini font-bold tracking-normal normal-case text-white" data-testid="season-badge">{{ SEASON_LABEL[handbookSeasonCard.season] }}版</span>
        </div>
        <div class="min-w-0">
          <h1 class="text-card sm:text-section font-bold min-w-0 break-words" :style="{ color: 'var(--hb-ink)' }">
            {{ state.title }}
          </h1>
        </div>

        <div v-if="state.flight || allHotels.length > 0" class="pt-0.5">
          <button
            type="button"
            class="flex min-w-0 w-full items-center justify-between gap-2 rounded-xl border px-3.5 text-label font-medium btn-h-sm transition-opacity hover:opacity-90"
            :style="{
              borderColor: 'var(--hb-divider)',
              backgroundColor: 'var(--hb-secondary-soft)',
              color: 'var(--hb-secondary)',
            }"
            @click="showLogisticsSheet = true"
          >
            <span class="truncate">登機證・住宿資訊</span>
            <span aria-hidden="true">›</span>
          </button>
        </div>
      </header>

      <!-- 吸頂條：無框主題色底線天數切換（不再包 5 顆圓框膠囊） -->
      <div
        class="sticky top-0 z-30 backdrop-blur border-b px-4 pt-2 flex items-center gap-2"
        :style="{ borderColor: 'var(--hb-divider)' }"
      >
        <div class="flex flex-1 items-center gap-5 overflow-x-auto no-scrollbar">
          <button
            v-for="(day, idx) in state.days"
            :key="`trip-day-${day.dayNumber}`"
            type="button"
            class="relative shrink-0 pb-2.5 font-mono-num text-desc transition-colors"
            :class="activeDayIndex === idx ? 'font-extrabold' : 'font-medium'"
            :style="{ color: activeDayIndex === idx ? 'var(--hb-ink)' : 'var(--hb-sub)' }"
            @click="selectDay(idx)"
          >
            {{ formatDayLabel(day.dayNumber) }}
            <span
              v-if="activeDayIndex === idx"
              class="absolute inset-x-0 bottom-0 h-[3px] rounded-full"
              :style="{ backgroundColor: 'var(--hb-accent)' }"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      <!-- 雲端同步即時提示 -->
      <div
        v-if="syncToast"
        class="mx-4 mt-3 rounded-xl bg-[#E3ECE6] border border-[#4A6B5D]/30 px-3.5 py-2 text-mini text-[#385347] text-center"
      >
        {{ syncToast }}
      </div>

      <main class="flex-1 px-4 py-4 space-y-4 pb-12">
        <!-- ⓪ 當天集合時間＋地點 -->
        <div
          v-if="currentMeetup"
          data-testid="handbook-meetup"
          class="flex items-center gap-3 rounded-2xl border border-[#4A6B5D]/25 bg-[#E3ECE6] px-4 py-3"
        >
          <AppIcon name="pin" :size="24" class="text-[#385347]" />
          <div class="min-w-0">
            <p class="text-label font-semibold text-[#385347]">D{{ currentDay?.dayNumber || activeDayIndex + 1 }} 集合</p>
            <p class="text-card font-bold text-[#1E3240] break-words">
              <!-- 沒另外存集合時間就用這天的出發時間（規劃器只問幾點出發、在哪集合） -->
              <span v-if="currentMeetup.time || dayTimeline[0]?.arrivalTime" class="font-mono-num mr-2">{{ currentMeetup.time || dayTimeline[0]?.arrivalTime }}</span>
              <span v-if="currentMeetup.place">{{ currentMeetup.place }}</span>
            </p>
          </div>
        </div>

        <!-- ⓪-2 當天預報會下雨（出發前 9 天內才查；旅伴在手冊改不了行程，只提醒帶傘） -->
        <div
          v-if="rainyToday"
          data-testid="handbook-weather"
          class="flex items-center gap-3 rounded-2xl border border-[#B45309]/25 bg-[#FDF6EC] px-4 py-3"
        >
          <AppIcon name="umbrella" :size="24" class="text-[#8A4A0C]" />
          <div class="min-w-0">
            <p class="text-label font-semibold text-[#8A4A0C]">D{{ currentDay?.dayNumber || activeDayIndex + 1 }} 預報會下雨</p>
            <p class="text-body font-bold text-[#1E3240] break-words">{{ rainAmountText(rainyToday) }}，記得帶傘</p>
            <p class="text-mini text-[#566C7C]">{{ WEATHER_SOURCE }}</p>
          </div>
        </div>

        <!-- ① 行程進度倒數卡（最晚幾點出發＋一鍵 Google 導航） -->
        <TripProgressCard
          v-if="delayedStops.length > 0"
          :stops="delayedStops"
          :active-minutes="activeJourneyMinutes"
          :is-preview-mode="previewTimeMinutes !== null"
          :tz-label="destinationNow.tzLabel"
          :journey-context="journeyContext"
          :day-number="currentDay?.dayNumber || 1"
          :edit-hotel-url="`/planner/${route.params.id}?step=2`"
        />

        <!-- ①-b 出發前還沒買清單（僅第 1 天顯示、已購票券絕不出現、可一鍵永久收起） -->
        <TripPreDepartureCard
          v-if="activeDayIndex === 0 && preDepartureItems.length > 0"
          :trip-id="String(route.params.id || '')"
          :items="preDepartureItems"
        />

        <!-- 時間軸｜地圖 輕量標題切換列（取代整條大藥丸） -->
        <div class="flex items-center justify-between gap-2 px-1" role="tablist" aria-label="手冊檢視">
          <h2 class="text-label font-bold" :style="{ color: 'var(--hb-ink)' }">
            <template v-if="activeTab === 'timeline'">
              今日時間軸（共 {{ currentDayPlaces.filter((pl) => !isPlaceholderHotelPlace(pl)).length }} 站・當地時間）
            </template>
            <template v-else-if="activeTab === 'map'">
              今日路線地圖（共 {{ currentDayPlaces.filter((pl) => !isPlaceholderHotelPlace(pl)).length }} 站）
            </template>
            <template v-else>全程繪本</template>
          </h2>
          <div class="flex items-center gap-3 shrink-0">
            <button
              v-if="hasAnyDelay && activeTab === 'timeline'"
              type="button"
              class="text-mini font-semibold underline underline-offset-2 text-[#B85D3B]"
              @click="resetDayDelays"
            >
              恢復原訂時間
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="activeTab === 'map'"
              class="inline-flex items-center gap-1 text-desc font-bold hover:underline"
              :style="{ color: 'var(--hb-secondary)' }"
              @click="activeTab = activeTab === 'map' ? 'timeline' : 'map'"
            >
              <svg v-if="activeTab !== 'map'" class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" /><line x1="9" x2="9" y1="3" y2="18" /><line x1="15" x2="15" y1="6" y2="21" /></svg>
              <svg v-else class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="8" x2="21" y1="6" y2="6" /><line x1="8" x2="21" y1="12" y2="12" /><line x1="8" x2="21" y1="18" y2="18" /><line x1="3" x2="3.01" y1="6" y2="6" /><line x1="3" x2="3.01" y1="12" y2="12" /><line x1="3" x2="3.01" y1="18" y2="18" /></svg>
              <span>{{ activeTab === 'map' ? '回時間軸' : '改看地圖' }}</span>
            </button>
            <button
              v-if="isPicturebookTheme"
              type="button"
              role="tab"
              :aria-selected="activeTab === 'book'"
              class="text-desc font-bold hover:underline"
              :style="{ color: 'var(--hb-secondary)' }"
              @click="activeTab = activeTab === 'book' ? 'timeline' : 'book'"
            >
              {{ activeTab === 'book' ? '回時間軸' : '繪本' }}
            </button>
          </div>
        </div>

        <!-- ③ 手繪互動時間地圖 -->
        <HandDrawnJourneyMap
          v-if="activeTab === 'map' && delayedStops.length > 0"
          :stops="delayedStops"
          :active-minutes="activeJourneyMinutes"
          :is-preview-mode="previewTimeMinutes !== null"
          :tz-label="destinationNow.tzLabel"
          :day-number="currentDay?.dayNumber || 1"
          :journey-context="journeyContext"
          @update:preview-minutes="(m) => (previewTimeMinutes = m)"
          @select-stop="handleSelectMapStop"
        />

        <!-- ④ 精簡旅途時間軸（延誤順延 ＋ 固定鎖定 ＋ 票券直達 ＋ Google 導航） -->
        <!-- 繪本風格：全程繪本（與全程圖共用版面） -->
        <PictureBookSheet
          v-if="activeTab === 'book' && isPicturebookTheme"
          :state="state"
          :city-label="cityLabel"
          :all-hotels="allHotels"
          :used-passes-summary="exportModel?.usedPasses || []"
          :formatted-days="picturebookDays"
          :season-card="handbookSeasonCard"
        />

        <section v-if="activeTab === 'timeline'" class="space-y-2.5">

          <div
            v-if="currentDayPlaces.length === 0"
            class="rounded-2xl bg-white border border-dashed border-[#C9D6DF] p-8 text-center text-desc text-[#566C7C]"
          >
            這一天尚未安排景點。
          </div>

          <FlightTimelineEvent v-if="outboundFlightEvent" :event="outboundFlightEvent" class="mb-3" />

          <template
            v-for="(place, idx) in currentDayPlaces"
            :key="`${place.id}-${idx}`"
          >
          <div
            :id="`trip-stop-${idx}`"
            class="relative rounded-2xl bg-white border p-4 space-y-2.5 transition-colors scroll-mt-20"
            :class="[
              highlightedStopIndex === idx
                ? 'border-[#4A6B5D] bg-[#E3ECE6]/40'
                : 'border-[#D7E1E8]',
            ]"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span
                    v-if="delayedStops[idx]"
                    class="font-mono-num text-mini font-semibold px-2.5 py-0.5 rounded-full border"
                    :class="
                      delayedStops[idx].delayAddedMin > 0
                        ? 'bg-[#FDF2EC] border-[#C97355]/60 text-[#B85D3B]'
                        : 'bg-[#E6EEF3] border-[#D7E1E8] text-[#1E3240]'
                    "
                  >
                    {{ firstUnlocatedIdx >= 0 && idx >= firstUnlocatedIdx ? "約 " : "" }}{{ minutesToHhmm(delayedStops[idx].actualStartMin) }} –
                    {{ idx === currentDayPlaces.length - 1 && lastAirportWait ? state.flight?.departureTime : minutesToHhmm(delayedStops[idx].actualEndMin) }}
                  </span>
                  <span
                    v-if="getStopCategoryPill(place, idx)"
                    class="inline-flex items-center gap-1 rounded-full border border-[#C97355]/40 bg-[#FDF6F3] text-[#9A3E20] px-2.5 py-0.5 text-mini font-medium"
                  >
                    <AppIcon :name="getStopCategoryPill(place, idx)!.icon" :size="12" />{{ getStopCategoryPill(place, idx)?.label }}
                  </span>
                  <span
                    v-if="getStopTicket(idx)?.purchased"
                    class="rounded-md bg-[#4A6B5D] text-white px-2 py-0.5 text-mini font-semibold"
                  >
                    ✓ {{ getStopTicket(idx)?.entryTime || "已購票" }}
                  </span>
                  <button
                    v-if="getStopTicketTag(place, idx)"
                    type="button"
                    class="rounded-full border px-2 py-0.5 text-mini font-medium transition-colors"
                    :class="getStopTicketTag(place, idx)?.startsWith('已含於') ? 'border-[#4A6B5D]/40 bg-[#E3ECE6] text-[#385347]' : 'border-[#C97355]/50 bg-[#FDF6F3] text-[#9A3E20]'"
                    @click="openStopTicketSheet(place, idx)"
                  >
                    {{ getStopTicketTag(place, idx) }}
                  </button>
                </div>
                <h3 class="min-w-0 max-w-full break-words leading-snug text-card font-bold text-[#1E3240]">
                  {{ getStopDisplayName(place, idx) }}
                </h3>
                <!-- 當地語言名稱（給司機看）：站名裡已經有就不重複；地址用小一號字 -->
                <p v-if="getStopLocalName(place, idx)" class="break-words text-body font-semibold leading-snug text-[#1E3240]">
                  {{ getStopLocalName(place, idx) }}
                </p>
                <p v-if="place.localAddress" class="break-words text-desc leading-snug text-[#385347]">
                  {{ place.localAddress }}
                </p>
                <ShoppingCouponHint
                  :name="`${getStopDisplayName(place, idx)} ${place.name}`"
                />
                <!-- 停留時間小字（開始／離開時間已在上方區間，不重複寫） -->
                <p
                  v-if="delayedStops[idx]"
                  class="font-mono-num text-mini text-[#8FA4B3] flex flex-wrap items-center gap-x-2.5 gap-y-0.5"
                >
                  <span class="inline-flex items-center gap-1"><AppIcon name="timer" :size="12" />{{ getStopStayLabel(idx) }}</span>
                  <span v-if="delayedStops[idx].delayAddedMin > 0" class="text-[#B85D3B] font-semibold">比原訂晚 {{ formatDurationZh(delayedStops[idx].delayAddedMin) }}</span>
                  <span v-if="formatOpenHoursLabel(place.openHours)" class="inline-flex items-center gap-1"><AppIcon name="clock" :size="12" />{{ formatOpenHoursLabel(place.openHours) }}</span>
                </p>
                <div
                  v-if="getStopNote(idx)"
                  class="text-desc text-[#385347] bg-[#FBF6EC] rounded-xl px-3.5 py-3 leading-relaxed space-y-2.5"
                >
                  <div v-if="splitStopNote(getStopNote(idx)).planning.length">
                    <p class="flex items-center gap-1.5 font-semibold text-[#1E3240]"><AppIcon name="bulb" :size="14" class="text-[#A9812E]" />規劃筆記</p>
                    <ul class="mt-1 space-y-1 pl-4 list-disc marker:text-[#C9A86A]">
                      <li v-for="(line, li) in splitStopNote(getStopNote(idx)).planning" :key="`p-${li}`">{{ line }}</li>
                    </ul>
                  </div>
                  <div v-if="splitStopNote(getStopNote(idx)).transport.length">
                    <p class="flex items-center gap-1.5 font-semibold text-[#1E3240]"><AppIcon name="train" :size="14" class="text-[#4A6B5D]" />交通移動</p>
                    <ul class="mt-1 space-y-1 pl-4 list-disc marker:text-[#4A6B5D]">
                      <li v-for="(line, li) in splitStopNote(getStopNote(idx)).transport" :key="`t-${li}`">{{ line }}</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div
                v-if="getStopStickerUrl(place, idx) || (isFocusStop(idx) && placeMapLink(place)) || (delayedStops[idx] && !isFocusStop(idx))"
                class="flex shrink-0 flex-col items-end gap-2"
              >
                <!-- 非目前／下一站：調整鈕放右上角，不另外佔一整列（其餘動作收進抽屜） -->
                <button
                  v-if="delayedStops[idx] && !isFocusStop(idx)"
                  type="button"
                  aria-label="調整"
                  class="btn-icon-sm border border-[#D7E1E8] bg-[#F4F7F9] text-body text-[#566C7C]"
                  @click="stopSheetIdx = idx"
                ><PencilIcon :size="16" /></button>
                <img
                  v-if="getStopStickerUrl(place, idx)"
                  :src="getStopStickerUrl(place, idx)!"
                  alt=""
                  aria-hidden="true"
                  class="hb-stop-sticker"
                  :class="idx % 2 === 0 ? 'rotate-[4deg]' : '-rotate-[4deg]'"
                  loading="lazy"
                  @error="($event.target as HTMLImageElement).style.display = 'none'"
                />
              <a
                v-if="isFocusStop(idx) && placeMapLink(place)"
                :href="placeMapLink(place)?.url"
                target="_blank"
                @click="onPlaceMapClick($event, place)"
                rel="noopener noreferrer"
                class="shrink-0 rounded-full border border-[#D7E1E8] bg-[#F4F7F9] hover:border-[#4A6B5D] text-[#1E3240] px-3 font-medium btn-h-sm"
              >
                {{ placeMapLink(place)?.label || "地圖" }} <ExternalIcon />
              </a>
              </div>
            </div>

            <!-- 票券直達與備註 -->
            <div
              v-if="getStopTicket(idx)?.purchased"
              class="flex flex-wrap items-center gap-2 pt-0.5"
            >
              <a
                v-if="normalizeTicketUrl(getStopTicket(idx)?.ticketUrl)"
                :href="normalizeTicketUrl(getStopTicket(idx)?.ticketUrl)"
                target="_blank"
                rel="noopener noreferrer"
                class="rounded-full bg-[#4A6B5D] text-white px-3 font-medium btn-h-sm"
              >
                開啟票券憑證 <ExternalIcon />
              </a>
              <span v-if="getStopTicket(idx)?.note" class="text-mini text-[#4A6B5D]">
                {{ getStopTicket(idx)?.note }}
              </span>
            </div>

            <!-- 目前／下一站：延誤順延與鎖定快捷鍵 -->
            <div v-if="delayedStops[idx] && isFocusStop(idx)" class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#F0F4F7] text-mini">
              <button
                type="button"
                class="rounded-full border px-2.5 transition-colors btn-h-sm"
                :class="
                  delayedStops[idx].isLocked
                    ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#385347]'
                    : 'border-[#D7E1E8] bg-[#F4F7F9] text-[#566C7C]'
                "
                :aria-pressed="delayedStops[idx].isLocked"
                @click="toggleStopLock(idx)"
              >
                {{ delayedStops[idx].isLocked ? "✓ 固定時間" : "設為固定時間" }}
              </button>
              <template v-if="!delayedStops[idx].isLocked">
                <button
                  type="button"
                  class="rounded-full border border-[#D7E1E8] bg-white text-[#5C4A3D] px-2.5 active:bg-[#FDF2EC] btn-h-sm"
                  @click="addStopDelay(idx, 15)"
                >
                  延誤 15 分
                </button>
                <button
                  type="button"
                  class="rounded-full border border-[#D7E1E8] bg-white text-[#5C4A3D] px-2.5 active:bg-[#FDF2EC] btn-h-sm"
                  @click="addStopDelay(idx, 30)"
                >
                  延誤 30 分
                </button>
              </template>
              <span class="basis-full text-mini text-[#566C7C]" data-testid="delay-local-note">只改這支手機上的時間，不會動到原本的行程</span>
            </div>

            <!-- 固定行程衝突提醒 -->
            <div
              v-if="delayedStops[idx]?.conflictWithNextMin > 0"
              class="rounded-xl bg-[#FDF2EC] border border-[#C97355] px-3 py-2 text-mini text-[#9A3E20]"
            >
              <AppIcon name="warning" :size="12" /> 時間衝突：此站結束加移動時間，會超過下一站固定行程
              <strong>{{ delayedStops[idx].conflictWithNextMin }} 分鐘</strong>。
            </div>
            <div
              v-else-if="delayedStops[idx]?.conflictFromPrevMin > 0"
              class="rounded-xl bg-[#FDF2EC] border border-[#C97355] px-3 py-2 text-mini text-[#9A3E20]"
            >
              <AppIcon name="warning" :size="12" /> 前一站往後移，會跟本站重疊 <strong>{{ delayedStops[idx].conflictFromPrevMin }} 分鐘</strong>，本站維持原訂時間。
            </div>

            <!-- 站間移動時間已移到卡片之間的左側時間線上（見下方），卡片內不再重複顯示 -->

            <!-- 回程機場等待只在這裡講一次：幾點到、幾點飛、中間等多久 -->
            <div
              v-if="idx === currentDayPlaces.length - 1 && lastAirportWait"
              class="pt-2 border-t border-dashed border-[#E6EEF3] text-mini leading-relaxed"
            >
              <p class="text-[#385347]"><AppIcon name="plane" :size="12" /> {{ lastAirportWait.text }}</p>
              <p v-if="lastAirportWait.suggestionText" :class="lastAirportWait.risky ? 'font-semibold text-[#B84A27]' : 'text-[#566C7C]'">
                {{ lastAirportWait.suggestionText }}
              </p>
            </div>
          </div>

          <!-- 站間連接線（與編輯頁同一設計）：左側時間軸線上一顆方式圖示圓圈，
               右邊一行「方式 · 分鐘 · 空檔 · 路程」；上下卡片已寫離開／抵達，不重複時間 -->
          <div
            v-if="idx < currentDayPlaces.length - 1 && delayedStops[idx] && delayedStops[idx + 1]"
            class="flex items-stretch"
          >
            <TimelineConnector>
              <SegmentModeIcon :mode="getSegmentBetween(idx)?.displayMode || 'transit'" :unknown="getSegmentBetween(idx)?.unlocated" />
            </TimelineConnector>
            <div class="relative flex min-h-[44px] min-w-0 flex-1 flex-wrap items-center gap-x-2 font-mono-num text-mini leading-relaxed text-[#566C7C]">
              <span aria-hidden="true" class="pointer-events-none absolute inset-x-0 top-1/2 -z-0 border-t border-dashed border-[#C9D6DF]" />
              <span class="relative min-w-0 max-w-full break-words bg-[#FBF3E4]/80 px-1.5 font-sans text-label leading-snug text-[#385347] [overflow-wrap:anywhere]">{{ getSegmentShortText(idx) }}<span v-if="getSegmentDistanceText(idx)" class="hidden sm:inline">{{ getSegmentDistanceText(idx) }}</span><template v-if="getSegmentAccountingText(idx)">{{ getSegmentAccountingText(idx) }}</template></span>
              <button
                v-if="getSegmentTicketLabel(idx)"
                type="button"
                class="shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 font-sans text-mini font-medium leading-none transition-colors"
                :class="getSegmentTicketLabel(idx) === '單程票' ? 'bg-[#EEF3F6] text-[#566C7C]' : 'bg-[#E3ECE6] text-[#385347] hover:bg-[#D5E4DA]'"
                @click="openSegmentTicketSheet(idx)"
              >{{ getSegmentTicketLabel(idx) }}</button>
            </div>
          </div>
          </template>

          <FlightTimelineEvent v-if="returnFlightEvent" :event="returnFlightEvent" class="mt-3" />
        </section>

        <!-- 存成手機 App 橫幅移到頁尾 -->
        <section
          v-if="!isStandalonePwa && !installDismissed"
          class="rounded-full bg-[#E3ECE6] border border-[#4A6B5D]/25 pl-3 pr-1.5 py-1.5 text-mini"
          :class="showInstallGuide ? 'rounded-2xl' : ''"
        >
          <div class="flex items-center gap-2">
            <svg
              class="h-4 w-4 shrink-0 text-[#4A6B5D]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect x="7" y="2.5" width="10" height="19" rx="2" />
              <path d="M12 7v6m0 0-2.2-2.2M12 13l2.2-2.2" />
            </svg>
            <p class="min-w-0 flex-1 break-words font-medium text-[#1E3240]">存成手機 App，離線也能看</p>
            <button
              type="button"
              class="btn btn-pill shrink-0 bg-[#1E3240] font-medium text-white btn-h-sm px-3.5"
              @click="handleInstallPwa"
            >
              安裝
            </button>
            <button
              type="button"
              aria-label="關閉加入主畫面提示"
              class="btn-icon-sm btn-remove shrink-0"
              @click="dismissInstallCard"
            ><CloseIcon /></button>
          </div>
          <div
            v-if="showInstallGuide"
            class="mt-2 rounded-xl bg-white/70 px-3.5 py-2.5 text-mini text-[#385347] space-y-1 leading-relaxed"
          >
            <p v-if="isIosDevice"><strong>iPhone</strong>：點下方「分享」圖示 → 選擇「加入主畫面」。</p>
            <template v-else>
              <p><strong>Android (Chrome)</strong>：點右上角「⋮」選單 → 選擇「安裝應用程式」或「加到主畫面」。</p>
              <p><strong>iPhone (Safari)</strong>：點下方「分享」圖示 → 選擇「加入主畫面」。</p>
            </template>
          </div>
        </section>

      </main>
      <!-- 季節裝飾：頁尾插畫場景 -->
      <SeasonDecor v-if="handbookSeasonCard" :season="handbookSeasonCard.season" :variant="handbookSeasonCard.style" part="bottom" />
    </template>

        <HandbookStyleSheet
      :open="showStyleSheet"
      :theme="handbookTheme"
      :saving-theme="savingTheme"
      :season="handbookSeason"
      :season-style="seasonStyle"
      @close="showStyleSheet = false"
      @select-theme="setHandbookTheme"
      @select-season-style="setSeasonStyle"
    />

    <!-- 登機證與住宿 Bottom Sheet -->
        <!-- 站點調整 Bottom Sheet：垂直動作列表 -->
    <BottomSheet
      :open="stopSheetIdx !== null && !!currentDayPlaces[stopSheetIdx]"
      label="站點調整"
      panel-class="sm:max-w-lg"
      @close="stopSheetIdx = null"
    >
      <div v-if="stopSheetIdx !== null && currentDayPlaces[stopSheetIdx]" class="px-5 pt-1">
        <div class="flex items-start gap-3">
          <div class="flex-1 min-w-0">
            <h2 class="break-words text-card font-bold text-[#1E3240]">{{ getStopDisplayName(currentDayPlaces[stopSheetIdx], stopSheetIdx) }}</h2>
            <p class="mt-0.5 text-mini text-[#566C7C]">{{ delayedStops[stopSheetIdx]?.isLocked ? "已固定時間，延誤不會順延這一站" : "時間可調整，延誤會順延後續行程" }}</p>
            <p class="mt-1 text-mini text-[#385347]" data-testid="delay-local-note">只改這支手機上的時間，不會動到原本的行程</p>
          </div>
          <button type="button" aria-label="關閉" class="btn-icon-md btn-close shrink-0" @click="stopSheetIdx = null"><CloseIcon :size="18" /></button>
        </div>
        <div class="mt-4 flex flex-col gap-2">
          <template v-if="!delayedStops[stopSheetIdx]?.isLocked">
            <button type="button" class="flex h-12 w-full items-center gap-3 rounded-2xl border border-[#D7E1E8] bg-white px-4 text-left text-label text-[#1E3240] active:bg-[#FDF2EC]" @click="addStopDelay(stopSheetIdx, 15)">
              <AppIcon name="clock" :size="18" class="text-[#736862]" />延誤 15 分鐘<span class="text-mini text-[#566C7C]">後續行程順延</span>
            </button>
            <button type="button" class="flex h-12 w-full items-center gap-3 rounded-2xl border border-[#D7E1E8] bg-white px-4 text-left text-label text-[#1E3240] active:bg-[#FDF2EC]" @click="addStopDelay(stopSheetIdx, 30)">
              <AppIcon name="clock" :size="18" class="text-[#736862]" />延誤 30 分鐘<span class="text-mini text-[#566C7C]">後續行程順延</span>
            </button>
          </template>
          <button type="button" class="flex h-12 w-full items-center gap-3 rounded-2xl border px-4 text-left text-label" :class="delayedStops[stopSheetIdx]?.isLocked ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#385347]' : 'border-[#D7E1E8] bg-white text-[#1E3240]'" @click="toggleStopLock(stopSheetIdx)">
            <AppIcon name="lock" :size="18" class="text-[#736862]" />{{ delayedStops[stopSheetIdx]?.isLocked ? "取消固定時間" : "設為固定時間" }}<span class="text-mini text-[#566C7C]">{{ delayedStops[stopSheetIdx]?.isLocked ? "恢復可順延" : "訂位／航班建議固定" }}</span>
          </button>
          <a v-if="isPlaceholderHotelId(currentDayPlaces[stopSheetIdx].id)" :href="`/planner/${route.params.id}?step=2`" class="flex h-12 w-full items-center gap-3 rounded-2xl border border-[#D7E1E8] bg-[#F4F7F9] px-4 text-left text-label font-medium text-[#1E3240]">
            <AppIcon name="hotel" :size="18" class="text-[#736862]" />填入我的飯店
          </a>
          <a v-else-if="placeMapLink(currentDayPlaces[stopSheetIdx])" :href="placeMapLink(currentDayPlaces[stopSheetIdx])?.url" target="_blank" @click="onPlaceMapClick($event, currentDayPlaces[stopSheetIdx])" rel="noopener noreferrer" class="flex h-12 w-full items-center gap-3 rounded-2xl border border-[#D7E1E8] bg-[#F4F7F9] px-4 text-left text-label font-medium text-[#1E3240]">
            <AppIcon name="compass" :size="18" class="text-[#736862]" />在 {{ placeMapLink(currentDayPlaces[stopSheetIdx])?.label || "地圖" }} 開啟 <ExternalIcon />
          </a>
        </div>
      </div>
    </BottomSheet>

    <BottomSheet
      :open="Boolean(showLogisticsSheet && state)"
      label="登機證與住宿"
      panel-class="overflow-hidden sm:max-w-lg"
      @close="showLogisticsSheet = false"
    >
      <template v-if="state">
        <div class="flex shrink-0 items-center gap-3 px-5 pt-2 pb-3">
          <h2 class="flex-1 text-card font-bold text-[#3D2C24]">登機證與住宿</h2>
          <button type="button" aria-label="關閉" class="btn-icon-md btn-close" @click="showLogisticsSheet = false"><CloseIcon :size="18" /></button>
        </div>
        <div class="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-2" data-scroll-lock-allow>
          <BoardingPassCards
            v-if="state.flight"
            :city-id="state.cityId"
            :flight="state.flight"
            :custom-destination="effectiveDestinationText"
            :start-date="state.startDate"
            :days-count="state.days.length"
            :outbound-airport-name="outboundAirportName"
            :return-airport-name="returnAirportName"
          />
          <div v-if="allHotels.length > 0" class="space-y-2">
            <p class="text-label font-semibold text-[#736862]">住宿</p>
            <div
              v-for="stay in allHotels"
              :key="stay.id"
              class="rounded-xl bg-white border-[1.5px] border-[#DDD3C4] p-3 flex items-center justify-between gap-3 text-desc"
            >
              <div class="min-w-0">
                <p class="font-bold text-[#3D2C24] min-w-0 break-words">{{ stay.place.name }}</p>
                <p class="font-mono-num text-mini text-[#736862]">
                  {{ stayDateLabel(stay.checkInDay) }} 入住 → {{ stayDateLabel(stay.checkOutDay) }} 退房
                </p>
                <p v-if="stay.note" class="text-mini text-[#736862] min-w-0 break-words">{{ stay.note }}</p>
                <div
                  v-if="privateBookings[stay.id]"
                  data-testid="handbook-hotel-booking"
                  class="mt-1.5 space-y-0.5 pl-2 text-[#385347]"
                >
                  <p v-if="hotelBookingSummary(privateBookings[stay.id])" class="min-w-0 break-words">
                    <AppIcon name="lock" :size="12" /> {{ hotelBookingSummary(privateBookings[stay.id]) }}
                  </p>
                  <p
                    v-if="cancelDeadlineStatus(privateBookings[stay.id])"
                    :class="{
                      'text-[#736862]': cancelDeadlineStatus(privateBookings[stay.id])?.tone === 'past',
                      'text-[#B84A27] font-semibold': cancelDeadlineStatus(privateBookings[stay.id])?.tone === 'soon',
                    }"
                  >
                    {{ cancelDeadlineStatus(privateBookings[stay.id])?.text }}
                  </p>
                  <p v-if="privateBookings[stay.id].phone" class="font-mono-num">
                    <AppIcon name="phone" :size="12" class="mr-1" />
                    <a
                      v-if="telHref(privateBookings[stay.id].phone)"
                      :href="telHref(privateBookings[stay.id].phone)"
                      class="underline underline-offset-2"
                    >{{ privateBookings[stay.id].phone }}</a>
                    <span v-else>{{ privateBookings[stay.id].phone }}</span>
                  </p>
                  <p class="text-mini text-[#736862]">只有你和共編的人看得到</p>
                </div>
              </div>
              <a
                v-if="placeMapLink(stay.place)"
                :href="placeMapLink(stay.place)?.url"
                target="_blank"
                @click="onPlaceMapClick($event, stay.place)"
                rel="noopener noreferrer"
                class="btn-line h-9 shrink-0 px-3 text-label"
              >
                {{ placeMapLink(stay.place)?.label || "地圖" }} <ExternalIcon />
              </a>
            </div>
          </div>
        </div>
      </template>
    </BottomSheet>

    <BottomSheet
      :open="Boolean(ticketSheet)"
      label="票券詳情"
      panel-class="sm:max-w-lg"
      @close="ticketSheet = null"
    >
      <div v-if="ticketSheet" class="px-5 pt-2 pb-1">
        <div class="flex items-start gap-3">
          <div class="min-w-0 flex-1">
            <p class="text-mini font-semibold text-[#4A6B5D]">票券詳情</p>
            <h2 class="mt-0.5 text-section font-bold text-[#3D2C24]">{{ ticketSheet.title }}</h2>
          </div>
          <button
            type="button"
            aria-label="關閉"
            class="btn-icon-md btn-close"
            @click="ticketSheet = null"
          ><CloseIcon :size="18" /></button>
        </div>
        <div class="mt-4 space-y-3 text-desc leading-relaxed text-[#54473F]">
          <p>
            <span class="inline-block rounded-full border border-[#5E806C] bg-[#DCEFE0] px-2.5 py-0.5 text-mini font-semibold text-[#3D2C24]">{{ ticketSheet.label }}</span>
          </p>
          <p><span class="font-bold text-[#3D2C24]">狀態：</span>{{ ticketSheet.status }}</p>
          <p v-if="ticketSheet.note">{{ ticketSheet.note }}</p>
          <label v-if="ticketSheet.passId" class="block">
            <span class="mb-1 block text-mini text-[#736862]">我的憑證連結（只存在這台手機）</span>
            <input
              :value="ticketSheet.url || ''"
              type="url"
              placeholder="貼上訂單或憑證連結（選填）"
              class="input input-sm w-full text-body"
              @change="saveMyTicketLink(ticketSheet.passId, ($event.target as HTMLInputElement).value)"
            />
          </label>
          <a
            v-if="ticketSheet.url"
            :href="ticketSheet.url"
            target="_blank"
            rel="noopener noreferrer"
            class="btn-ink doodle-press h-10 px-5 text-label"
          >
            開啟票券憑證 <ExternalIcon />
          </a>
        </div>
      </div>
    </BottomSheet>

    <!-- 共用「分享與匯出」BottomSheet（PNG 圖片／LINE 文字／Excel／A4 列印） -->
    <TripExportModal
      v-if="state"
      :open="showExportModal"
      :state="state"
      :city-label="cityLabel"
      :initial-theme="handbookTheme"
      :initial-season-style="seasonStyle"
      :handbook-url="cloudHandbookUrl"
      @update:theme="setHandbookTheme"
      @update:season-style="setSeasonStyle"
      @close="showExportModal = false"
    />
  </div>
</template>


<style scoped>
/* 各風格只換外觀層（底紋、框線、陰影、字體），版面與功能共用；有框線的卡片才加風格框 */
/* 新 5 款主打風格外觀層 */
/* 極簡細線：暖白紙底、炭棕極細線、無陰影留白 */
.handbook-theme-editorial-line {
  background: #faf8f3;
}
.handbook-theme-editorial-line :deep(main > section[class*="rounded-2xl"][class*="border"]),
.handbook-theme-editorial-line :deep(main section > div[class*="rounded-2xl"][class*="border"]),
.handbook-theme-editorial-line :deep(main section > article[class*="rounded-2xl"][class*="border"]) {
  border-color: rgba(61, 44, 36, 0.2);
  box-shadow: none;
  background-color: rgba(255, 255, 255, 0.72);
}
.handbook-theme-editorial-line :deep(.sticky) {
  background-color: rgb(250 248 243 / 0.96);
}

/* Q版文創：粗圓深炭褐框＋硬陰影＋明信片暖白紙 */
.handbook-theme-kawaii-craft {
  background: #fffdf7;
}
.handbook-theme-kawaii-craft :deep(main > section[class*="rounded-2xl"][class*="border"]),
.handbook-theme-kawaii-craft :deep(main section > div[class*="rounded-2xl"][class*="border"]),
.handbook-theme-kawaii-craft :deep(main section > article[class*="rounded-2xl"][class*="border"]) {
  border-color: #3d2c24;
  border-width: 2px;
  box-shadow: 3px 3px 0 #3d2c24;
}
.handbook-theme-kawaii-craft :deep(.sticky) {
  background-color: rgb(255 253 247 / 0.96);
}

/* 立體剪紙：燕麥色紙底、無粗框線、自然微陰影 */
.handbook-theme-papercut {
  background: #f3efe6;
}
.handbook-theme-papercut :deep(main > section[class*="rounded-2xl"][class*="border"]),
.handbook-theme-papercut :deep(main section > div[class*="rounded-2xl"][class*="border"]),
.handbook-theme-papercut :deep(main section > article[class*="rounded-2xl"][class*="border"]) {
  border-color: rgba(47, 53, 48, 0.14);
  box-shadow: 0 3px 10px rgba(47, 53, 48, 0.08);
}
.handbook-theme-papercut :deep(.sticky) {
  background-color: rgb(243 239 230 / 0.96);
}

/* 登機票根：航站淺藍灰底、航空深藍細框 */
.handbook-theme-boarding-pass {
  background: #dde4ec;
}
.handbook-theme-boarding-pass :deep(main > section[class*="rounded-2xl"][class*="border"]),
.handbook-theme-boarding-pass :deep(main section > div[class*="rounded-2xl"][class*="border"]),
.handbook-theme-boarding-pass :deep(main section > article[class*="rounded-2xl"][class*="border"]) {
  border-color: rgba(20, 46, 76, 0.22);
  box-shadow: 0 3px 10px rgba(20, 46, 76, 0.08);
}
.handbook-theme-boarding-pass :deep(.sticky) {
  background-color: rgb(221 228 236 / 0.96);
}

/* 電影劇照：深色護眼午夜底、琥珀金細框與亮字 */
.handbook-theme-cinema {
  background: #111113;
  color: #f5f2eb;
}
.handbook-theme-cinema :deep(main > section[class*="rounded-2xl"][class*="border"]),
.handbook-theme-cinema :deep(main section > div[class*="rounded-2xl"][class*="border"]),
.handbook-theme-cinema :deep(main section > article[class*="rounded-2xl"][class*="border"]) {
  background-color: #1d1c20 !important;
  border-color: rgba(229, 154, 75, 0.3) !important;
  color: #f5f2eb !important;
}
.handbook-theme-cinema :deep(.text-\[\#1E3240\]),
.handbook-theme-cinema :deep(.text-\[\#3D2C24\]),
.handbook-theme-cinema :deep(.text-\[\#5C4A3D\]) {
  color: #f5f2eb !important;
}
.handbook-theme-cinema :deep(.text-\[\#566C7C\]),
.handbook-theme-cinema :deep(.text-\[\#736862\]),
.handbook-theme-cinema :deep(.text-\[\#8FA4B3\]) {
  color: #b4ada2 !important;
}
.handbook-theme-cinema :deep(.bg-\[\#FAF8F3\]),
.handbook-theme-cinema :deep(.bg-\[\#E6EEF3\]),
.handbook-theme-cinema :deep(.bg-white),
.handbook-theme-cinema :deep(.bg-\[\#F5EFE6\]),
.handbook-theme-cinema :deep(.bg-\[\#F2EFE9\]),
.handbook-theme-cinema :deep(.bg-\[\#EDE6DA\]),
.handbook-theme-cinema :deep(.bg-\[\#F4F7F9\]),
.handbook-theme-cinema :deep(.bg-\[\#EEF3F6\]),
.handbook-theme-cinema :deep(.bg-\[\#E3ECE6\]) {
  background-color: #27262d !important;
  border-color: rgba(255, 255, 255, 0.16) !important;
  color: #f0ebe2 !important;
}
.handbook-theme-cinema :deep(.bg-\[\#FBF3E4\]\/80) {
  background-color: #111113 !important;
  color: #d6cfc4 !important;
}
.handbook-theme-cinema :deep(.bg-\[\#FBF6EC\]) {
  background-color: #26232a !important;
  border: 1px solid rgba(229, 154, 75, 0.24) !important;
  color: #e2dcd2 !important;
}
.handbook-theme-cinema :deep(.bg-\[\#FBF6EC\] .text-\[\#1E3240\]) {
  color: #f2c27d !important;
}
.handbook-theme-cinema :deep(.bg-\[\#FDF2EC\]) {
  background-color: rgba(184, 74, 39, 0.22) !important;
  border-color: rgba(242, 164, 111, 0.45) !important;
  color: #ffd8be !important;
}
.handbook-theme-cinema :deep(.text-\[\#385347\]),
.handbook-theme-cinema :deep(.text-\[\#4A6B5D\]) {
  color: #cde8d5 !important;
}
.handbook-theme-cinema :deep(.bg-\[\#DCEFE0\]) {
  background-color: rgba(94, 128, 108, 0.28) !important;
  color: #cde8d5 !important;
}
.handbook-theme-cinema :deep(.text-\[\#B85D3B\]),
.handbook-theme-cinema :deep(.text-\[\#B84A27\]),
.handbook-theme-cinema :deep(.text-\[\#9A3E20\]) {
  color: #f2a46f !important;
}
.handbook-theme-cinema :deep(.border-\[\#F0F4F7\]),
.handbook-theme-cinema :deep(.border-\[\#D7E1E8\]),
.handbook-theme-cinema :deep(.border-\[\#C9D6DF\]),
.handbook-theme-cinema :deep(.border-\[\#DDD3C4\]) {
  border-color: rgba(255, 255, 255, 0.14) !important;
}
.handbook-theme-cinema :deep(.bg-\[\#1E3240\]) {
  background-color: #e59a4b !important;
  color: #111113 !important;
}
.handbook-theme-cinema :deep(.sticky) {
  background-color: rgb(17 17 19 / 0.96) !important;
}

/* 四季限定（8 款繪本風格共用）：整頁統一暖米紙底 #F9F6EF，不殘留原本主打風格底色 */
.handbook-theme-season {
  background: #f9f6ef;
  color: #3d2c24;
}
.handbook-theme-season :deep(main > section[class*="rounded-2xl"][class*="border"]),
.handbook-theme-season :deep(main section > div[class*="rounded-2xl"][class*="border"]),
.handbook-theme-season :deep(main section > article[class*="rounded-2xl"][class*="border"]) {
  background-color: #ffffff;
  border-color: rgba(61, 44, 36, 0.16);
  box-shadow: 0 2px 8px rgba(61, 44, 36, 0.05);
}
.handbook-theme-season :deep(.sticky) {
  background-color: rgb(249 246 239 / 0.96);
}
.season-head-storybook {
  background: #f9f6ef;
}
@media (prefers-reduced-motion: reduce) {
  .handbook-theme :deep(*) {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
