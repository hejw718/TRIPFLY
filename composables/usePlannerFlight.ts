import { computed, ref, type Ref } from "vue";
import { getPlacesByCity } from "~/data/places";
import type { Place, PlannerState } from "~/types/travel";
import { flightEventsForDay } from "~/utils/flightTimeline";
import { evaluateDayFlightWindow, isAirportPlace } from "~/utils/routeMath";

type PlannerDay = PlannerState["days"][number];

// 航班、租車與回程機場：編輯器開關、清除確認、當日航班時間窗檢核、
// 時間軸上的去／回程航班事件，以及最後一天一鍵補回機場（行程編輯頁用）
export function usePlannerFlight(options: {
  state: Ref<PlannerState>;
  currentDay: Ref<PlannerDay | undefined>;
  currentDayPlaces: Ref<Place[]>;
  activeDayIndex: Ref<number>;
  isReadonly: Ref<boolean>;
  currentCityLabel: Ref<string>;
  askConfirm: (title: string, message: string, confirmLabel: string, action: () => void) => void;
  pushUndoSnapshot: () => void;
  clonePlaceAsIndependentStop: (basePlace: Place) => Place;
  clearStopMetadataAt: (day: PlannerDay, idx: number) => void;
}) {
  const {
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
  } = options;

  // 切換編輯哪一項行前預訂資訊（機票 / 租車；住宿見 usePlannerHotels）
  const showFlightEditor = ref(false);
  const showCarEditor = ref(false);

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

  // 取得目前城市機場，方便於最後一天一鍵補回返程機場；
  // 自訂目的地沒有內建機場，回傳 null，絕不補回釜山金海機場
  const cityAirportPlace = computed(() => {
    if (state.value.customDestination?.trim()) return undefined;
    return getPlacesByCity(state.value.cityId).find((p) => isAirportPlace(p));
  });

  const isLastDayMissingAirport = computed(() => {
    // 當地路線（一日遊、Pass 路線）不搭機，不提醒補回程機場
    if (state.value.tripKind === "local") return false;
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

  // 航班併入當日時間序：第 1 天去程在站點之前、最後一天回程在站點之後，
  // 不編號、不算站數，也不跟機場站重複（機場站是入境／等飛機，航班是飛行本身）
  const currentFlightEvents = computed(() =>
    flightEventsForDay(
      state.value.flight,
      currentDay.value?.dayNumber || 1,
      state.value.days.length,
      currentCityLabel.value,
      // 自己設了出發時間就不寫出關緩衝（時間軸也不會自動加）
      currentDay.value?.startTime ? undefined : currentDayPlaces.value[0],
    ),
  );
  const outboundFlightEvent = computed(() =>
    currentFlightEvents.value.find((e) => e.kind === "outbound"),
  );
  const returnFlightEvent = computed(() =>
    currentFlightEvents.value.find((e) => e.kind === "return"),
  );

  return {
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
  };
}
