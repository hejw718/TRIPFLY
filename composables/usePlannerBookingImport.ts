// 訂位截圖匯入：把使用者在預覽裡勾選的航班、出發日期、飯店套進行程。
// 飯店要先查到地圖位置才能當起終點；查不到的不亂放，回報名字讓使用者手動加。
import { ref, watch, type Ref } from "vue";
import type { FlightSchedule, Place, PlannerState } from "~/types/travel";
import { hotelBookingFromExtract, hotelStayDays, type HotelExtract } from "~/utils/bookingImport";
import { resolveDestinationCountry } from "~/utils/destination";

type GeocodeCandidate = {
  name: string;
  displayName?: string;
  lat: number;
  lng: number;
  mapsUrl?: string;
  googlePlaceId?: string;
};
type GeocodeResult = { found: boolean; candidates?: GeocodeCandidate[] };

export interface BookingImportSelection {
  flightPatch?: Partial<FlightSchedule>;
  startDate?: string;
  /** 建立新行程時才有：截圖的旅程天數（規劃器裡天數到第 1 步改） */
  days?: number;
  hotels: HotelExtract[];
}

export interface MissingHotelHint {
  name: string;
  mapsSearchUrl: string;
}

export function usePlannerBookingImport(options: {
  state: Ref<PlannerState>;
  isReadonly: Ref<boolean>;
  currentCityLabel: Ref<string>;
  newHotelCheckInDay: Ref<number>;
  newHotelCheckOutDay: Ref<number>;
  setTripHotel: (place: Place) => string | undefined;
  /** 查不到位置的住宿：關掉匯入面板後直接把手動新增住宿的表單打開 */
  showHotelEditor?: Ref<boolean>;
  pushUndoSnapshot: () => void;
  showActionToast: (message: string, canUndo?: boolean) => void;
  /** 測試用：geocode 查詢（預設呼叫 /api/geocode） */
  geocode?: (query: Record<string, string>) => Promise<GeocodeResult>;
  now?: () => number;
}) {
  const { state, isReadonly, currentCityLabel, newHotelCheckInDay, newHotelCheckOutDay, setTripHotel, pushUndoSnapshot, showActionToast, showHotelEditor } = options;
  const now = options.now || Date.now;
  const geocode =
    options.geocode ||
    ((query: Record<string, string>) => $fetch<GeocodeResult>("/api/geocode", { query }));

  const showBookingImport = ref(false);
  const applyingBookingImport = ref(false);
  const missingHotelHint = ref<MissingHotelHint | null>(null);
  if (showHotelEditor) {
    watch(showHotelEditor, (open) => {
      if (!open) missingHotelHint.value = null;
    });
  }

  async function locateHotel(hotel: HotelExtract): Promise<GeocodeCandidate | null> {
    // 名稱＋地址最準；連鎖飯店只用名稱可能找到別間分店，所以名稱單獨查放第二
    const queries = [
      hotel.address ? `${hotel.name} ${hotel.address}` : "",
      hotel.name,
      hotel.address || "",
    ].filter((q, i, arr) => q && arr.indexOf(q) === i);
    const tryQuery = async (q: string, aiFallback?: boolean): Promise<GeocodeCandidate | null> => {
      try {
        const res = await geocode({
          q,
          city: state.value.cityId,
          customCity: state.value.customDestination?.trim() || "",
          limit: "1",
          ...(aiFallback ? { aiFallback: "1" } : {}),
        });
        const c = res?.candidates?.[0];
        if (res?.found && c && Number.isFinite(c.lat) && Number.isFinite(c.lng)) return c;
      } catch {
        // 換下一種查法
      }
      return null;
    };
    for (const q of queries) {
      const hit = await tryQuery(q);
      if (hit) return hit;
    }
    // 免費圖資（OSM／Photon／GSI）都查不到時，請後端透過 Gemini 查官方地址再回圖資定位
    return hotel.name ? tryQuery(hotel.name, true) : null;
  }

  function hotelPlace(hotel: HotelExtract, c: GeocodeCandidate): Place {
    const country =
      resolveDestinationCountry(state.value.cityId, state.value.customDestination) ||
      state.value.customDestination?.trim() ||
      "";
    return {
      id: `booking-${now().toString(36)}`,
      name: hotel.name,
      cityId: state.value.cityId,
      cityName: currentCityLabel.value,
      country,
      category: "住宿區域",
      lat: c.lat,
      lng: c.lng,
      stayMinutes: 45,
      openHours: "",
      summary: hotel.address || c.displayName?.split(",").slice(0, 3).join(" ") || "",
      estimatedCostTwd: 0,
      tags: ["截圖匯入"],
      mapsUrl: c.mapsUrl,
      googlePlaceId: c.googlePlaceId,
    };
  }

  /** 回傳查不到位置的飯店名稱 */
  async function applyBookingImport(sel: BookingImportSelection): Promise<{ missingHotels: string[] }> {
    if (isReadonly.value || applyingBookingImport.value) return { missingHotels: [] };
    applyingBookingImport.value = true;
    try {
      // 先查完飯店位置再一次改行程，等待中不會出現改一半的畫面
      const located = await Promise.all(sel.hotels.map(async (h) => ({ hotel: h, cand: await locateHotel(h) })));
      if (isReadonly.value) return { missingHotels: [] };
      pushUndoSnapshot();

      const filled: string[] = [];
      if (sel.flightPatch && Object.keys(sel.flightPatch).length) {
        const base: FlightSchedule = state.value.flight || {
          outboundAirline: "",
          outboundFlightNo: "",
          outboundDepartTime: "",
          arrivalTime: "",
          returnFlightNo: "",
          departureTime: "",
          returnArrivalTime: "",
          baggageNote: "",
        };
        state.value.flight = { ...base, ...sel.flightPatch };
        filled.push("航班");
      }
      if (sel.startDate && sel.startDate !== state.value.startDate) {
        state.value.startDate = sel.startDate;
        state.value.startDateIsDefault = false;
        filled.push("出發日期");
      }

      const daysCount = state.value.days.length;
      const missingHotelItems: HotelExtract[] = [];
      let added = 0;
      let bookingsSaved = 0;
      for (const { hotel, cand } of located) {
        if (!cand) {
          missingHotelItems.push(hotel);
          continue;
        }
        // 日期對不上行程（或截圖沒寫日期）就當整趟都住這間
        const stay = hotelStayDays(hotel, state.value.startDate, daysCount);
        newHotelCheckInDay.value = stay?.checkInDay ?? 1;
        newHotelCheckOutDay.value = Math.min(daysCount + 1, stay?.checkOutDay ?? Math.max(2, daysCount));
        const stayId = setTripHotel(hotelPlace(hotel, cand));
        // 房型、金額、取消期限、飯店電話存進「🔒 訂房資料」（只給擁有者與共編者）
        const booking = hotelBookingFromExtract(hotel);
        if (stayId && booking) {
          const { hotelBookings: oldBookings, ...rest } = state.value.privateNotes || {};
          state.value.privateNotes = {
            ...rest,
            hotelBookings: { ...(oldBookings || {}), [stayId]: booking },
            updatedAt: new Date().toISOString(),
          };
          bookingsSaved++;
        }
        added++;
      }
      const missingHotels = missingHotelItems.map((h) => h.name);
      if (added) filled.push(`${added} 間住宿${bookingsSaved ? `（含 ${bookingsSaved} 筆訂房資料）` : ""}`);

      const parts: string[] = [];
      if (filled.length) parts.push(`已填入${filled.join("、")}`);
      if (missingHotels.length) parts.push(`找不到「${missingHotels.join("」「")}」的位置，請手動加入住宿`);
      if (parts.length) showActionToast(parts.join("；"), filled.length > 0);
      // 一定要關。原本「沒填到東西又有查不到的住宿」時面板會留在原地，
      // 按「填入行程」只會再查一次、再失敗一次，除了關掉面板沒有出路。
      showBookingImport.value = false;
      // 查不到位置的住宿：把入住退房天數帶過來、直接開手動新增表單，附上 Google Maps 搜尋連結方便貼連結定位
      const firstMissing = missingHotelItems[0];
      if (firstMissing) {
        const stay = hotelStayDays(firstMissing, state.value.startDate, daysCount);
        newHotelCheckInDay.value = stay?.checkInDay ?? 1;
        newHotelCheckOutDay.value = Math.min(daysCount + 1, stay?.checkOutDay ?? Math.max(2, daysCount));
        const mapQuery = firstMissing.address ? `${firstMissing.name} ${firstMissing.address}` : firstMissing.name;
        missingHotelHint.value = {
          name: firstMissing.name,
          mapsSearchUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`,
        };
        if (showHotelEditor) showHotelEditor.value = true;
      } else {
        missingHotelHint.value = null;
      }
      return { missingHotels };
    } finally {
      applyingBookingImport.value = false;
    }
  }

  return { showBookingImport, applyingBookingImport, missingHotelHint, applyBookingImport };
}
