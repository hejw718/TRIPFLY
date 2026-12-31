<script setup lang="ts">
// STEP 2：同行成員、去回程航班、住宿與租車／機場交通（自規劃器主檔拆出）
// 只負責畫面；改資料的動作（清除航班、加飯店、清除租車…）由規劃器處理，透過事件呼叫。
// 編輯中的開關與新增飯店暫存值留在規劃器（佔位住宿彈窗也會用），這裡用 v-model 雙向綁定。
import TripKindPicker from "~/components/ui/TripKindPicker.vue";
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import PlaceAutocomplete from "~/components/place/PlaceAutocomplete.vue";
import BoardingPassCards from "~/components/planner/BoardingPassCards.vue";
import PlannerMembersPanel from "~/components/planner/PlannerMembersPanel.vue";
import FlightPresetPicker from "~/components/ui/FlightPresetPicker.vue";
import Time24Input from "~/components/ui/Time24Input.vue";
import { buildAffiliateUrl, isDirectAffiliateProductUrl } from "~/config/affiliates";
import PlannerHotelBookingSheet from "~/components/planner/PlannerHotelBookingSheet.vue";
import { cancelDeadlineStatus, hotelBookingSummary, telHref } from "~/utils/hotelBooking";
import type { HotelBookingPrivate, HotelStayItem, Place, PlannerState } from "~/types/travel";
import { firstCityOf, type BaseCityId } from "~/data/cityCombos";

const props = defineProps<{
  state: PlannerState;
  readonly?: boolean;
  isCustomDestination?: boolean;
  cityLabel: string;
  travelStyleLabels: string[];
  effectiveDestinationText?: string;
  allHotels: HotelStayItem[];
  tonightHotelId?: string;
  currentDayNumber: number;
}>();

const emit = defineEmits<{
  (e: "adjustMember", key: string, delta: number): void;
  (e: "startEditFlight"): void;
  (e: "importBooking"): void;
  (e: "clearFlight"): void;
  (e: "ensureFlightTime", field: "arrivalTime" | "departureTime", value: string): void;
  (e: "removeHotelStay", stayId: string): void;
  (
    e: "updateHotelStay",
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
  ): void;
  (e: "addHotelToDay", position: "start" | "end", place: Place): void;
  (e: "selectHotel", place: Place): void;
  (e: "startEditCarRental"): void;
  (e: "clearCarRental"): void;
  (e: "setTripKind", kind: "local" | undefined): void;
}>();

const isLocal = computed(() => props.state.tripKind === "local");

const showHotelEditor = defineModel<boolean>("showHotelEditor", { default: false });
const showCarEditor = defineModel<boolean>("showCarEditor", { default: false });
const newHotelCheckInDay = defineModel<number>("newHotelCheckInDay", { default: 1 });
const newHotelCheckOutDay = defineModel<number>("newHotelCheckOutDay", { default: 2 });
const newHotelNote = defineModel<string>("newHotelNote", { default: "" });

// 既有飯店原地編輯狀態（改名稱、地址、入住退房天數、備註，或重搜帶入座標）
const editingStayId = ref<string | null>(null);
const editHotelName = ref("");
const editHotelAddress = ref("");
const editHotelLat = ref<number | undefined>(undefined);
const editHotelLng = ref<number | undefined>(undefined);
const editHotelCheckInDay = ref(1);
const editHotelCheckOutDay = ref(2);
const editHotelNote = ref("");

function startEditHotelStay(stay: HotelStayItem) {
  editingStayId.value = stay.id;
  editHotelName.value = stay.place.name || "";
  editHotelAddress.value = stay.place.address || "";
  editHotelLat.value = undefined;
  editHotelLng.value = undefined;
  editHotelCheckInDay.value = stay.checkInDay;
  editHotelCheckOutDay.value = stay.checkOutDay;
  editHotelNote.value = stay.note || "";
}

function applyPickedHotelToEdit(place: Place) {
  editHotelName.value = place.name || editHotelName.value;
  editHotelAddress.value = place.address || editHotelAddress.value;
  editHotelLat.value = place.lat;
  editHotelLng.value = place.lng;
}

function saveEditHotelStay() {
  if (!editingStayId.value || !editHotelName.value.trim()) return;
  emit("updateHotelStay", editingStayId.value, {
    name: editHotelName.value.trim(),
    address: editHotelAddress.value.trim(),
    ...(typeof editHotelLat.value === "number" && typeof editHotelLng.value === "number"
      ? { lat: editHotelLat.value, lng: editHotelLng.value }
      : {}),
    checkInDay: editHotelCheckInDay.value,
    checkOutDay: editHotelCheckOutDay.value,
    note: editHotelNote.value.trim(),
  });
  editingStayId.value = null;
}

const { trackEvent } = useAnalytics();

// 成員面板吃一般的「名稱→人數」物件；PartyMembers 欄位固定，內容相同，只是型別寫法不同
const membersForPanel = computed(
  () => props.state.members as unknown as Record<string, number> | undefined,
);

