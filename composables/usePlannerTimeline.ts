import {
  computed,
  getCurrentInstance,
  onBeforeUnmount,
  onMounted,
  ref,
  type Ref,
} from "vue";
import type { Place, PlannerState } from "~/types/travel";
import { inferDestinationText } from "~/utils/destination";
import {
  airportWaitSummary,
  computeDayTimeline,
  formatDurationZh,
  isAirportPlace,
  segmentTimeAccounting,
  tripDayDateString,
} from "~/utils/routeMath";
import {
  buildBaseStopsFromTimeline,
  computeDelayedSchedule,
  getDestinationNow,
} from "~/utils/scheduleDelay";

type PlannerDay = PlannerState["days"][number];

/** 實際目的地文字：customDestination 沒填的匯入行程從標題／站點／飯店推斷 */
export function destinationTextFor(state: PlannerState): string | undefined {
  return inferDestinationText({
    customDestination: state.customDestination,
    title: state.title,
    placeHints: [
      ...(state.customPlaces || []).flatMap((pl) => [pl.country, pl.cityName, pl.name]),
      ...(state.hotels || []).map((h) => h.place.name),
      state.hotel?.name,
    ],
  });
}

// 目的地當地時間：每 30 秒刷新；判斷目前這一天是不是當地的今天（即時路況警告只在當天成立）
export function useDestinationClock(options: {
  state: Ref<PlannerState>;
  currentDay: Ref<PlannerDay | undefined>;
  /** 測試用：目前時間 */
  now?: () => Date;
  refreshMs?: number;
}) {
  const { state, currentDay } = options;
  const now = options.now || (() => new Date());
  const tick = ref(0);

  if (getCurrentInstance()) {
    let timer: ReturnType<typeof setInterval> | null = null;
    onMounted(() => {
      if (import.meta.client) {
        timer = setInterval(() => {
          tick.value++;
        }, options.refreshMs ?? 30000);
      }
    });
    onBeforeUnmount(() => {
      if (timer) clearInterval(timer);
    });
  }

  // 避免紐西蘭行程因 cityId 預設釜山而顯示韓國時區
  const effectiveDestinationText = computed(() => destinationTextFor(state.value));

  const destinationNow = computed(() => {
    // 依賴 tick 讓當地時間定時刷新；
    // 自訂目的地（例如紐西蘭）用解析出的 IANA 時區，絕不沿用釜山 UTC+9
    void tick.value;
    return getDestinationNow(state.value.cityId, now(), effectiveDestinationText.value);
  });

  // 沒填出發日期 → 無法證明是今天，一律不跳即時路況警告。
  const isCurrentDayToday = computed(() => {
    const dayDate = tripDayDateString(state.value.startDate, currentDay.value?.dayNumber || 1);
    return Boolean(dayDate) && dayDate === destinationNow.value.dateStr;
  });

  /** 測試用：手動刷新當地時間 */
  function refresh() {
    tick.value++;
  }

  return { effectiveDestinationText, destinationNow, isCurrentDayToday, refresh };
}

// 當日時間表：逐站開始／結束、固定行程鎖定後的實際時間、回程機場等待與站間時間帳
export function usePlannerTimeline(options: {
  state: Ref<PlannerState>;
  currentDay: Ref<PlannerDay | undefined>;
  currentDayPlaces: Ref<Place[]>;
  lockedStopIndices: Ref<number[]>;
  getSegmentBetween: (
    index: number,
  ) => { minutes: number; distanceKm: number; liveProvider?: string } | null;
}) {
  const { state, currentDay, currentDayPlaces, lockedStopIndices } = options;

  const currentDayTimeline = computed(() =>
    computeDayTimeline(
      currentDayPlaces.value,
      currentDay.value?.dayNumber || 1,
      currentDay.value?.transportMode || state.value.transportMode,
      state.value.flight,
      currentDay.value?.stayOverrides,
      currentDay.value?.startTime,
      currentDay.value?.stopStartOverrides,
      currentDay.value?.segmentOverrides,
    ),
  );

  // 套上固定行程鎖定後的實際時間（鎖定站維持原訂、前站超時會標衝突）
  const delayedStops = computed(() => {
    const baseStops = buildBaseStopsFromTimeline(
      currentDayPlaces.value,
      currentDayTimeline.value,
      currentDay.value?.transportMode || state.value.transportMode,
      currentDay.value?.segmentOverrides,
    );
    return computeDelayedSchedule(baseStops, new Set(lockedStopIndices.value), {});
  });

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

  // 站間時間帳（預設畫面就要交代清楚，不藏在調整面板裡）：
  // 上下站卡片已寫了離開／抵達時間，連接線不重複那兩個時間；
  // 主線只寫「方式 · 移動分鐘」，這裡只補主線沒寫的差額：
  // 有空檔就明寫空檔幾分鐘（移動＋空檔＝離開到抵達），移動比可用時間長就明寫會晚到。
  function getSegmentAccounting(index: number) {
    const seg = options.getSegmentBetween(index);
    const depart = delayedStops.value[index]?.actualEndMin;
    const arrive = delayedStops.value[index + 1]?.actualStartMin;
    if (!seg || typeof depart !== "number" || typeof arrive !== "number") {
      return null;
    }
    const { gapMinutes, overlapMinutes } = segmentTimeAccounting(depart, arrive, seg.minutes);
    const distanceText = seg.liveProvider
      ? `路程 ${seg.distanceKm.toFixed(1)} 公里（即時路況）`
      : `路程約 ${seg.distanceKm.toFixed(1)} 公里`;
    let suffix = "";
    // 沒指定時間的站沒有「晚到」可言：顯示分鐘（即時路況）比時間軸估算長時，
    // 後面整串本來就會順延，不能嚇使用者。只有下一站有指定時間才講晚到。
    const nextHasFixedTime = Boolean(currentDay.value?.stopStartOverrides?.[index + 1]);
    if (overlapMinutes > 0 && nextHasFixedTime) {
      suffix = ` · 趕不上指定時間，會晚 ${formatDurationZh(overlapMinutes)}`;
    } else if (gapMinutes > 0) {
      suffix = ` · 空出 ${formatDurationZh(gapMinutes)}`;
    }
    return { gapMinutes, overlapMinutes, suffix, distanceText };
  }

  return { currentDayTimeline, delayedStops, lastAirportWait, getSegmentAccounting };
}
