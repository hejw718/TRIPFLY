import { computed, ref, type Ref } from "vue";
import type { Place, PlannerState } from "~/types/travel";
import {
  countSwappableStops,
  findEmptiestOtherDay,
  findRainSwapTargets,
  findSlimCandidates,
  nearbyUnusedPlaces,
  planRainSwap,
  planSwapBatch,
  slimMoveInsertAt,
} from "~/utils/adjustDay";
import {
  canSwapDayContents,
  dayContentHasBookings,
  moveStopBetweenDays,
  swapDayContents,
  swapDismissedRouteSigs,
  swapLockedIndices,
} from "~/utils/dayEdits";
import { isPlaceholderHotelId } from "~/data/sampleHotels";
import { dayTitleBody } from "~/utils/autoDayTitle";
import type { StopLockSnapshot } from "~/composables/usePlannerStopLocks";
import { isTransportHubPlace } from "~/utils/farStop";
import { formatTripDayDate, isAirportPlace } from "~/utils/routeMath";

type PlannerDay = PlannerState["days"][number];

// ── 調整今日選單：瘦身（拿掉／移到別天）、換一批、雨天換室內 ──
// 計算規則見 utils/adjustDay.ts；這裡負責套用到行程：先存復原點、
// 重映逐站資料（名稱／備註／停留／指定時間／票券／交通段／鎖定）、關選單、跳提示。
export function usePlannerAdjustDay(options: {
  state: Ref<PlannerState>;
  currentDay: Ref<PlannerDay | undefined>;
  currentDayPlaces: Ref<Place[]>;
  delayedStops: Ref<Array<{ actualStartMin: number; actualEndMin: number }>>;
  isReadonly: Ref<boolean>;
  isHotelNode: (place: Place) => boolean;
  placePool: () => Place[];
  resolvePlaceById: (id: string) => Place | undefined;
  getStopStayMinutes: (idx: number) => number;
  pushUndoSnapshot: () => void;
  remapDayIndexMaps: (day: PlannerDay, newOrderOldIndices: number[]) => void;
  remapStopLocks: (newOrderOldIndices: number[]) => void;
  remapStoredStopLocks: (dayNumber: number, newOrderOldIndices: number[]) => void;
  showActionToast: (message: string, canUndo?: boolean) => void;
  captureStopLocks: () => StopLockSnapshot;
  restoreStopLocks: (snapshot: StopLockSnapshot) => void;
}) {
  const {
    state,
    currentDay,
    currentDayPlaces,
    delayedStops,
    isReadonly,
    isHotelNode,
    placePool,
    resolvePlaceById,
    pushUndoSnapshot,
    remapDayIndexMaps,
    showActionToast,
  } = options;

  const showAdjustDaySheet = ref(false);

  function isBaseStop(place: Place) {
    return isAirportPlace(place) || isHotelNode(place) || isTransportHubPlace(place);
  }
  const fixedStarts = () => currentDay.value?.stopStartOverrides || {};

  const dayEndMin = computed(() => {
    const stops = delayedStops.value;
    return stops.length ? stops[stops.length - 1].actualEndMin : 0;
  });
  const dayOverfull = computed(() => dayEndMin.value >= 23 * 60 + 30);

  const slimCandidates = computed(() =>
    findSlimCandidates({
      places: currentDayPlaces.value,
      fixedStarts: fixedStarts(),
      stayMinutes: options.getStopStayMinutes,
      mode: currentDay.value?.transportMode || state.value.transportMode,
      dayEndMin: dayEndMin.value,
      isBaseStop,
    }),
  );

  const emptiestOtherDay = computed(() =>
    findEmptiestOtherDay(state.value.days, currentDay.value?.dayNumber),
  );

  function finish(message: string, canUndo = true) {
    showAdjustDaySheet.value = false;
    showActionToast(message, canUndo);
  }

  function applySlimRemove(idx: number) {
    if (isReadonly.value || !currentDay.value) return;
    pushUndoSnapshot();
    const oldLen = currentDay.value.placeIds.length;
    currentDay.value.placeIds.splice(idx, 1);
    remapDayIndexMaps(
      currentDay.value,
      Array.from({ length: oldLen }, (_, i) => i).filter((i) => i !== idx),
    );
    finish("已更新今日行程");
  }

  function applySlimMove(idx: number) {
    if (isReadonly.value || !currentDay.value || !emptiestOtherDay.value) return;
    const target = state.value.days.find((d) => d.dayNumber === emptiestOtherDay.value!.dayNumber);
    if (!target) return;
    pushUndoSnapshot();
    const targetPlaces = target.placeIds.map((id) => resolvePlaceById(id)).filter(Boolean) as Place[];
    const insertAt = slimMoveInsertAt(target.placeIds.length, targetPlaces, isBaseStop);
    // 兩天的逐站資料都要重新對位：今天後面的站往前一格，目標天插入點之後往後一格
    const moved = moveStopBetweenDays(currentDay.value, idx, target, insertAt);
    if (!moved) return;
    options.remapStopLocks(moved.fromOrder);
    options.remapStoredStopLocks(target.dayNumber, moved.toOrder);
    finish(`已更新今日行程，移到 D${target.dayNumber}`);
  }

  const swapBatchCount = computed(() =>
    countSwappableStops(currentDayPlaces.value, fixedStarts(), isBaseStop),
  );

  function usedPlaceIds() {
    return new Set(state.value.days.flatMap((d) => d.placeIds));
  }

  // 換一批：保留起終點與指定時間的站，其餘換成同城市還沒排、離今天中心近的景點
  function applySwapBatch() {
    if (isReadonly.value || !currentDay.value || swapBatchCount.value === 0) return;
    const places = currentDayPlaces.value;
    const pool = nearbyUnusedPlaces({
      pool: placePool(),
      dayPlaces: places,
      usedIds: usedPlaceIds(),
      isBaseStop,
    });
    if (!pool.length) {
      showActionToast("這個城市沒有其他還沒排過的景點可以換了");
      return;
    }
    pushUndoSnapshot();
    const { slots, dropped } = planSwapBatch({
      placeIds: currentDay.value.placeIds,
      places,
      fixedStarts: fixedStarts(),
      replacements: pool,
      resolvePlace: resolvePlaceById,
      mode: currentDay.value?.transportMode || state.value.transportMode,
      dayNumber: currentDay.value.dayNumber,
      flight: state.value.flight,
      startMin: delayedStops.value[0]?.actualStartMin ?? 9 * 60 + 30,
      isBaseStop,
    });
    // 排序、減站都搬動整個 slot，最後一次把備註、票券、停留、指定時間、
    // 交通段、鎖定跟著搬，換掉的站不留舊資料。
    currentDay.value.placeIds = slots.map((slot) => slot.id);
    remapDayIndexMaps(currentDay.value, slots.map((slot) => slot.oldIdx));
    finish(dropped ? `已更新今日行程，自動少排 ${dropped} 站避免爆表` : "已更新今日行程");
  }

  // 下雨天換室內：把今天戶外景點換成同區雨天室內站，餐食與鎖定站保留，可復原
  const rainSwapTargets = computed(() =>
    findRainSwapTargets(currentDayPlaces.value, fixedStarts(), isBaseStop),
  );

  function applyRainSwap() {
    if (isReadonly.value || !currentDay.value) return;
    const places = currentDayPlaces.value;
    const indoorPool = nearbyUnusedPlaces({
      pool: placePool(),
      dayPlaces: places,
      usedIds: usedPlaceIds(),
      isBaseStop,
      filter: (p) => (p.tags || []).includes("雨天室內"),
    });
    if (!indoorPool.length) {
      showActionToast("這個城市還沒有標好雨天室內的景點可以換");
      return;
    }
    pushUndoSnapshot();
    // 換掉的位置 oldIdx 記 -1：舊景點的備註、票券、停留、前後交通段不留給新景點
    const dateInfo = formatTripDayDate(state.value.startDate, currentDay.value.dayNumber);
    const { slots, swapped } = planRainSwap({
      placeIds: currentDay.value.placeIds,
      places,
      fixedStarts: fixedStarts(),
      indoorPool,
      isBaseStop,
      slotTimes: delayedStops.value.map((s) => ({ startMin: s.actualStartMin, endMin: s.actualEndMin })),
      month: dateInfo?.month,
      weekdayChar: dateInfo?.weekdayChar,
    });
    currentDay.value.placeIds = slots.map((slot) => slot.id);
    if (swapped) remapDayIndexMaps(currentDay.value, slots.map((slot) => slot.oldIdx));
    finish(
      swapped ? `已換成 ${swapped} 個室內景點，餐食保留不變` : "今天已經都是室內站了",
      swapped > 0,
    );
  }

  // ── 整天對調：頭尾固定站（機場、住宿）留在原位，中間行程內容整段交換（規則見 utils/dayEdits.ts） ──
  // 同一間住宿每天的站 id 可能不同（載入時複製成各自的站），用名稱＋座標認是不是同一間
  function baseKey(id: string): string | null {
    const place = resolvePlaceById(id);
    if (!place) return isPlaceholderHotelId(id) ? id : null;
    if (!isAirportPlace(place) && !isHotelNode(place) && !isPlaceholderHotelId(id)) return null;
    return `${place.name}|${place.lat.toFixed(4)}|${place.lng.toFixed(4)}`;
  }

  const daySwapTargets = computed(() => {
    const day = currentDay.value;
    if (!day || isReadonly.value) return [];
    return state.value.days
      .filter((d) => canSwapDayContents(day, d, baseKey))
      .map((d) => ({
        dayNumber: d.dayNumber,
        // 「第 3 天」這種預設標題只是重複天數，按鈕上不顯示
        title: dayTitleBody(d.title),
      }));
  });

  function applyDaySwap(dayNumber: number) {
    const a = currentDay.value;
    const b = state.value.days.find((d) => d.dayNumber === dayNumber);
    if (isReadonly.value || !a || !b || !canSwapDayContents(a, b, baseKey)) return;
    pushUndoSnapshot();
    const hasBookings = dayContentHasBookings(a, baseKey) || dayContentHasBookings(b, baseKey);
    const sig = (d: PlannerDay) => `d${d.dayNumber}:${d.placeIds.join(">")}`;
    const before = { a: sig(a), b: sig(b) };
    const locks = options.captureStopLocks();
    const sources = swapDayContents(a, b, baseKey);
    if (!sources) return;
    const moved = swapLockedIndices(locks[a.dayNumber] || [], locks[b.dayNumber] || [], sources);
    options.restoreStopLocks({ ...locks, [a.dayNumber]: moved.a, [b.dayNumber]: moved.b });
    state.value.dismissedRouteDays = swapDismissedRouteSigs(state.value.dismissedRouteDays, before, { a: sig(a), b: sig(b) });
    finish(
      hasBookings
        ? `已把 D${a.dayNumber} 和 D${b.dayNumber} 對調・有已購票或預約的站，記得改日期`
        : `已把 D${a.dayNumber} 和 D${b.dayNumber} 對調`,
    );
  }

  return {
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
  };
}