// 各城市 Trip.com 高分潤訂房、機票與租車導購連結（僅在「尚未填寫」該項目時才出現推薦）
const CITY_TRIP_HOTEL_URLS: Record<BaseCityId, string> = {
  busan: "https://tw.trip.com/hotels/busan-hotels-list-252/",
  seoul: "https://tw.trip.com/hotels/seoul-hotels-list-234/",
  kansai: "https://tw.trip.com/hotels/osaka-hotels-list-219/",
  tokyo: "https://tw.trip.com/hotels/tokyo-hotels-list-228/",
  okinawa: "https://tw.trip.com/hotels/naha-hotels-list-240/",
  shikoku: "https://tw.trip.com/hotels/matsuyama-hotels-list-1071/",
  // 濟州島清單頁 id 未查證，不編造，連通用訂房搜尋
  jeju: "https://tw.trip.com/hotels/",
  // 北海道清單頁 id 未查證，不編造，連通用訂房搜尋
  hokkaido: "https://tw.trip.com/hotels/",
};

const cityHotelAffiliateUrl = computed(() => {
  // 自訂目的地沒有內建釜山飯店清單，改連通用訂房搜尋
  if (props.state.customDestination?.trim()) {
    return buildAffiliateUrl(
      "Trip.com",
      "https://tw.trip.com/hotels/",
      "planner_hotel_custom",
    );
  }
  return buildAffiliateUrl(
    "Trip.com",
    CITY_TRIP_HOTEL_URLS[firstCityOf(props.state.cityId)] || "https://tw.trip.com/hotels/",
    `planner_hotel_${props.state.cityId}`,
  );
});

const cityFlightAffiliateUrl = computed(() =>
  buildAffiliateUrl(
    "Trip.com",
    "https://tw.trip.com/flights/",
    `planner_flight_${props.state.cityId}`,
  ),
);

const cityCarAffiliateUrl = computed(() =>
  buildAffiliateUrl(
    "Trip.com",
    "https://tw.trip.com/carhire/",
    `planner_car_${props.state.cityId}`,
  ),
);

// 大眾運輸模式下，自動對應各城市的機場快線／專車接送推薦
const CITY_AIRPORT_TRANSIT_OFFER: Record<
  BaseCityId,
  { title: string; subtitle: string; url: string }
