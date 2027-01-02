import { hotelDayNumbers, replaceHotelPlaceholdersOnDay } from "~/utils/dayEdits";
import { computed, ref, watch, type Ref } from "vue";
import { isPlaceholderHotelId, isPlaceholderHotelPlace } from "~/data/sampleHotels";
import type { HotelStayItem, Place, PlannerState } from "~/types/travel";
import { isHotelPlace as isHotelLikePlace } from "~/utils/routeMath";

type PlannerDay = PlannerState["days"][number];

/** 站點是不是住宿：通用規則（id／分類／標籤／名稱＋過夜停留，見 routeMath），
 * 再加上行程登記為飯店的站點 */
export function isTripHotelPlace(place: Place, state: Pick<PlannerState, "hotel" | "hotels">): boolean {
  if (isHotelLikePlace(place)) return true;
  if (state.hotel?.id === place.id) return true;
  return Boolean(state.hotels?.some((h) => h.place.id === place.id));
}

/** 時間軸上這一站是不是 Step 2 登記的某間飯店（用住宿 id 或飯店站點 id 都認得） */
export function findStayForPlace(stays: HotelStayItem[], placeId: string): HotelStayItem | undefined {
  return stays.find((h) => h.id === placeId || h.place.id === placeId);
}

/**
 * 飯店改名同步回 Step 2 後，清掉各天這間飯店以前單獨改過的站名，
 * 不然那幾天的舊名字會蓋掉新名字（整趟同一間、或同一間住好幾晚都適用）。
 */
export function clearStayNameOverrides(days: PlannerDay[], placeIds: Iterable<string>): void {
  const ids = new Set(placeIds);
  for (const d of days) {
    const overrides = d.stopNameOverrides;
    if (!overrides) continue;
    d.placeIds.forEach((id, i) => {
      if (ids.has(id)) delete overrides[i];
    });
    if (Object.keys(overrides).length === 0) d.stopNameOverrides = undefined;
  }
}

const normHotelName = (name: string) => name.replace(/\s+/g, "").toLowerCase();

/**
 * 飯店改名後，名稱跟改名前一樣、但不是同一個站點的其他住宿（舊行程的 A→B→A 存成兩間）。
 * 可能是同品牌不同分店，所以只拿來問使用者，不自動改。
 */
export function sameNameOtherStays(
  stays: HotelStayItem[],
  placeId: string,
  fromName: string,
  toName: string,
): HotelStayItem[] {
  if (!fromName.trim() || normHotelName(fromName) === normHotelName(toName)) return [];
  const seen = new Set<string>();
  return stays.filter((h) => {
    if (h.place.id === placeId || seen.has(h.place.id)) return false;
    if (normHotelName(h.place.name) !== normHotelName(fromName)) return false;
    seen.add(h.place.id);
    return true;
  });
}

