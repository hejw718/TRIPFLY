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
  <section class="space-y-5 pb-6">
    <!-- 1. 頂部輕量暖米設定帶：同行成員 ＋ 行程類型（不再佔滿一整張白卡） -->
    <div class="rounded-2xl bg-[#F2EFE9] px-4 py-4 sm:px-5 space-y-3.5">
      <div class="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
        <h2 class="text-card font-bold text-[#3D2C24]">{{ isLocal ? "同行成員與行程設定" : "成員・班機・住宿" }}</h2>
        <p class="text-mini text-[#736862]">
          <template v-if="isLocal">只排當地：不排航班和住宿，直接去排景點就好。</template>
          <template v-else>都可以先略過，直接去排景點。</template>
          <span v-if="travelStyleLabels.length"> · 已選：{{ travelStyleLabels.join('、') }}</span>
        </p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div class="lg:col-span-7">
          <PlannerMembersPanel :members="membersForPanel" :readonly="readonly" @adjust="(key, delta) => emit('adjustMember', key, delta)" />
        </div>

        <!-- 行程類型：一般旅程，或只排當地（一日遊、Pass 路線，不排航班住宿） -->
        <div class="lg:col-span-5 space-y-1.5" data-testid="trip-kind">
          <p class="text-label font-bold text-[#5C4A3E]">行程類型</p>
          <TripKindPicker :local="isLocal" :disabled="readonly" @update:local="(local) => emit('setTripKind', local ? 'local' : undefined)" />
        </div>
      </div>
    </div>

    <!-- 只排當地：航班與住宿被「行程類型」關掉了。不說清楚的話，
         從行程頁「編輯住宿」（/planner/xxx?step=2）進來的人會看到一片空白，找不到入口。 -->
    <div v-if="isLocal" class="paper-panel p-5 sm:p-6 space-y-3" data-testid="local-no-flight-hotel">
      <h3 class="text-card font-bold text-[#3D2C24]">去回程航班與住宿</h3>
      <p class="text-desc text-[#736862]">
        這份行程的類型是「只排當地」，所以不排航班和住宿。要填去回程班機或入住的飯店，改成「一般旅程」就會出現。
      </p>
      <button
        v-if="!readonly"
        type="button"
        class="text-desc min-h-11 rounded-xl border border-[#4A6B5D] bg-[#DCEFE0] px-4 py-2 font-bold text-[#3D2C24]"
        @click="emit('setTripKind', undefined)"
      >
        改成一般旅程，填航班和住宿
      </button>
    </div>

    <!-- 2. 桌機 2 欄並排：左「去回程航班」× 右「住宿＋機場交通／租車」，兩欄高度自然平衡不再留大白洞 -->
    <div :class="isLocal ? 'space-y-5' : 'grid grid-cols-1 lg:grid-cols-2 gap-5 items-start'">

    <!-- 去回程航班（選填）：先選大概時段（或截圖自動填），登機證就是摘要；班號、起降時間、行李要填再展開。
         只排當地不顯示 -->
    <div v-if="!isLocal" class="paper-panel p-5 sm:p-6 space-y-4">
      <div class="flex items-center justify-between gap-2">
        <h3 class="text-card font-bold text-[#3D2C24]">去回程航班 <span class="text-desc font-normal text-[#736862]">選填</span></h3>
          <button
            v-if="state.flight && hasFlightData && !readonly"
            type="button"
            class="text-desc shrink-0 text-[#736862] hover:text-[#B84A27]"
            @click="emit('clearFlight')"
          >
            清除航班
          </button>
      </div>
      <div class="space-y-4">
        <button
          v-if="!readonly"
          type="button"
          data-testid="booking-import-open"
          class="flex w-full items-center gap-3 rounded-xl border border-[#DDD3C4] bg-[#FBF9F5] px-4 py-3 text-left hover:border-[#4A6B5D]"
          @click="emit('importBooking')"
        >
          <span class="text-xl" aria-hidden="true">📷</span>
          <span class="min-w-0">
            <span class="text-body block font-semibold text-[#3D2C24]">已經訂好了？用訂位截圖自動填</span>
            <span class="text-desc block text-[#736862]">機票、訂房確認的截圖都行，班機時間和飯店一次填好</span>
          </span>
        </button>

        <div v-if="!readonly" class="space-y-1.5">
          <p class="text-desc text-[#736862]">還沒訂？先選大概的時段排首尾日，訂好再改：</p>
          <FlightPresetPicker :arrival="state.flight?.arrivalTime" :departure="state.flight?.departureTime" @pick="(a, d) => { emit('ensureFlightTime', 'arrivalTime', a); emit('ensureFlightTime', 'departureTime', d) }" />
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

        <div v-if="!readonly" class="flex flex-wrap items-center gap-x-4 gap-y-1">
          <button
            type="button"
            class="text-desc inline-flex items-center gap-1 font-medium text-[#4A6B5D] hover:underline"
            :aria-expanded="flightDetailsOpen"
            data-testid="flight-details-toggle"
            @click="toggleFlightDetails"
          >
            {{ flightDetailsOpen ? "收合班機細節" : "填班號和時間" }}
            <ChevronIcon :open="flightDetailsOpen" />
          </button>
          <a
            v-if="!state.flight"
            :href="cityFlightAffiliateUrl"
            target="_blank"
            rel="noopener noreferrer sponsored"
            class="text-desc inline-flex items-center gap-1 text-[#736862] underline underline-offset-4 hover:text-[#3D2C24]"
            @click="trackEvent('click_affiliate', { offer_id: `flight_${state.cityId}`, provider: 'Trip.com', source_page: `planner:${state.cityId}` })"
          >
            還沒買機票？查詢便宜機票 <ExternalIcon />
          </a>
        </div>

        <div v-if="state.flight && !readonly && flightDetailsOpen" class="text-desc grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="flight-details">
          <div class="space-y-2.5">
            <div>
              <label class="text-label block text-[#736862] mb-1">航空公司（留空依班號自動帶出，如 7C 濟州航空）</label>
              <input
            aria-label="航空公司（留空依班號自動帶出，如 7C 濟州航空）"
                v-model="state.flight.outboundAirline"
                type="text"
                placeholder="例如 濟州航空"
                class="text-body input input-sm w-full"
              />
            </div>
            <div>
              <label class="text-label block text-[#736862] mb-1">去程（班號 / 台灣起飛 → {{ cityLabel }}抵達）</label>
              <div class="grid grid-cols-[1fr_auto_1fr] sm:grid-cols-[1fr_1fr_auto_1fr] items-center gap-1.5">
                <input
            aria-label="去程班號與時間"
                  v-model="state.flight.outboundFlightNo"
                  type="text"
                  placeholder="填班號"
                  class="text-body input input-sm col-span-3 sm:col-span-1 min-w-0 w-full"
                />
                <Time24Input
                  v-model="state.flight.outboundDepartTime"
                  placeholder="起飛時間"
               
                  title="台灣起飛"
                  class="text-body input input-sm min-w-0 w-full"
                />
                <span aria-hidden="true" class="text-[#A89C90]">→</span>
                <Time24Input
                  v-model="state.flight.arrivalTime"
                  placeholder="抵達時間"
               
                  title="抵達時間"
                  class="text-body input input-sm min-w-0 w-full"
                />
              </div>
            </div>
          </div>

          <div class="space-y-2.5">
            <div>
              <label class="text-label block text-[#736862] mb-1">去程抵達機場（不同進出機場時填，如熊本機場）</label>
              <input aria-label="去程抵達機場" v-model="state.flight.outboundToName" type="text" placeholder="留空依目的地" class="text-body input input-sm w-full" />
            </div>
            <div>
              <label class="text-label block text-[#736862] mb-1">回程（班號 / {{ cityLabel }}起飛 → 台灣抵達）</label>
              <div class="grid grid-cols-[1fr_auto_1fr] sm:grid-cols-[1fr_1fr_auto_1fr] items-center gap-1.5">
                <input
            aria-label="回程班號與時間"
                  v-model="state.flight.returnFlightNo"
                  type="text"
                  placeholder="填班號"
                  class="text-body input input-sm col-span-3 sm:col-span-1 min-w-0 w-full"
                />
                <Time24Input
                  v-model="state.flight.departureTime"
                  placeholder="起飛時間"
               
                  title="起飛時間"
                  class="text-body input input-sm min-w-0 w-full"
                />
                <span aria-hidden="true" class="text-[#A89C90]">→</span>
                <Time24Input
                  v-model="state.flight.returnArrivalTime"
                  placeholder="抵達時間"
               
                  title="台灣抵達"
                  class="text-body input input-sm min-w-0 w-full"
                />
              </div>
            </div>
            <div>
              <label class="text-label block text-[#736862] mb-1">回程出發機場（不同進出機場時填，如福岡機場）</label>
              <input aria-label="回程出發機場" v-model="state.flight.returnFromName" type="text" placeholder="留空依目的地" class="text-body input input-sm w-full" />
            </div>
            <div>
              <label class="text-label block text-[#736862] mb-1">托運行李額度備註（選填）</label>
              <textarea
                aria-label="托運行李額度備註（選填）"
                v-model="state.flight.baggageNote"
                rows="3"
                placeholder="例如：托運行李 20 公斤&#10;訂位代號：ABC123"
                class="text-body input input-sm w-full resize-y"
              />
            </div>
          </div>
        </div>
      </div>

    </div>

    <!-- 右欄容器：住宿 ＋ 機場進城／租車（與左欄航班高度平衡） -->
    <div class="space-y-5">
        <!-- ② 住宿（支援多間飯店與各自入住／退房天數） -->
        <div v-if="!isLocal" class="text-desc paper-panel p-5 sm:p-6 flex flex-col justify-between gap-3">
          <h3 class="text-card font-bold text-[#3D2C24]">住宿 <span class="text-desc font-normal text-[#736862]">選填</span></h3>
          <div class="space-y-2">
            <!-- 多間飯店列表 -->
            <ul v-if="allHotels.length > 0" class="space-y-2">
              <li
                v-for="stay in allHotels"
                :key="stay.id"
                class="rounded-xl border px-3 py-2.5 space-y-1 transition-colors"
                :class="
                  tonightHotelId === stay.id
                    ? 'border-[#5E806C]/50 bg-[#DCEFE0]/65'
                    : 'border-[#DDD3C4] bg-[#FAF8F3]'
                "
              >
                <div class="flex items-start justify-between gap-1.5">
                  <div class="flex-1 min-w-0">
                    <p class="font-semibold text-[#3D2C24] min-w-0 break-words">
                      {{ stay.place.name }}
                    </p>
                    <p class="text-desc font-mono-num text-[#736862]">
                      D{{ stay.checkInDay }} 入住 → D{{ stay.checkOutDay }} 退房
                      <span
                        v-if="currentDayNumber === stay.checkOutDay"
                        class="text-[#B84A27] font-semibold ml-1"
                      >
                        · 今日退房
                      </span>
                      <span
                        v-else-if="
                          currentDayNumber >= stay.checkInDay &&
                          currentDayNumber < stay.checkOutDay
                        "
                        class="text-[#4A6B5D] font-semibold ml-1"
                      >
                        · 今晚住這裡
                      </span>
                    </p>
                    <p v-if="stay.note" class="text-desc text-[#736862] min-w-0 break-words">
                      {{ stay.note }}
                    </p>
                    <div
                      v-if="!readonly && hotelBooking(stay.id)"
                      data-testid="hotel-booking-summary"
                      class="text-desc mt-1 space-y-0.5 pl-2 text-[#385347]"
                    >
                      <p v-if="hotelBookingSummary(hotelBooking(stay.id))" class="min-w-0 break-words">
                        🔒 {{ hotelBookingSummary(hotelBooking(stay.id)) }}
                      </p>
                      <p
                        v-if="cancelDeadlineStatus(hotelBooking(stay.id))"
                        :class="{
                          'text-[#736862]': cancelDeadlineStatus(hotelBooking(stay.id))?.tone === 'past',
                          'text-[#B84A27] font-semibold': cancelDeadlineStatus(hotelBooking(stay.id))?.tone === 'soon',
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
                    class="text-[#736862] hover:text-[#B84A27] btn-h-sm btn-icon-sm"
                    aria-label="移除此飯店"
                    @click="emit('removeHotelStay', stay.id)"
                  >
                    ×
                  </button>
                </div>
                <div v-if="!readonly" class="flex flex-wrap gap-1.5 pt-0.5">
                  <button
                    type="button"
                    data-testid="hotel-booking-button"
                    class="text-desc text-[#4A6B5D] hover:underline underline-offset-2"
                    @click="bookingStayId = stay.id"
                  >
                    🔒 {{ hotelBooking(stay.id) ? "編輯訂房資料" : "填訂房資料" }}
                  </button>
                  <span class="text-[#CFC3B1]">|</span>
                  <button
                    type="button"
                    class="text-desc text-[#4A6B5D] hover:underline underline-offset-2"
                    @click="emit('addHotelToDay', 'start', stay.place)"
                  >
                    + 排本日開頭
                  </button>
                  <span class="text-[#CFC3B1]">|</span>
                  <button
                    type="button"
                    class="text-desc text-[#4A6B5D] hover:underline underline-offset-2"
                    @click="emit('addHotelToDay', 'end', stay.place)"
                  >
                    + 排本日結尾
                  </button>
                </div>
              </li>
            </ul>

            <p v-else-if="!showHotelEditor" class="text-desc text-[#736862]">
              尚未填寫住宿。先比價高評價飯店，或填入一間／多間已訂住宿。
            </p>

            <!-- 新增一間飯店表單 -->
            <div v-if="showHotelEditor && !readonly" class="space-y-2 pt-2 border-t border-[#EDE6DA]">
              <div class="text-desc grid grid-cols-2 gap-1.5 font-mono-num">
                <label class="flex items-center justify-between rounded-xl border border-[#CFC3B1] bg-[#FAF8F3] px-3 py-1.5 text-[#736862]">
                  <span>入住</span>
                  <select v-model.number="newHotelCheckInDay" class="bg-transparent text-[#3D2C24] font-semibold focus:outline-none">
                    <option v-for="d in state.days" :key="`ci-${d.dayNumber}`" :value="d.dayNumber">
                      D{{ d.dayNumber }}
                    </option>
                  </select>
                </label>
                <label class="flex items-center justify-between rounded-xl border border-[#CFC3B1] bg-[#FAF8F3] px-3 py-1.5 text-[#736862]">
                  <span>退房</span>
                  <select v-model.number="newHotelCheckOutDay" class="bg-transparent text-[#3D2C24] font-semibold focus:outline-none">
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

            <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#EDE6DA]">
              <template v-if="allHotels.length === 0">
                <a
                  :href="cityHotelAffiliateUrl"
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  class="inline-flex items-center gap-1 rounded-full border border-[#3D2C24]/25 bg-white hover:border-[#3D2C24] text-[#3D2C24] font-medium px-3.5 transition-colors btn-h-sm"
                  @click="trackEvent('click_affiliate', { offer_id: `hotel_${state.cityId}`, provider: 'Trip.com', source_page: `planner:${state.cityId}` })"
                >
                  查詢附近飯店 <ExternalIcon />
                </a>
                <button
                  v-if="!readonly"
                  type="button"
                  class="inline-flex items-center gap-1 rounded-full border border-[#3D2C24]/25 bg-white hover:border-[#3D2C24] text-[#3D2C24] font-medium px-3.5 transition-colors btn-h-sm"
                  :aria-expanded="showHotelEditor"
                  @click="showHotelEditor = !showHotelEditor"
                >
                  {{ showHotelEditor ? "收合" : "＋ 新增住宿" }} <ChevronIcon :open="showHotelEditor" />
                </button>
              </template>
              <template v-else-if="!readonly">
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-full border border-[#3D2C24]/25 bg-white hover:border-[#3D2C24] text-[#3D2C24] font-medium px-3.5 transition-colors btn-h-sm"
                  :aria-expanded="showHotelEditor"
                  @click="showHotelEditor = !showHotelEditor"
                >
                  {{ showHotelEditor ? "收合表單" : "＋ 再加一間飯店" }} <ChevronIcon :open="showHotelEditor" />
                </button>
              </template>
            </div>
          </div>
        </div>

        <!-- ③ 依移動模式智慧切換：自駕模式顯示「租車」，大眾運輸模式顯示「機場交通／接送」；放右欄住宿下方讓左右平衡 -->
        <div class="text-desc paper-panel p-5 sm:p-6 flex flex-col justify-between gap-3">
          <h3 class="text-card font-bold text-[#3D2C24]">{{ transportLabel }} <span class="text-desc font-normal text-[#736862]">選填</span></h3>
          <div class="flex flex-1 flex-col justify-between gap-3">
            <!-- 情境 A：大眾運輸模式且未填租車 → 顯示實用的機場快線／接送（自訂目的地無內建機場交通，不顯示釜山方案） -->
            <template v-if="showAirportTransit">
              <div class="space-y-1">
                <p class="font-semibold text-[#3D2C24] leading-snug">
                  {{ CITY_AIRPORT_TRANSIT_OFFER[firstCityOf(state.cityId)]?.title }}
                </p>
                <p class="text-desc text-[#736862]">
                  {{ CITY_AIRPORT_TRANSIT_OFFER[firstCityOf(state.cityId)]?.subtitle }}
                </p>
              </div>

              <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#EDE6DA]">
                <a
                  v-if="cityAirportTransitUrl"
                  :href="cityAirportTransitUrl"
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  class="inline-flex items-center gap-1 rounded-full border border-[#3D2C24]/25 bg-white hover:border-[#3D2C24] text-[#3D2C24] font-medium px-3.5 transition-colors btn-h-sm"
                  @click="trackEvent('click_affiliate', { offer_id: `airport_transit_${state.cityId}`, provider: 'Trip.com', source_page: `planner:${state.cityId}` })"
                >
                  查詢機場交通 <ExternalIcon />
                </a>
                <button
                  v-if="!readonly"
                  type="button"
                  class="text-desc text-[#736862] hover:text-[#3D2C24] underline underline-offset-4 px-1"
                  @click="emit('startEditCarRental')"
                >
                  改成填寫租車
                </button>
              </div>
            </template>

            <!-- 情境 B：自駕模式或已填寫租車 → 顯示租車管理／比價 -->
            <template v-else>
              <div class="space-y-1">

                <div v-if="state.carRental && !showCarEditor" class="space-y-0.5 text-[#3D2C24]">
                  <p class="font-semibold min-w-0 break-words">
                    {{ state.carRental.company || "自駕租車" }}
                  </p>
                  <p class="text-desc font-mono-num text-[#736862] min-w-0 break-words">
                    {{ state.carRental.pickupLocation }} · {{ state.carRental.pickupTime }}–{{ state.carRental.returnTime }}
                  </p>
                  <p v-if="state.carRental.note" class="text-desc text-[#736862] min-w-0 break-words">
                    {{ state.carRental.note }}
                  </p>
                </div>
                <p v-else-if="!state.carRental" class="text-desc text-[#736862]">
                  尚未填寫租車資訊，可直接查詢機場取車或填入已預訂資料。
                </p>

                <!-- 租車自填表單 -->
                <div v-if="showCarEditor && state.carRental && !readonly" class="space-y-1.5 pt-1">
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
                  <div class="grid grid-cols-2 gap-1.5">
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
              </div>

              <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#EDE6DA]">
                <template v-if="!state.carRental">
                  <a
                    :href="cityCarAffiliateUrl"
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    class="inline-flex items-center gap-1 rounded-full border border-[#3D2C24]/25 bg-white hover:border-[#3D2C24] text-[#3D2C24] font-medium px-3.5 transition-colors btn-h-sm"
                    @click="trackEvent('click_affiliate', { offer_id: `car_${state.cityId}`, provider: 'Trip.com', source_page: `planner:${state.cityId}` })"
                  >
                    查詢機場租車 <ExternalIcon />
                  </a>
                  <button
                    v-if="!readonly"
                    type="button"
                    class="inline-flex items-center gap-1 rounded-full border border-[#3D2C24]/25 bg-white hover:border-[#3D2C24] text-[#3D2C24] font-medium px-3.5 transition-colors btn-h-sm"
                    @click="emit('startEditCarRental')"
                  >
                    ＋ 填寫租車
                  </button>
                </template>
                <template v-else-if="!readonly">
                  <button
                    type="button"
                    class="rounded-full border border-[#3D2C24]/25 bg-white hover:border-[#3D2C24] text-[#3D2C24] font-medium px-3.5 transition-colors btn-h-sm"
                    @click="showCarEditor = !showCarEditor"
                  >
                    {{ showCarEditor ? "完成" : "編輯" }}
                  </button>
                  <button
                    type="button"
                    class="text-[#736862] hover:text-[#B84A27] px-2 btn-h-sm"
                    @click="emit('clearCarRental')"
                  >
                    清除
                  </button>
                </template>
              </div>
            </template>
          </div>
        </div>
    </div>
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