> = {
  busan: {
    title: "金海機場 ⇄ 市區專車接送 / 輕軌",
    subtitle: "紅眼班機或多人同行建議預約直達飯店專車",
    url: "https://tw.trip.com/airport-transfers/",
  },
  seoul: {
    title: "仁川機場 AREX 直達列車",
    subtitle: "43 分鐘直達首爾站，全車對號座免擠普通車",
    url: "https://www.klook.com/zh-TW/activity/1163-airport-railroad-express-arex-seoul/",
  },
  kansai: {
    title: "關西機場南海電鐵 Rapi:t / HARUKA",
    subtitle: "34 分鐘直達難波，免現場排隊購票",
    url: "https://www.klook.com/zh-TW/activity/599-nankai-line-airport-express-osaka/",
  },
  tokyo: {
    title: "成田機場 Skyliner 特急",
    subtitle: "41 分鐘直達上野，大件行李直達最省力",
    url: "https://www.klook.com/zh-TW/activity/1410-skyliner-tokyo/",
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
  hokkaido: {
    title: "新千歲機場 JR 快速 Airport",
    subtitle: "約 37 分鐘直達札幌站，特急全車指定席要先劃位",
    url: "https://tw.trip.com/airport-transfers/",
  },
  jeju: {
    title: "濟州機場巴士 / 計程車進市區",
    subtitle: "機場到濟州市區不遠，計程車或機場巴士都方便",
    url: "https://tw.trip.com/airport-transfers/",
  },
};

const cityAirportTransitUrl = computed(() => {
  const offer = CITY_AIRPORT_TRANSIT_OFFER[firstCityOf(props.state.cityId)];
  // 只連直達商品頁；分類頁（機場接送列表等）不給連結
  if (!offer || !isDirectAffiliateProductUrl(offer.url)) return null;
  const provider = offer.url.includes("klook")
    ? "Klook"
    : offer.url.includes("kkday")
      ? "KKday"
      : "Trip.com";
  return buildAffiliateUrl(
    provider,
    offer.url,
    `planner_airport_transit_${props.state.cityId}`,
  );
});


// 住宿訂房私人資料（key＝住宿 id）：跟私人備註同一個 privateNotes，其他欄位要保留
const bookingStayId = ref<string | null>(null);
const bookingStay = computed(() => props.allHotels.find((h) => h.id === bookingStayId.value));
function hotelBooking(stayId: string): HotelBookingPrivate | undefined {
  return props.state.privateNotes?.hotelBookings?.[stayId];
}
function saveHotelBooking(booking: HotelBookingPrivate | undefined) {
  const stayId = bookingStayId.value;
  bookingStayId.value = null;
  if (props.readonly || !stayId) return;
  const bookings = { ...(props.state.privateNotes?.hotelBookings || {}) };
  if (JSON.stringify(bookings[stayId] ?? null) === JSON.stringify(booking ?? null)) return;
  if (booking) bookings[stayId] = booking;
  else delete bookings[stayId];
  const { hotelBookings: _old, ...rest } = props.state.privateNotes || {};
  // eslint-disable-next-line vue/no-mutating-props -- 同私人備註，直接改 state
  props.state.privateNotes = {
    ...rest,
    ...(Object.keys(bookings).length ? { hotelBookings: bookings } : {}),
    updatedAt: new Date().toISOString(),
  };
}

// 成員展開開關（預設收合，一行摘要呈現人數，點了才原地展開加減）
const membersOpen = ref(false);
const membersSummaryText = computed(() => {
  const m = props.state.members;
  if (!m) return "2 位大人";
  const parts: string[] = [];
  if (m.adults) parts.push(`${m.adults} 位大人`);
  if (m.seniors) parts.push(`${m.seniors} 位長輩`);
  if (m.teens) parts.push(`${m.teens} 位青少年`);
  if (m.kids) parts.push(`${m.kids} 位小朋友`);
  if (m.toddlers) parts.push(`${m.toddlers} 位小小孩`);
  return parts.join(" · ") || "尚未設定";
});

// 班機細節（班號、航空公司、機場、起降時間、行李、訂位代號）一律預設收合，
// 摘要卡已顯示機場代碼與時間，展開才攤欄位，避免這一區變很長。
const flightDetailsOpen = ref(false);
function toggleFlightDetails() {
  if (!flightDetailsOpen.value && !props.state.flight) emit("startEditFlight");
  flightDetailsOpen.value = !flightDetailsOpen.value;
}

const hasFlightData = computed(() => {
  const f = props.state.flight;
  if (!f) return false;
  return Boolean(
    f.outboundAirline || f.outboundFlightNo || f.outboundDepartTime ||
    f.arrivalTime || f.returnFlightNo || f.departureTime ||
    f.returnArrivalTime || f.baggageNote,
  );
});

// 是否已填真實班機（班號／航空公司／備註），有填時藏起「還沒訂先估時段」預設排
const hasBookedFlight = computed(() => {
  const f = props.state.flight;
  if (!f) return false;
  return Boolean(f.outboundAirline || f.outboundFlightNo || f.returnFlightNo || f.baggageNote);
});

// 機場交通卡兩個分支（機場進城／租車）共用一個標題；
// 分支條件抽成 computed，標題跟內容就不會各判各的。
const showAirportTransit = computed(
  () =>
    props.state.transportMode === "transit" &&
    !props.state.carRental &&
    !showCarEditor.value &&
    !props.isCustomDestination &&
    !isLocal.value,
);
const transportLabel = computed(() => (showAirportTransit.value ? "機場進城" : "租車"));
</script>

<template>
  <section class="mx-auto max-w-3xl space-y-4 pb-6">
    <!-- 頁面小標：一句講清楚全部選填 -->
    <div class="flex flex-col justify-between gap-1 sm:flex-row sm:items-baseline">
      <h2 class="text-section font-bold text-[#3D2C24]">行前基本資訊</h2>
      <p class="text-mini text-[#736862]">
        <template v-if="isLocal">目前已切為「只排當地」，不排班機和住宿。</template>
        <template v-else>全部都可以先略過，有填的話首尾日時間與路線會更準。</template>
        <span v-if="travelStyleLabels.length"> · {{ travelStyleLabels.join('、') }}</span>
      </p>
    </div>

    <!-- 主角單張清單卡（全站統一「外層 1 框、內部去框分隔線」原則） -->
    <div class="doodle-card divide-y divide-[#EDE6DA] overflow-hidden">
      <!-- 頂部暖米捷徑：已訂好的人 1 秒用訂位截圖全填（無第二個框） -->
      <button
        v-if="!isLocal && !readonly"
        type="button"
        data-testid="booking-import-open"
        class="flex w-full items-center justify-between gap-3 bg-[#F6F1E7] px-4 py-3.5 text-left transition-colors hover:bg-[#EFE7D8] sm:px-5"
        @click="emit('importBooking')"
      >
        <div class="flex min-w-0 items-center gap-3">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-lg" aria-hidden="true">📷</span>
          <span class="min-w-0">
            <span class="text-label block font-bold text-[#3D2C24]">已經訂好機票或飯店？丟訂位截圖一次填完</span>
            <span class="text-mini block text-[#736862]">機票、訂房確認截圖都行，自動辨識班機時間與飯店地址</span>
          </span>
        </div>
        <span aria-hidden="true" class="shrink-0 text-label font-bold text-[#3D2C24]">→</span>
      </button>

      <!-- 第 1 列：同行成員 -->
      <div class="p-4 sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-mini font-semibold text-[#736862]">同行成員</p>
            <p class="mt-0.5 text-card font-bold text-[#3D2C24]">{{ membersSummaryText }}</p>
          </div>
          <button
            v-if="!readonly"
            type="button"
            class="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[#DDD3C4] bg-white px-3.5 text-mini font-semibold text-[#3D2C24] transition-colors hover:border-[#3D2C24]"
            :aria-expanded="membersOpen"
            @click="membersOpen = !membersOpen"
          >
            <span>{{ membersOpen ? "完成" : "調整人數" }}</span>
            <ChevronIcon :open="membersOpen" />
          </button>
        </div>

        <div v-if="membersOpen && !readonly" class="mt-3 rounded-xl bg-[#FAF8F3] p-3.5">
          <PlannerMembersPanel :members="membersForPanel" :readonly="readonly" @adjust="(key, delta) => emit('adjustMember', key, delta)" />
        </div>
      </div>

      <!-- 第 2 列：去回程班機（只排當地時隱藏） -->
      <div v-if="!isLocal" class="space-y-3 p-4 sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <p class="text-mini font-semibold text-[#736862]">去回程班機</p>
              <span
                v-if="hasBookedFlight"
                class="rounded-full bg-[#DCEFE0] px-2 py-px text-mini font-bold text-[#3D2C24]"
              >已填班機</span>
              <span
                v-else-if="state.flight?.arrivalTime || state.flight?.departureTime"
                class="rounded-full bg-[#F2EFE9] px-2 py-px text-mini text-[#736862]"
              >估算時段</span>
              <span v-else class="text-mini text-[#A89C90]">選填</span>
            </div>
            <p v-if="!state.flight" class="mt-0.5 text-desc text-[#736862]">
              還沒訂可以先選大概時段，排首尾日時間會更準。
            </p>
          </div>
          <div v-if="!readonly" class="flex flex-wrap items-center gap-2">
            <button
              v-if="state.flight && hasFlightData"
              type="button"
              class="text-mini text-[#736862] hover:text-[#B84A27]"
              @click="emit('clearFlight')"
            >
              清除
            </button>
            <a
              v-if="!state.flight"
              :href="cityFlightAffiliateUrl"
              target="_blank"
              rel="noopener noreferrer sponsored"
              class="inline-flex items-center gap-0.5 text-mini font-semibold text-[#4A6B5D] hover:underline"
              @click="trackEvent('click_affiliate', { offer_id: `flight_${state.cityId}`, provider: 'Trip.com', source_page: `planner:${state.cityId}` })"
            >
              查機票 <ExternalIcon />
            </a>
            <button
              type="button"
              class="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[#DDD3C4] bg-white px-3.5 text-mini font-semibold text-[#3D2C24] transition-colors hover:border-[#3D2C24]"
              :aria-expanded="flightDetailsOpen"
              data-testid="flight-details-toggle"
              @click="toggleFlightDetails"
            >
              <span>{{ flightDetailsOpen ? "收合" : hasBookedFlight ? "編輯班機" : "填班號與時間" }}</span>
              <ChevronIcon :open="flightDetailsOpen" />
            </button>
          </div>
        </div>

        <!-- 還沒填真實班號時，提供一排精簡時段快選 -->
        <div v-if="!readonly && !hasBookedFlight" class="space-y-1.5">
          <FlightPresetPicker
            :arrival="state.flight?.arrivalTime"
            :departure="state.flight?.departureTime"
            @pick="(a, d) => { emit('ensureFlightTime', 'arrivalTime', a); emit('ensureFlightTime', 'departureTime', d) }"
          />
        </div>

        <BoardingPassCards
          v-if="state.flight"
          :city-id="state.cityId"
          :flight="state.flight"
          :custom-destination="effectiveDestinationText"
          :start-date="state.startDate"
          :days-count="state.days.length"
          compact
        />

        <!-- 原地展開：完整去回程班號、起降時間、機場、行李備註 -->
        <div
          v-if="state.flight && !readonly && flightDetailsOpen"
          class="text-desc grid grid-cols-1 gap-4 rounded-xl bg-[#FAF8F3] p-4 md:grid-cols-2"
          data-testid="flight-details"
        >
          <div class="space-y-2.5">
            <div>
              <label class="text-label mb-1 block text-[#736862]">航空公司（留空依班號自動帶出，如 7C 濟州航空）</label>
              <input
                aria-label="航空公司（留空依班號自動帶出，如 7C 濟州航空）"
                v-model="state.flight.outboundAirline"
                type="text"
                placeholder="例如 濟州航空"
                class="text-body input input-sm w-full"
              />
            </div>
            <div>
              <label class="text-label mb-1 block text-[#736862]">去程（班號 / 台灣起飛 → {{ cityLabel }}抵達）</label>
              <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:grid-cols-[1fr_1fr_auto_1fr]">
                <input
                  aria-label="去程班號與時間"
                  v-model="state.flight.outboundFlightNo"
                  type="text"
                  placeholder="填班號"
                  class="text-body input input-sm col-span-3 w-full min-w-0 sm:col-span-1"
                />
                <Time24Input
                  v-model="state.flight.outboundDepartTime"
                  placeholder="起飛時間"
                  title="台灣起飛"
                  class="text-body input input-sm w-full min-w-0"
                />
                <span aria-hidden="true" class="text-[#A89C90]">→</span>
                <Time24Input
                  v-model="state.flight.arrivalTime"
                  placeholder="抵達時間"
                  title="抵達時間"
                  class="text-body input input-sm w-full min-w-0"
                />
              </div>
            </div>
            <div>
              <label class="text-label mb-1 block text-[#736862]">去程抵達機場（不同進出機場時填，如熊本機場）</label>
              <input aria-label="去程抵達機場" v-model="state.flight.outboundToName" type="text" placeholder="留空依目的地" class="text-body input input-sm w-full" />
            </div>
          </div>

          <div class="space-y-2.5">
            <div>
              <label class="text-label mb-1 block text-[#736862]">回程（班號 / {{ cityLabel }}起飛 → 台灣抵達）</label>
              <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:grid-cols-[1fr_1fr_auto_1fr]">
                <input
                  aria-label="回程班號與時間"
                  v-model="state.flight.returnFlightNo"
                  type="text"
                  placeholder="填班號"
                  class="text-body input input-sm col-span-3 w-full min-w-0 sm:col-span-1"
                />
                <Time24Input
                  v-model="state.flight.departureTime"
                  placeholder="起飛時間"
                  title="起飛時間"
                  class="text-body input input-sm w-full min-w-0"
                />
                <span aria-hidden="true" class="text-[#A89C90]">→</span>
                <Time24Input
                  v-model="state.flight.returnArrivalTime"
                  placeholder="抵達時間"
                  title="台灣抵達"
                  class="text-body input input-sm w-full min-w-0"
                />
              </div>
            </div>
            <div>
              <label class="text-label mb-1 block text-[#736862]">回程出發機場（不同進出機場時填，如福岡機場）</label>
              <input aria-label="回程出發機場" v-model="state.flight.returnFromName" type="text" placeholder="留空依目的地" class="text-body input input-sm w-full" />
            </div>
            <div>
              <label class="text-label mb-1 block text-[#736862]">托運行李額度備註（選填）</label>
              <textarea
                aria-label="托運行李額度備註（選填）"
                v-model="state.flight.baggageNote"
                rows="2"
                placeholder="例如：托運行李 20 公斤、訂位代號"
                class="text-body input input-sm w-full resize-y"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- 第 3 列：住宿（支援多間飯店，無外框暖米條列；只排當地時隱藏） -->
      <div v-if="!isLocal" class="space-y-3 p-4 sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-mini font-semibold text-[#736862]">住宿</p>
            <p v-if="allHotels.length === 0" class="mt-0.5 text-card font-bold text-[#3D2C24]">
              尚未填寫住宿
            </p>
            <p v-else class="mt-0.5 text-card font-bold text-[#3D2C24]">
              已排 {{ allHotels.length }} 間飯店
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2.5">
            <a
              v-if="allHotels.length === 0"
              :href="cityHotelAffiliateUrl"
              target="_blank"
              rel="noopener noreferrer sponsored"
              class="inline-flex items-center gap-0.5 text-mini font-semibold text-[#4A6B5D] hover:underline"
              @click="trackEvent('click_affiliate', { offer_id: `hotel_${state.cityId}`, provider: 'Trip.com', source_page: `planner:${state.cityId}` })"
            >
              查附近飯店 <ExternalIcon />
            </a>
            <button
              v-if="!readonly"
              type="button"
              class="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[#3D2C24] bg-white px-3.5 text-mini font-bold text-[#3D2C24] transition-colors hover:bg-[#F6F1E7]"
              :aria-expanded="showHotelEditor"
              @click="showHotelEditor = !showHotelEditor"
            >
              <span>{{ showHotelEditor ? "收合" : allHotels.length ? "＋ 再加一間" : "＋ 填住宿" }}</span>
              <ChevronIcon :open="showHotelEditor" />
            </button>
          </div>
        </div>

        <!-- 多間飯店列表（無多餘外框，用暖米／淺鼠尾草底條列區分） -->
        <ul v-if="allHotels.length > 0" class="space-y-2">
          <li
            v-for="stay in allHotels"
            :key="stay.id"
            class="space-y-1 rounded-xl px-3.5 py-2.5 transition-colors"
            :class="tonightHotelId === stay.id ? 'bg-[#DCEFE0]/65' : 'bg-[#FAF8F3]'"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <p class="min-w-0 break-words text-label font-bold text-[#3D2C24]">
                  {{ stay.place.name }}
                </p>
                <p v-if="stay.place.address" class="min-w-0 break-words text-mini text-[#736862]">
                  {{ stay.place.address }}
                </p>
                <p class="font-mono-num text-mini text-[#736862]">
                  D{{ stay.checkInDay }} 入住 → D{{ stay.checkOutDay }} 退房
                  <span v-if="currentDayNumber === stay.checkOutDay" class="ml-1 font-sans font-semibold text-[#B84A27]">
                    · 今日退房
                  </span>
                  <span
                    v-else-if="currentDayNumber >= stay.checkInDay && currentDayNumber < stay.checkOutDay"
                    class="ml-1 font-sans font-semibold text-[#4A6B5D]"
                  >
                    · 今晚住這裡
                  </span>
                </p>
                <p v-if="stay.note" class="min-w-0 break-words text-mini text-[#736862]">
                  {{ stay.note }}
                </p>
                <div
                  v-if="!readonly && hotelBooking(stay.id)"
                  data-testid="hotel-booking-summary"
                  class="mt-1 space-y-0.5 text-mini text-[#385347]"
                >
                  <p v-if="hotelBookingSummary(hotelBooking(stay.id))" class="min-w-0 break-words">
                    🔒 {{ hotelBookingSummary(hotelBooking(stay.id)) }}
                  </p>
                  <p
                    v-if="cancelDeadlineStatus(hotelBooking(stay.id))"
                    :class="{
                      'text-[#736862]': cancelDeadlineStatus(hotelBooking(stay.id))?.tone === 'past',
                      'font-semibold text-[#B84A27]': cancelDeadlineStatus(hotelBooking(stay.id))?.tone === 'soon',
                    }"
                  >
                    {{ cancelDeadlineStatus(hotelBooking(stay.id))?.text }}
                  </p>
                  <p v-if="hotelBooking(stay.id)?.phone" class="font-mono-num">
                    📞
                    <a
                      v-if="telHref(hotelBooking(stay.id)?.phone)"
                      :href="telHref(hotelBooking(stay.id)?.phone)"
                      class="underline underline-offset-2"
                    >{{ hotelBooking(stay.id)?.phone }}</a>
                    <span v-else>{{ hotelBooking(stay.id)?.phone }}</span>
                  </p>
                </div>
              </div>
              <button
                v-if="!readonly"
                type="button"
                class="btn-h-sm btn-icon-sm shrink-0 text-[#736862] hover:text-[#B84A27]"
                aria-label="移除此飯店"
                @click="emit('removeHotelStay', stay.id)"
              >
                ×
              </button>
            </div>
            <div v-if="!readonly && editingStayId !== stay.id" class="flex flex-wrap items-center gap-2 pt-0.5 text-mini">
              <button
                type="button"
                data-testid="hotel-edit-button"
                class="font-semibold text-[#3D2C24] underline-offset-2 hover:underline"
                @click="startEditHotelStay(stay)"
              >
                ✏️ 編輯飯店
              </button>
              <span class="text-[#CFC3B1]">·</span>
              <button
                type="button"
                data-testid="hotel-booking-button"
                class="font-semibold text-[#4A6B5D] underline-offset-2 hover:underline"
                @click="bookingStayId = stay.id"
              >
                🔒 {{ hotelBooking(stay.id) ? "編輯訂房資料" : "填訂房資料" }}
              </button>
              <span class="text-[#CFC3B1]">·</span>
              <button
                type="button"
                class="text-[#54473F] underline-offset-2 hover:underline"
                @click="emit('addHotelToDay', 'start', stay.place)"
              >
                + 排本日開頭
              </button>
              <span class="text-[#CFC3B1]">·</span>
              <button
                type="button"
                class="text-[#54473F] underline-offset-2 hover:underline"
                @click="emit('addHotelToDay', 'end', stay.place)"
              >
                + 排本日結尾
              </button>
            </div>

            <!-- 原地編輯飯店名稱、地址、入住退房天數與備註 -->
            <div
              v-if="!readonly && editingStayId === stay.id"
              data-testid="hotel-edit-form"
              class="mt-2 space-y-2.5 rounded-xl border border-[#DDD3C4] bg-white p-3"
            >
              <div>
                <p class="mb-1 text-mini font-semibold text-[#54473F]">快速搜尋帶入新飯店（選填）</p>
                <PlaceAutocomplete
                  :city-id="state.cityId"
                  :city-label="cityLabel"
                  :custom-city="state.customDestination"
                  :placeholder="`搜尋${cityLabel}飯店或貼上 Google Maps 連結...`"
                  @select="applyPickedHotelToEdit"
                />
              </div>
              <div>
                <label class="block text-mini font-semibold text-[#54473F]">飯店名稱</label>
                <input
                  v-model="editHotelName"
                  type="text"
                  placeholder="輸入飯店名稱"
                  class="mt-1 w-full rounded-xl border border-[#DDD3C4] bg-[#FAF8F3] px-3 py-2 text-[16px] text-[#3D2C24] focus:border-[#4A6B5D] focus:bg-white focus:outline-none sm:text-desc"
                />
              </div>
              <div>
                <label class="block text-mini font-semibold text-[#54473F]">地址（選填）</label>
                <input
                  v-model="editHotelAddress"
                  type="text"
                  placeholder="輸入飯店地址"
                  class="mt-1 w-full rounded-xl border border-[#DDD3C4] bg-[#FAF8F3] px-3 py-2 text-[16px] text-[#3D2C24] focus:border-[#4A6B5D] focus:bg-white focus:outline-none sm:text-desc"
                />
              </div>
              <div class="text-desc grid grid-cols-2 gap-2 font-mono-num">
                <label class="flex items-center justify-between rounded-xl border border-[#DDD3C4] bg-[#FAF8F3] px-3 py-1.5 text-[#736862]">
                  <span>入住</span>
                  <select v-model.number="editHotelCheckInDay" class="bg-transparent font-semibold text-[#3D2C24] focus:outline-none">
                    <option v-for="d in state.days" :key="`eci-${d.dayNumber}`" :value="d.dayNumber">
                      D{{ d.dayNumber }}
                    </option>
                  </select>
                </label>
                <label class="flex items-center justify-between rounded-xl border border-[#DDD3C4] bg-[#FAF8F3] px-3 py-1.5 text-[#736862]">
                  <span>退房</span>
                  <select v-model.number="editHotelCheckOutDay" class="bg-transparent font-semibold text-[#3D2C24] focus:outline-none">
                    <option v-for="n in state.days.length" :key="`eco-${n + 1}`" :value="n + 1">
                      D{{ n + 1 }}
                    </option>
                  </select>
                </label>
              </div>
              <div>
                <label class="block text-mini font-semibold text-[#54473F]">備註（選填，旅伴看得到）</label>
                <input
                  v-model="editHotelNote"
                  type="text"
                  placeholder="例如：15:00 入住、可免費寄放行李"
                  class="mt-1 w-full rounded-xl border border-[#DDD3C4] bg-[#FAF8F3] px-3 py-2 text-[16px] text-[#3D2C24] focus:border-[#4A6B5D] focus:bg-white focus:outline-none sm:text-desc"
                />
              </div>
              <div class="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  class="h-8 rounded-full border border-[#DDD3C4] bg-white px-3.5 text-mini font-semibold text-[#736862] hover:border-[#3D2C24] hover:text-[#3D2C24]"
                  @click="editingStayId = null"
                >
                  取消
                </button>
                <button
                  type="button"
                  class="h-8 rounded-full bg-[#233034] px-4 text-mini font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                  :disabled="!editHotelName.trim()"
                  @click="saveEditHotelStay"
                >
                  儲存變更
                </button>
              </div>
            </div>
          </li>
        </ul>

        <!-- 新增一間飯店表單 -->
        <div v-if="showHotelEditor && !readonly" class="space-y-2.5 rounded-xl bg-[#FAF8F3] p-3.5">
          <div class="text-desc grid grid-cols-2 gap-2 font-mono-num">
            <label class="flex items-center justify-between rounded-xl border border-[#DDD3C4] bg-white px-3 py-1.5 text-[#736862]">
              <span>入住</span>
              <select v-model.number="newHotelCheckInDay" class="bg-transparent font-semibold text-[#3D2C24] focus:outline-none">
                <option v-for="d in state.days" :key="`ci-${d.dayNumber}`" :value="d.dayNumber">
                  D{{ d.dayNumber }}
                </option>
              </select>
            </label>
            <label class="flex items-center justify-between rounded-xl border border-[#DDD3C4] bg-white px-3 py-1.5 text-[#736862]">
              <span>退房</span>
              <select v-model.number="newHotelCheckOutDay" class="bg-transparent font-semibold text-[#3D2C24] focus:outline-none">
                <option v-for="n in state.days.length" :key="`co-${n + 1}`" :value="n + 1">
                  D{{ n + 1 }}
                </option>
              </select>
            </label>
          </div>
          <input
            aria-label="飯店備註（旅伴看得到）"
            v-model="newHotelNote"
            type="text"
            placeholder="備註（選填，旅伴看得到）"
            class="text-body input input-sm w-full"
          />
          <PlaceAutocomplete
            :city-id="state.cityId"
            :city-label="cityLabel"
            :custom-city="state.customDestination"
            :placeholder="`搜尋${cityLabel}飯店或貼上 Google Maps 連結...`"
            @select="(p) => emit('selectHotel', p)"
          />
        </div>
      </div>

      <!-- 第 4 列：機場進城／自駕租車 -->
      <div class="space-y-3 p-4 sm:p-5">
        <template v-if="showAirportTransit">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="text-mini font-semibold text-[#736862]">{{ transportLabel }}</p>
              <p class="mt-0.5 text-label font-bold text-[#3D2C24]">
                {{ CITY_AIRPORT_TRANSIT_OFFER[firstCityOf(state.cityId)]?.title }}
              </p>
              <p class="text-mini text-[#736862]">
                {{ CITY_AIRPORT_TRANSIT_OFFER[firstCityOf(state.cityId)]?.subtitle }}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2.5">
              <button
                v-if="!readonly"
                type="button"
                class="text-mini text-[#736862] underline underline-offset-4 hover:text-[#3D2C24]"
                @click="emit('startEditCarRental')"
              >
                改填租車
              </button>
              <a
                v-if="cityAirportTransitUrl"
                :href="cityAirportTransitUrl"
                target="_blank"
                rel="noopener noreferrer sponsored"
                class="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[#DDD3C4] bg-white px-3.5 text-mini font-semibold text-[#3D2C24] transition-colors hover:border-[#3D2C24]"
                @click="trackEvent('click_affiliate', { offer_id: `airport_transit_${state.cityId}`, provider: 'Trip.com', source_page: `planner:${state.cityId}` })"
              >
                查機場交通 <ExternalIcon />
              </a>
            </div>
          </div>
        </template>

        <template v-else>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="text-mini font-semibold text-[#736862]">{{ transportLabel }}</p>
              <div v-if="state.carRental && !showCarEditor" class="mt-0.5 space-y-0.5">
                <p class="min-w-0 break-words text-label font-bold text-[#3D2C24]">
                  {{ state.carRental.company || "自駕租車" }}
                </p>
                <p class="min-w-0 break-words font-mono-num text-mini text-[#736862]">
                  {{ state.carRental.pickupLocation }} · {{ state.carRental.pickupTime }}–{{ state.carRental.returnTime }}
                </p>
                <p v-if="state.carRental.note" class="min-w-0 break-words text-mini text-[#736862]">
                  {{ state.carRental.note }}
                </p>
              </div>
              <p v-else-if="!state.carRental" class="mt-0.5 text-desc text-[#736862]">
                尚未填寫租車資訊，可查詢機場取車或填入已預訂資料。
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <template v-if="!state.carRental">
                <a
                  :href="cityCarAffiliateUrl"
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  class="inline-flex items-center gap-0.5 text-mini font-semibold text-[#4A6B5D] hover:underline"
                  @click="trackEvent('click_affiliate', { offer_id: `car_${state.cityId}`, provider: 'Trip.com', source_page: `planner:${state.cityId}` })"
                >
                  查機場租車 <ExternalIcon />
                </a>
                <button
                  v-if="!readonly"
                  type="button"
                  class="inline-flex h-8 shrink-0 items-center rounded-full border border-[#DDD3C4] bg-white px-3.5 text-mini font-semibold text-[#3D2C24] transition-colors hover:border-[#3D2C24]"
                  @click="emit('startEditCarRental')"
                >
                  ＋ 填寫租車
                </button>
              </template>
              <template v-else-if="!readonly">
                <button
                  type="button"
                  class="text-mini text-[#736862] hover:text-[#B84A27]"
                  @click="emit('clearCarRental')"
                >
                  清除
                </button>
                <button
                  type="button"
                  class="inline-flex h-8 shrink-0 items-center rounded-full border border-[#DDD3C4] bg-white px-3.5 text-mini font-semibold text-[#3D2C24] transition-colors hover:border-[#3D2C24]"
                  @click="showCarEditor = !showCarEditor"
                >
                  {{ showCarEditor ? "完成" : "編輯" }}
                </button>
              </template>
            </div>
          </div>

          <div v-if="showCarEditor && state.carRental && !readonly" class="space-y-2 rounded-xl bg-[#FAF8F3] p-3.5">
            <input
              aria-label="租車公司 e.g. Toyota / OTS"
              v-model="state.carRental.company"
              type="text"
              placeholder="租車公司 e.g. Toyota / OTS"
              class="text-body input input-sm w-full"
            />
            <input
              v-model="state.carRental.pickupLocation"
              aria-label="取還車地點"
              type="text"
              placeholder="取還車地點"
              class="text-body input input-sm w-full"
            />
            <div class="grid grid-cols-2 gap-2">
              <Time24Input
                aria-label="取車時間"
                v-model="state.carRental.pickupTime"
                class="text-body input input-sm"
              />
              <Time24Input
                v-model="state.carRental.returnTime"
                aria-label="還車時間"
                class="text-body input input-sm"
              />
            </div>
            <input
              aria-label="車型／預約編號（選填）"
              v-model="state.carRental.note"
              type="text"
              placeholder="車型／預約編號（選填）"
              class="text-body input input-sm w-full"
            />
          </div>
        </template>
      </div>
    </div>

    <!-- 底部極簡進階切換：「只排當地」收在這裡，不搶最頂部寶貴版位 -->
    <div
      class="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F2EFE9] px-4 py-3 text-mini text-[#54473F]"
      data-testid="trip-kind"
    >
      <span v-if="isLocal" data-testid="local-no-flight-hotel">
        目前已切為「只排當地」，不排去回程航班與住宿。
      </span>
      <span v-else>
        這趟只是當地一日遊或 Pass 路線，不需要航班和住宿？
      </span>
      <button
        v-if="!readonly"
        type="button"
        class="shrink-0 font-bold text-[#3D2C24] underline underline-offset-4 hover:text-[#4A6B5D]"
        @click="emit('setTripKind', isLocal ? undefined : 'local')"
      >
        {{ isLocal ? "切回「一般旅程」" : "切換成「只排當地」" }}
      </button>
    </div>

    <PlannerHotelBookingSheet
      v-if="!readonly"
      :open="!!bookingStay"
      :hotel-name="bookingStay?.place.name || ''"
      :booking="bookingStay ? hotelBooking(bookingStay.id) : undefined"
      @close="bookingStayId = null"
      @save="saveHotelBooking"
    />
  </section>
</template>