// 住宿：多間飯店清單（相容舊版單一 hotel 欄位）、今晚下榻、新增／移除飯店、
// 範例佔位飯店替換（行程編輯頁用）
export function usePlannerHotels(options: {
  state: Ref<PlannerState>;
  currentDay: Ref<PlannerDay | undefined>;
  isReadonly: Ref<boolean>;
  askConfirm: (title: string, message: string, confirmLabel: string, action: () => void) => void;
  now?: () => number;
}) {
  const { state, currentDay, isReadonly, askConfirm } = options;
  const now = options.now || Date.now;

  const showHotelEditor = ref(false);

  // 整合多間飯店清單（自動相容舊版單一 hotel 欄位）
  const allHotels = computed<HotelStayItem[]>(() => {
    // 佔位住宿不算已填飯店，總覽顯示「尚未填寫住宿」
    if (state.value.hotels && state.value.hotels.length > 0) {
      return state.value.hotels.filter((h) => !isPlaceholderHotelId(h.place.id));
    }
    if (state.value.hotel && !isPlaceholderHotelId(state.value.hotel.id)) {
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

  // 新增多間飯店時的暫存天數與備註。
  // 還沒有飯店時，第一間預設住滿整趟（最後一天退房）：最常見的是整趟住同一間，
  // 預設只住一晚會讓後面幾晚沒有住宿、路線還用車站估算。
  const fullStayCheckOut = () => Math.max(2, state.value.days.length);
  const newHotelCheckInDay = ref(1);
  const newHotelCheckOutDay = ref(fullStayCheckOut());
  const newHotelNote = ref("");
  watch(
    () => [state.value.days.length, allHotels.value.length] as const,
    ([, hotelCount]) => {
      if (hotelCount > 0) return;
      newHotelCheckInDay.value = 1;
      newHotelCheckOutDay.value = fullStayCheckOut();
    },
  );

  // 住宿佔位卡：每天同一個 id，載入時重複的會被換成獨立複本（stop-xxx），只看 id 會漏掉後面幾天
  function isPlaceholderNode(id: string): boolean {
    if (isPlaceholderHotelId(id)) return true;
    return isPlaceholderHotelPlace(state.value.customPlaces?.find((p) => p.id === id));
  }

  // 依目前切換的天數，找出「今晚下榻」的飯店
  const tonightHotel = computed<HotelStayItem | undefined>(() => {
    const d = currentDay.value?.dayNumber || 1;
    // 只認區間涵蓋當晚的住宿，不 fallback 第一間（移動到下一城市後
    // 不能還顯示上一城市的飯店）
    return allHotels.value.find((h) => d >= h.checkInDay && d < h.checkOutDay);
  });

  const showPlaceholderHotelSheet = ref(false);
  const applyHotelAllDays = ref(true);

  function openPlaceholderHotelSheet() {
    if (isReadonly.value) return;
    applyHotelAllDays.value = true;
    showPlaceholderHotelSheet.value = true;
  }

  function removePlaceholderFromCurrentDay() {
    if (isReadonly.value || !currentDay.value) return;
    currentDay.value.placeIds = currentDay.value.placeIds.filter((id) => !isPlaceholderNode(id));
    showPlaceholderHotelSheet.value = false;
  }

  // 截圖匯入一次加好幾間，同一毫秒產生的 id 會撞，撞到就加序號
  function uniqueHotelId(base: string) {
    const taken = new Set([...(state.value.hotels || []).map((h) => h.id), ...(state.value.customPlaces || []).map((p) => p.id)]);
    let id = base;
    for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
    return id;
  }

  /** 加一間住宿；回傳新住宿的 id（截圖匯入要用它存訂房資料），唯讀回 undefined */
  function setTripHotel(place: Place): string | undefined {
    if (isReadonly.value) return undefined;
    if (!Array.isArray(state.value.hotels)) {
      state.value.hotels = [...allHotels.value];
    }
    const hotelPlace: Place = {
      ...place,
      id: uniqueHotelId(`hotel-${state.value.cityId}-${now().toString(36)}`),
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
    // 填了真飯店就替換佔位卡：套用全部天數（預設）或只換目前這天
    // 只換這間飯店住的那幾天的佔位卡；交接日退房只換開頭、非第 1 天入住只換後面，
    // 才不會讓頭尾飯店吃掉中途城市那一晚或那一天早上的佔位卡。
    const stayDays = new Set(hotelDayNumbers(state.value.days.map((d) => d.dayNumber), checkIn, checkOut));
    const daysToReplace = applyHotelAllDays.value
      ? state.value.days.filter((d) => stayDays.has(d.dayNumber))
      : currentDay.value
        ? [currentDay.value]
        : [];
    for (const day of daysToReplace) {
      day.placeIds = applyHotelAllDays.value
        ? replaceHotelPlaceholdersOnDay(day.placeIds, day.dayNumber, checkIn, checkOut, isPlaceholderNode, hotelPlace.id)
        : day.placeIds.map((id) => (isPlaceholderNode(id) ? hotelPlace.id : id));
    }
    if (state.value.customPlaces) {
      // 佔位卡（含各天的複本）都換掉後就用不到了；只換目前這天時別的天還在用，要留著
      const stillUsed = new Set(state.value.days.flatMap((d) => d.placeIds));
      state.value.customPlaces = state.value.customPlaces.filter((cp) => !isPlaceholderHotelPlace(cp) || stillUsed.has(cp.id));
      if (!state.value.customPlaces.some((cp) => cp.id === hotelPlace.id)) {
        state.value.customPlaces.push(hotelPlace);
      }
    }
    showPlaceholderHotelSheet.value = false;
    state.value.hotel = undefined;
    state.value.hotelNote = undefined;
    newHotelNote.value = "";
    newHotelCheckInDay.value = Math.min(state.value.days.length, checkOut);
    newHotelCheckOutDay.value = Math.min(state.value.days.length + 1, checkOut + 1);
    showHotelEditor.value = false;
    return hotelPlace.id;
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
    // 這間的訂房私人資料一起拿掉，不留孤兒資料
    const bookings = state.value.privateNotes?.hotelBookings;
    if (bookings && stayId in bookings) {
      const { [stayId]: _removed, ...restBookings } = bookings;
      const { hotelBookings: _old, ...rest } = state.value.privateNotes || {};
      state.value.privateNotes = {
        ...rest,
        ...(Object.keys(restBookings).length ? { hotelBookings: restBookings } : {}),
        updatedAt: new Date().toISOString(),
      };
    }
  }

  function updateHotelStay(
    stayId: string,
    patch: {
      name?: string;
      address?: string;
      lat?: number;
      lng?: number;
      checkInDay?: number;
      checkOutDay?: number;
      note?: string;
    },
  ) {
    if (isReadonly.value) return;
    if (!Array.isArray(state.value.hotels) || state.value.hotels.length === 0) {
      if (state.value.hotel && state.value.hotel.id === stayId) {
        state.value.hotels = [...allHotels.value];
        state.value.hotel = undefined;
        state.value.hotelNote = undefined;
      } else {
        return;
      }
    }
    const target = state.value.hotels.find((h) => h.id === stayId);
    if (!target) return;

    const nextName = patch.name?.trim() || target.place.name;
    const nextAddress = patch.address !== undefined ? patch.address.trim() || undefined : target.place.address;
    const hasCoords =
      typeof patch.lat === "number" &&
      typeof patch.lng === "number" &&
      Number.isFinite(patch.lat) &&
      Number.isFinite(patch.lng);

    target.place = {
      ...target.place,
      name: nextName,
      address: nextAddress,
      ...(hasCoords ? { lat: patch.lat!, lng: patch.lng! } : {}),
    };
    // 不連續住同一間（A→B→A）是兩筆住宿共用同一個飯店站點：站點資料（名稱、地址、座標）整份同步，
    // 入住／退房天數與備註在住宿上，各自留著
    for (const other of state.value.hotels) {
      if (other !== target && other.place.id === target.place.id) {
        other.place = { ...target.place };
      }
    }
    if (typeof patch.checkInDay === "number") {
      target.checkInDay = Math.max(1, Math.min(state.value.days.length, patch.checkInDay));
    }
    if (typeof patch.checkOutDay === "number") {
      target.checkOutDay = Math.max(target.checkInDay + 1, patch.checkOutDay);
    }
    if (patch.note !== undefined) {
      target.note = patch.note.trim() || undefined;
    }

    // 同步更新 customPlaces 裡同 id 的站點，讓時間軸與地圖座標即時反映
    if (Array.isArray(state.value.customPlaces)) {
      const idx = state.value.customPlaces.findIndex((cp) => cp.id === target.place.id);
      if (idx >= 0) {
        state.value.customPlaces[idx] = {
          ...state.value.customPlaces[idx],
          name: target.place.name,
          address: target.place.address,
          lat: target.place.lat,
          lng: target.place.lng,
        };
      } else {
        state.value.customPlaces.push(target.place);
      }
    }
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
    return isTripHotelPlace(place, state.value);
  }

  return {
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
    addHotelToCurrentDay,
    isHotelNode,
  };
}
