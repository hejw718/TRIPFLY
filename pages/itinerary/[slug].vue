<script setup lang="ts">
import AppIcon from "~/components/ui/AppIcon.vue";
import CloseIcon from "~/components/ui/CloseIcon.vue";
import { lockBodyScroll, unlockBodyScroll } from "~/composables/useBodyScrollLock";
import { noteLines } from "~/utils/tipLines";
import { UNLOCATED_SEGMENT_LABEL } from "~/utils/segmentDisplay";
import { dayRouteMapTitle } from "~/utils/autoDayTitle";
import BottomSheet from "~/components/ui/BottomSheet.vue";
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import Time24Input from "~/components/ui/Time24Input.vue";
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import BoardingPassCards from "~/components/planner/BoardingPassCards.vue";
import FlightTimelineEvent from "~/components/planner/FlightTimelineEvent.vue";
import ShoppingCouponHint from "~/components/ui/ShoppingCouponHint.vue";
import PlaceMapLink from "~/components/ui/PlaceMapLink.vue";
import AffiliateCompareButtons from "~/components/ui/AffiliateCompareButtons.vue";
import { flightEventsForDay, type FlightTimelineEvent as FlightEvent } from "~/utils/flightTimeline";
import { shouldShowBoardingPass } from "~/data/sampleFlights";
import { PUBLIC_ITINERARIES } from "~/data/itineraries";
import { pickRelatedItineraries } from "~/utils/relatedItineraries";
import { getPlaceById } from "~/data/places";
import { getRecommendedPlaceById } from "~/data/recommendedPlaces";
import { getCityGuideByCityId } from "~/data/guides";
import { SAMPLE_CITY_HOTELS } from "~/data/sampleHotels";
import { buildHotelSearchUrl, directTicketLinksFor, type AffiliateProvider } from "~/config/affiliates";
import { buildEsimOfferGroups } from "~/utils/esimOffers";
import ItineraryQuickEssentials, { type QuickEssentialItem } from "~/components/itinerary/ItineraryQuickEssentials.vue";
import { stopAffiliateHintsForDay, type StopAffiliateHint } from "~/utils/stopAffiliateHints";
import { collectStopTicketSummary } from "~/utils/itineraryTicketSummary";
import { resolveDestinationProfile } from "~/utils/destination";
import {
  airportWaitSummary,
  describeSegmentPlain,
  encodePlannerSharePayload,
  estimateTravelMinutes,
  specificTransitLabel,
  formatDurationZh,
  inferStopMealLabel,
  isAirportPlace,
} from "~/utils/routeMath";
import { formatPublishDate, itineraryPublishDate } from "~/utils/publishDate";
import { resolveAuthorInitial, resolveAuthorThreadsUrl } from "~/utils/authorLink";
import { parseDayQuery, withDayQuery } from "~/utils/deepLinkDay";
import { buildPlannerStateFromItinerary, passesForDay } from "~/utils/copyItinerary";
import { extractRouteDay, insertRouteDay } from "~/utils/routeDayInsert";
import AddDayToTripSheet from "~/components/itinerary/AddDayToTripSheet.vue";
import { formatOpenHoursLabel } from "~/utils/openHours";
import { displayCategoryLabel } from "~/utils/categoryLabel";
import { getItineraryCover } from "~/utils/itineraryCover";
import { isDayTripItinerary, isLocalItinerary } from "~/utils/tripKind";
import { partyLabelForItinerary } from "~/utils/partyLabel";
import { breadcrumbDestinationLabel } from "~/utils/breadcrumbLabel";
import { dayBudgetBreakdown } from "~/utils/dayBudget";
import { inferSegmentPass, segmentTicketLabel } from "~/utils/segmentPassLabel";
import { passBuyWhere } from "~/utils/passBuyWhere";
import { resolvePassRule } from "~/utils/passRules";
import {
  classifyPass,
  dedupeCoveredStops,
  passCoverageNote,
  passCoversStop,
  getStopTicketStatus,
} from "~/utils/ticketBinding";
import type {
  ItineraryPassItem,
  Place,
  PlannerState,
  PublicItinerary,
} from "~/types/travel";

const route = useRoute();
const router = useRouter();
const { trackEvent } = useAnalytics();

const slug = computed(() => String(route.params.slug || ""));
// 透過伺服器 API 取得公開行程（同時支援站方精選與旅人自願公開分享）
const { data: itinerary, error: fetchError } = await useFetch<PublicItinerary>(
  () => `/api/itineraries/${slug.value}`,
);

if (fetchError.value || !itinerary.value) {
  throw createError({
    statusCode: 404,
    statusMessage: "找不到對應的公開行程頁面",
  });
}

// 舊 slug（城市段更正前分享出去的連結）轉到正式 slug，query 原樣保留
if (itinerary.value.slug !== slug.value) {
  await navigateTo(
    { path: `/itinerary/${itinerary.value.slug}`, query: route.query },
    { replace: true, redirectCode: 301 },
  );
}

// 登機證與時差：站方攻略照舊；社群行程作者有填航班才顯示，沒填不拿示範航班冒充；
// 當地路線（一日遊、Pass 路線）跟航班無關，不顯示
const isLocalRoute = computed(() => isLocalItinerary(itinerary.value));
const showBoardingPass = computed(() =>
  !isLocalRoute.value &&
  shouldShowBoardingPass(itinerary.value?.isCommunity, itinerary.value?.flight),
);

const selectedMapDay = ref<number | "all">(1);
const activeQuickTab = ref<string>("route-overview");
const highlightedPlaceId = ref<string | null>(null);
const highlightedPassId = ref<string | null>(null);
let passHighlightTimer: ReturnType<typeof setTimeout> | null = null;
const isProgrammaticScroll = ref(false);
let scrollLockTimer: ReturnType<typeof setTimeout> | null = null;

// 點擊快速 Tab 平滑跳轉到指定區塊（含頂部導覽高度補償，並同步切換右側地圖天數）
function jumpToSection(
  sectionId: string,
  dayNum?: number,
  behavior: ScrollBehavior = "smooth",
) {
  activeQuickTab.value = sectionId;
  if (typeof dayNum === "number") {
    selectedMapDay.value = dayNum;
    // 同步 ?day=N 到網址（utm 等參數保留），分享出去直接開該天
    if (String(route.query.day ?? "") !== String(dayNum)) {
      void router.replace({ query: withDayQuery(route.query, dayNum) });
    }
  }
  if (import.meta.client) {
    isProgrammaticScroll.value = true;
    if (scrollLockTimer) clearTimeout(scrollLockTimer);
    scrollLockTimer = setTimeout(() => {
      isProgrammaticScroll.value = false;
    }, 650);

    const el = document.getElementById(sectionId);
    if (el) {
      // 扣除吸頂主導覽＋快速跳轉列的實際高度，票券卡才不會被蓋住或跳過頭
      const headerH = document.querySelector("header")?.getBoundingClientRect().height || 0;
      const quickNavH = document.getElementById("itinerary-quick-nav")?.getBoundingClientRect().height || 0;
      const top = el.getBoundingClientRect().top + window.scrollY - headerH - quickNavH - 12;
      window.scrollTo({ top: Math.max(0, top), behavior });
      if (sectionId.startsWith("pass-")) {
        highlightedPassId.value = sectionId.slice("pass-".length);
        if (passHighlightTimer) clearTimeout(passHighlightTimer);
        passHighlightTimer = setTimeout(() => {
          highlightedPassId.value = null;
        }, 2400);
      }
    }
  }
}

// 捲動頁面時自動追蹤目前所在段落，即時更新 JUMP TO 高亮頁籤
function updateActiveTabOnScroll() {
  if (!import.meta.client || isProgrammaticScroll.value || !itinerary.value) return;

  const sectionIds: string[] = ["route-overview"];
  itinerary.value.days.forEach((d) => {
    sectionIds.push(`day-${d.dayNumber}`);
  });
  if (displayPasses.value.length > 0 || stopTicketSummary.value.length > 0 || esimGroups.value.length > 0) {
    sectionIds.push("passes");
  }
  sectionIds.push("faq");

  // 捲動接近頁面底部時，直接亮起最後一段（常見問題）
  const nearBottom =
    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 80;
  if (nearBottom && sectionIds.length > 0) {
    activeQuickTab.value = sectionIds[sectionIds.length - 1];
    return;
  }

  // 以吸頂導覽列下方 170px 作為閱讀基準線，找出目前正在閱讀的段落
  const offset = 170;
  let currentId = sectionIds[0] || "day-1";
  for (const id of sectionIds) {
    const el = document.getElementById(id);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.top <= offset) {
      currentId = id;
    }
  }
  activeQuickTab.value = currentId;
}

// 目前段落的標籤自動捲進標籤列可視範圍（D7 這種在畫面外的也要跟上）
// 只水平捲動標籤列容器本身，絕不使用 scrollIntoView，避免進頁或切換時連帶把整頁垂直往下滑
watch(activeQuickTab, (tab) => {
  if (!import.meta.client) return;
  nextTick(() => {
    const tabEl = document.querySelector<HTMLElement>(`[data-quick-tab="${tab}"]`);
    const container = tabEl?.parentElement;
    if (!tabEl || !container) return;
    const targetLeft = tabEl.offsetLeft - (container.clientWidth - tabEl.clientWidth) / 2;
    container.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
  });
});

onMounted(() => {
  if (!import.meta.client) return;
  trackEvent("guide_view", { guide_type: "itinerary", city: itinerary.value?.cityId || "" });
  // 深連結 ?day=N：打開直接捲到該天（不平滑，避免從頁首滑很久）；
  // 格式錯誤或超出範圍就照常開頁
  const deepDay = parseDayQuery(
    route.query.day,
    (itinerary.value?.days || []).map((d) => d.dayNumber),
  );
  if (deepDay !== null) {
    nextTick(() => jumpToSection(`day-${deepDay}`, deepDay, "auto"));
  } else {
    updateActiveTabOnScroll();
  }
  window.addEventListener("scroll", updateActiveTabOnScroll, { passive: true });
});

onBeforeUnmount(() => {
  if (!import.meta.client) return;
  window.removeEventListener("scroll", updateActiveTabOnScroll);
  if (scrollLockTimer) clearTimeout(scrollLockTimer);
  if (passHighlightTimer) clearTimeout(passHighlightTimer);
});

// 點擊右側地圖或圖例景點時，直接跳轉並高亮左側該景點節點
function handleSelectMapPlace(place: Place) {
  highlightedPlaceId.value = place.id;
  if (import.meta.client) {
    const el = document.getElementById(`stop-${place.id}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }
  setTimeout(() => {
    if (highlightedPlaceId.value === place.id) {
      highlightedPlaceId.value = null;
    }
  }, 1800);
}

// 旅人投稿的地點快照優先（自訂站不在內建庫），其次內建地點庫
function resolveStopPlace(placeId: string): Place | undefined {
  return (
    itinerary.value?.customPlaces?.find((place) => place.id === placeId) ||
    getPlaceById(placeId) ||
    (getRecommendedPlaceById(placeId) as Place | undefined)
  );
}

// 地圖清單停留分鐘用作者實際排的 stayMinutes（快照值），不用地點庫預設值；
// 舊快照沒存 stayMinutes 時用起訖時間差推，兩者都沒有才退回地點預設。
function actualStayMinutes(
  day: PublicItinerary["days"][number],
  stopIdx: number,
): number | undefined {
  const stop = day.stops[stopIdx];
  if (!stop) return undefined;
  if (typeof stop.stayMinutes === "number" && stop.stayMinutes > 0) {
    return stop.stayMinutes;
  }
  const start = stop.startTime ? hhmmToMin(stop.startTime) : NaN;
  const end = stop.endTime ? hhmmToMin(stop.endTime) : NaN;
  if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
    return end - start;
  }
  return resolveStopPlace(stop.placeId)?.stayMinutes;
}

const mapEntries = computed(() => {
  if (!itinerary.value) return [];
  const targetDays =
    selectedMapDay.value === "all"
      ? itinerary.value.days
      : itinerary.value.days.filter(
          (d) => d.dayNumber === selectedMapDay.value,
        );
  return targetDays.flatMap((day) =>
    day.stops.flatMap((stop, stopIdx) => {
      const place = resolveStopPlace(stop.placeId);
      if (!place) return [];
      return [
        {
          place: stop.name ? { ...place, name: stop.name } : place,
          stayMinutes: actualStayMinutes(day, stopIdx),
        },
      ];
    }),
  );
});

const mapPlaces = computed<Place[]>(() => mapEntries.value.map((e) => e.place));
const mapStayMinutes = computed<(number | undefined)[]>(() =>
  mapEntries.value.map((e) => e.stayMinutes),
);

// 只有真的有該城市懶人包才連過去；沒有就連列表頁，絕不連錯城市
const relatedGuide = computed(() =>
  itinerary.value ? getCityGuideByCityId(itinerary.value.cityId) : undefined,
);
const relatedGuideHref = computed(() =>
  relatedGuide.value ? `/guides/${relatedGuide.value.citySlug}` : "/guides",
);

const runtimeConfig = useRuntimeConfig();
// 右側欄只放廣告：沒設定側欄廣告時不留空欄，行程直接滿版（與頁首同寬）
const showSidebarAd = computed(() =>
  Boolean(String(runtimeConfig.public.adsenseClientId || "").trim() && String(runtimeConfig.public.adsenseSlotSidebar || "").trim()),
);
const siteUrl = String(
  runtimeConfig.public.siteUrl || "https://tripfly.pages.dev",
).replace(/\/+$/, "");

const CITY_OG_IMAGES: Record<string, string> = {
  tokyo: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=1200&q=80",
  kansai: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80",
  busan: "https://commons.wikimedia.org/wiki/Special:FilePath/Gamcheon_Culture_Village.jpg?width=1200",
  seoul: "https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=1200&q=80",
  okinawa: "https://images.unsplash.com/photo-1590523741831-ab7e8b8f9c7f?auto=format&fit=crop&w=1200&q=80",
  shikoku: "https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=1200&q=80",
};

const CITY_STAY_TIPS: Record<string, string> = {
  busan: "建議住西面站（1・2號線交會，往返東西釜山最省時）或海雲台海景區",
  seoul: "建議住明洞／乙支路三街（逛街換錢方便）或弘大（機場線直達）",
  kansai: "建議全程住大阪難波或梅田，免天天換飯店、往返京都神戶都在 50 分內",
  tokyo: "建議住上野（Skyliner 41分直達）或新宿／銀座地鐵樞紐",
  okinawa: "建議前段住北谷美國村或恩納海景飯店，最後一晚住那霸國際通",
  shikoku: "建議搭配高松市區飯店與道後溫泉一泊二食旅館",
};

const ogImageUrl = computed(() => {
  const raw = itinerary.value
    ? getItineraryCover(itinerary.value)
    : CITY_OG_IMAGES.kansai;
  return raw.startsWith("/") ? `${siteUrl}${raw}` : raw;
});

const publishDateLabel = computed(() =>
  itinerary.value ? formatPublishDate(itinerary.value) : "",
);

// 自動生成的 SEO 罐頭描述（如「XXX 分享的 東京 5 日行程安排，附完整逐日動線與時間。」）
// 跟大標題與作者列重複，頁首不再印出；人工撰寫的簡介才顯示。
const showHeroDescription = computed(() => {
  // 心得與站方說明擇一：有站方說明（作者卡顯示）就不在標題下重複顯示心得
  if (itinerary.value?.authorBio) return false;
  const desc = (itinerary.value?.seoDescription || "").trim();
  if (!desc) return false;
  if (/分享的 .+ 日行程安排/.test(desc)) return false;
  return true;
});

useSeoMeta({
  title: () => itinerary.value?.seoTitle || "公開行程攻略",
  description: () => itinerary.value?.seoDescription || "",
  ogTitle: () => itinerary.value?.seoTitle || "",
  ogDescription: () => itinerary.value?.seoDescription || "",
  ogUrl: () => `${siteUrl}/itinerary/${slug.value}`,
  ogImage: () => ogImageUrl.value,
  twitterImage: () => ogImageUrl.value,
  ogType: "article",
});

useHead(() => {
  if (!itinerary.value) return {};
  const pageUrl = `${siteUrl}/itinerary/${itinerary.value.slug}`;
  const tripSchema = {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: itinerary.value.title,
    description: itinerary.value.seoDescription,
    touristType: itinerary.value.travelStyle,
    ...(itineraryPublishDate(itinerary.value)
      ? { datePublished: itineraryPublishDate(itinerary.value) }
      : {}),
    image: ogImageUrl.value,
    url: pageUrl,
    itinerary: {
      "@type": "ItemList",
      numberOfItems: itinerary.value.days.length,
      itemListElement: itinerary.value.days.map((day) => ({
        "@type": "ListItem",
        position: day.dayNumber,
        name: `Day ${day.dayNumber}: ${day.title}`,
        description: day.summary,
      })),
    },
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: itinerary.value.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "直直走 SmoothWay 首頁",
        item: `${siteUrl}/`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "行程攻略",
        item: `${siteUrl}/itinerary`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: itinerary.value.title,
        item: pageUrl,
      },
    ],
  };

  return {
    link: [{ rel: "canonical", href: pageUrl }],
    script: [
      { type: "application/ld+json", innerHTML: JSON.stringify(tripSchema) },
      { type: "application/ld+json", innerHTML: JSON.stringify(faqSchema) },
      { type: "application/ld+json", innerHTML: JSON.stringify(breadcrumbSchema) },
    ],
  };
});

// 時間軸標籤與底部票券卡共用同一份顯示資料（名稱、DOM id 一致，不上下矛盾）
const displayPasses = computed<ItineraryPassItem[]>(() =>
  (itinerary.value?.recommendedPasses || []).map(displayPass),
);

// 單點景點票彙整：快照只存周遊券，膠囊列車／纜車／水族館這類票
// 依實際站點即時推導（與站卡同一套規則），舊快照不用重新發布。
const stopTicketSummary = computed(() =>
  itinerary.value
    ? collectStopTicketSummary({
        days: itinerary.value.days,
        cityName: itinerary.value.cityName,
        passes: displayPasses.value,
        subId: `itinerary_stop_ticket_${slug.value}`,
        resolvePlace: resolveStopPlace,
      })
    : [],
);

function handleStopTicketClick(key: string, provider: AffiliateProvider) {
  trackEvent("click_affiliate", {
    offer_id: `stop_ticket_${key}`,
    provider,
    source_page: `itinerary_stop_ticket:${slug.value}`,
  });
}

// 套票適用天數判斷與範本複製邏輯共用 utils/copyItinerary
function getPassesForDay(dayNumber: number): ItineraryPassItem[] {
  if (!itinerary.value) return [];
  return passesForDay(itinerary.value, dayNumber);
}

// 複製到我的行程前的輕量彈窗：讓使用者補填自己的出發日期與航班（皆可略過）
const showCopyModal = ref(false);
watch(showCopyModal, (open) => {
  if (open) lockBodyScroll(); else unlockBodyScroll();
});
onBeforeUnmount(() => { if (showCopyModal.value) unlockBodyScroll(); });
const topCopyBtn = ref<HTMLElement | null>(null);
const showFloatingCopy = ref(false);
let copyObserver: IntersectionObserver | null = null;
onMounted(() => {
  if (!import.meta.client || !topCopyBtn.value) return;
  copyObserver = new IntersectionObserver(
    ([entry]) => {
      showFloatingCopy.value = !entry.isIntersecting && entry.boundingClientRect.top < 0;
    },
    { threshold: 0 },
  );
  copyObserver.observe(topCopyBtn.value);
});
watch(showFloatingCopy, (v) => {
  if (!import.meta.client) return;
  if (v) document.documentElement.style.setProperty("--floating-copy-h", "56px");
  else document.documentElement.style.removeProperty("--floating-copy-h");
});
onBeforeUnmount(() => {
  copyObserver?.disconnect();
  if (import.meta.client) document.documentElement.style.removeProperty("--floating-copy-h");
});
const copyStartDate = ref("");
const copyOutboundFlightNo = ref("");
const copyArrivalTime = ref("");
const copyReturnFlightNo = ref("");
const copyDepartureTime = ref("");

function getDefaultFutureDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function handleCopyToPlanner() {
  if (!itinerary.value) return;
  copyStartDate.value = getDefaultFutureDate();
  copyOutboundFlightNo.value = "";
  copyArrivalTime.value = "";
  copyReturnFlightNo.value = "";
  copyDepartureTime.value = "";
  showCopyModal.value = true;
}

function confirmCopyToPlanner(skipPersonalInfo = false) {
  if (!itinerary.value) return;
  const hasFlightInput =
    !skipPersonalInfo &&
    !isLocalRoute.value &&
    Boolean(
      copyOutboundFlightNo.value.trim() ||
        copyArrivalTime.value.trim() ||
        copyReturnFlightNo.value.trim() ||
        copyDepartureTime.value.trim(),
    );

  const state: PlannerState = buildPlannerStateFromItinerary(itinerary.value, {
    startDate:
      !skipPersonalInfo && copyStartDate.value.trim()
        ? copyStartDate.value.trim()
        : undefined,
    flight: hasFlightInput
      ? {
          outboundFlightNo: copyOutboundFlightNo.value.trim() || undefined,
          arrivalTime: copyArrivalTime.value.trim() || "12:00",
          returnFlightNo: copyReturnFlightNo.value.trim() || undefined,
          departureTime: copyDepartureTime.value.trim() || "18:00",
        }
      : undefined,
  });

  trackEvent("copy_itinerary", {
    slug: itinerary.value.slug,
    city: itinerary.value.cityId,
  });
  trackEvent("trip_create_start", { entry: "guide_copy", city: itinerary.value.cityId });

  showCopyModal.value = false;
  const token = encodePlannerSharePayload(state);
  // 匯入後直接看時間軸：那是使用者要的東西，行程設定在上方步驟列點一下就到
  router.push(`/planner/${state.id}?data=${token}&step=3`);
}

// 「把這天加到我的行程」：選自己的行程 → 到規劃器選放第幾天；或只用這天開新行程
const addDayNumber = ref<number | null>(null);
function pickTripForDay(tripId: string) {
  if (!itinerary.value || addDayNumber.value === null) return;
  const dayNumber = addDayNumber.value;
  trackEvent("add_day_to_trip", { slug: itinerary.value.slug, day: dayNumber, target: "existing" });
  addDayNumber.value = null;
  router.push(
    `/planner/${encodeURIComponent(tripId)}?step=3&addFrom=${encodeURIComponent(itinerary.value.slug)}&addDay=${dayNumber}`,
  );
}
function newTripFromDay() {
  if (!itinerary.value || addDayNumber.value === null) return;
  const dayNumber = addDayNumber.value;
  const route = extractRouteDay(itinerary.value, dayNumber);
  if (!route) return;
  const base = buildPlannerStateFromItinerary(itinerary.value);
  const plan = {
    ...base,
    id: `copy-${itinerary.value.slug}-d${dayNumber}`,
    title: `${itinerary.value.cityName}：${route.title}`,
    // 只拿一天開新行程＝當地路線：不帶航班，也不會提醒補回程機場
    tripKind: "local",
    flight: undefined,
    customPlaces: [],
    days: [],
  } as typeof base;
  insertRouteDay(plan, route, { mode: "new-end" });
  trackEvent("add_day_to_trip", { slug: itinerary.value.slug, day: dayNumber, target: "new" });
  trackEvent("trip_create_start", { entry: "guide_day_new", city: itinerary.value.cityId });
  addDayNumber.value = null;
  router.push(`/planner/${plan.id}?data=${encodePlannerSharePayload(plan)}&step=3`);
}

function getNextSegmentHint(
  stops: { placeId: string; transportHint?: string; transportToNext?: { modeLabel: string; minutes: number; gapMinutes: number } }[],
  index: number,
) {
  if (index >= stops.length - 1) return null;
  const actual = stops[index].transportToNext;
  if (actual) {
    const fromPlace = resolveStopPlace(stops[index].placeId);
    const toPlace = resolveStopPlace(stops[index + 1].placeId);
    return {
      // 舊快照只存泛稱「大眾運輸」時，有已知路線就補具體搭法（糸島直達巴士那種）
      modeLabel:
        fromPlace && toPlace
          ? specificTransitLabel(fromPlace, toPlace, actual.modeLabel)
          : actual.modeLabel,
      minutes: actual.minutes,
      gapMinutes: actual.gapMinutes,
      distanceKm: null as number | null,
      isVerified: true,
      plainText: describeSegmentPlain({
        fromName: (stops[index] as { name?: string }).name || fromPlace?.name || "",
        toName: (stops[index + 1] as { name?: string }).name || toPlace?.name || "",
        modeLabel: actual.modeLabel,
        minutes: actual.minutes,
        isVerified: true,
      }),
    };
  }
  const current = resolveStopPlace(stops[index].placeId);
  const next = resolveStopPlace(stops[index + 1].placeId);
  if (!current || !next || (!current.lat && !current.lng) || (!next.lat && !next.lng)) return null;
  const hintText = stops[index].transportHint || "";
  const selfDrive =
    /自駕|開車/.test(hintText) ||
    (/自駕/.test(itinerary.value?.transportMode || "") &&
      !/地鐵|公車|巴士|JR|電車|單軌/.test(hintText));
  const estimated = estimateTravelMinutes(current, next, selfDrive ? "car" : "transit");
  const est = selfDrive ? { ...estimated, modeLabel: "自駕" } : estimated;
  return {
    ...est,
    gapMinutes: 0,
    plainText: describeSegmentPlain({
      fromName: (stops[index] as { name?: string }).name || current.name,
      toName: (stops[index + 1] as { name?: string }).name || next.name,
      modeLabel: est.modeLabel,
      minutes: est.minutes,
      distanceKm: est.distanceKm,
      isVerified: est.isVerified,
    }),
  };
}


// 路段精準綁票：作者逐段標記優先；編輯行程只推真正適用的路段，
// 景點票不綁路段、租車只綁自駕段、市區卡不綁機場段。
function segmentPassFor(
  day: PublicItinerary["days"][number],
  index: number,
  resolveDisplay = true,
): ItineraryPassItem | undefined {
  if (!itinerary.value || index >= day.stops.length - 1) return undefined;
  const actual = day.stops[index].transportToNext;
  if (actual?.passId) {
    const raw = itinerary.value.recommendedPasses.find((p) => p.id === actual.passId);
    return raw && resolveDisplay ? displayPass(raw) : raw;
  }
  if (actual) return undefined;
  const hint = getNextSegmentHint(day.stops, index);
  const pass = inferSegmentPass(passesForDay(itinerary.value, day.dayNumber), {
    modeLabel: `${hint?.modeLabel || ""} ${day.stops[index].transportHint || ""}`,
    fromName: day.stops[index].name || resolveStopPlace(day.stops[index].placeId)?.name || "",
    toName: day.stops[index + 1].name || resolveStopPlace(day.stops[index + 1].placeId)?.name || "",
    distanceKm: hint?.distanceKm,
    fromCity: resolveStopPlace(day.stops[index].placeId)?.cityName,
    toCity: resolveStopPlace(day.stops[index + 1].placeId)?.cityName,
  });
  return pass && resolveDisplay ? displayPass(pass) : pass;
}

// 站點票券膠囊（不用 emoji）：周遊券寫「適用：…」，單點門票與付費景點寫「需購票…」。
function stopTicketTag(
  day: PublicItinerary["days"][number],
  index: number,
): { label: string; passId?: string } | null {
  const stop = day.stops[index];
  if (!stop || !itinerary.value) return null;
  const place = resolveStopPlace(stop.placeId);
  const stopInfo = {
    placeId: stop.placeId,
    name: stop.name || place?.name || stop.placeId,
    category: stop.category || place?.category,
    tags: place?.tags,
    estimatedCostTwd: place?.estimatedCostTwd,
    note: stop.note,
  };
  // 看公開攻略的人沒有買任何票（displayPasses 是作者的），所以 activePassIds 傳空：
  // 主標籤維持「需購票」，作者用的那張降成補充提示「適用：大阪周遊卡」。
  const status = getStopTicketStatus(stopInfo, displayPasses.value, []);
  return status.label
    ? { label: [status.label, status.hint].filter(Boolean).join("・"), passId: status.pass?.id }
    : null;
}

// 連接線小標籤：只留方式＋分鐘（完整白話句收進 title），空檔另小字標示，
// 旁邊再標這段用什麼票（用氣候同行卡／用JR PASS／單程票）
function segmentConnectorLabel(
  day: PublicItinerary["days"][number],
  index: number,
): {
  label: string;
  gapMinutes: number;
  title: string;
  ticketLabel: string | null;
  passId?: string;
  pass?: ReturnType<typeof segmentPassFor>;
  buyUrl?: string;
  buyProvider?: AffiliateProvider;
  buyLabel?: string;
} | null {
  const stops = day.stops;
  if (index >= stops.length - 1) return null;
  const hint = getNextSegmentHint(stops, index);
  const transportHint = stops[index].transportHint?.trim();
  if (!hint && !transportHint) return null;

  let mode = hint?.modeLabel || "";
  let minutes = hint?.minutes || 0;
  let approx = hint ? !hint.isVerified : false;

  // 編輯行程的 transportHint 寫了實際搭法與總分鐘，優先擷取方式與最後一個時長
  if (transportHint && !stops[index].transportToNext) {
    const modeKeywords: Array<[string, string]> = [
      ["計程車", "計程車"],
      ["地鐵", "地鐵"],
      ["社區小巴", "小巴"],
      ["機場巴士", "機場巴士"],
      ["巴士", "巴士"],
      ["公車", "公車"],
      ["JR", "JR"],
      ["電鐵", "電鐵"],
      ["纜車", "纜車"],
      ["步行", "步行"],
      ["自駕", "自駕"],
      ["特急", "特急"],
    ];
    const found = modeKeywords
      .map(([keyword, label]) => ({ label, at: transportHint.indexOf(keyword) }))
      .filter((entry) => entry.at >= 0)
      .sort((a, b) => a.at - b.at)
      .map((entry) => entry.label)
      .filter((label, i, all) => all.indexOf(label) === i)
      .filter((label, _i, all) => !(label === "巴士" && all.includes("機場巴士")));
    if (found.includes("特急") && (found.includes("JR") || found.includes("電鐵"))) {
      const base = found.includes("JR") ? "JR" : "電鐵";
      found.splice(found.indexOf(base), 1, `${base}特急`);
      found.splice(found.indexOf("特急"), 1);
    }
    if (found.length) mode = found.slice(0, 2).join("／");
    const durations = [
      ...transportHint.matchAll(/(\d+)\s*小時(?:\s*(\d+)\s*分)?|(\d+)\s*分鐘/g),
    ];
    const last = durations[durations.length - 1];
    if (last) {
      minutes = last[3]
        ? Number(last[3])
        : Number(last[1]) * 60 + Number(last[2] || 0);
      approx = transportHint.includes("約");
    }
  }

  const gapMinutes = hint?.gapMinutes || 0;
  const title =
    transportHint ||
    `${hint?.plainText || ""}${gapMinutes ? `，中間空出 ${gapMinutes} 分鐘` : ""}`;
  if (/待確認|尚未定位/.test(mode)) {
    return { label: UNLOCATED_SEGMENT_LABEL, gapMinutes, title, ticketLabel: null };
  }
  // 舊快照合併標籤依實際 mode 還原：car 自駕、taxi 計程車；無 mode 資料才退回計程車
  const actualMode = stops[index].transportToNext?.mode;
  mode = mode
    .replace(/（(?:估算|即時路況|最多[^）]*)[^）]*）/g, "")
    .replace(/\s*\/\s*/g, "／")
    .replace(/計程車／自駕|自駕／計程車/g, actualMode === "car" ? "自駕" : "計程車")
    .replace("地鐵／大眾運輸", "大眾運輸")
    .trim();
  const duration =
    minutes > 0
      ? `${approx ? "約" : ""}${formatDurationZh(minutes).replace(/\s/g, "")}`
      : "";
  const label = [mode, duration].filter(Boolean).join(" ");
  if (!label) return null;

  // 票券標籤：只綁精準路段；自駕連接線本身已寫「自駕」，不重複一顆膠囊。
  const actual = stops[index].transportToNext;
  const modeText = `${mode} ${transportHint || ""}`;
  const hasTransitKeyword = /地鐵|公車|巴士|線|JR|電車|特急|纜車|單軌/.test(modeText);
  const ticketMode = actual?.mode
    || (/步行/.test(modeText) && !hasTransitKeyword
      ? "walk"
      : /計程車|自駕/.test(modeText) && !hasTransitKeyword
        ? "car"
        : "transit");
  const pass = segmentPassFor(day, index);
  const rawTicketLabel = segmentTicketLabel(ticketMode, pass, modeText);
  const ticketLabel =
    rawTicketLabel === "自駕" && label.startsWith("自駕") ? null : rawTicketLabel;
  const directLink = pass ? getPassProviderLinks(pass)[0] : undefined;
  return {
    label,
    gapMinutes,
    title,
    ticketLabel,
    passId: pass?.id,
    pass,
    buyUrl: directLink?.url,
    buyProvider: directLink?.provider,
    buyLabel: directLink ? `${directLink.label} ↗` : undefined,
  };
}

// 每日餐飲門票拆項（每人估算）：依當天站點與用餐時段拆，總額對齊每日預算
function dayBudgetItems(day: PublicItinerary["days"][number]) {
  if (!day.estimatedFoodTicketTwd) return [];
  return dayBudgetBreakdown(
    day.stops.map((stop) => {
      const place = resolveStopPlace(stop.placeId);
      return {
        name: stop.name || place?.name || stop.placeId,
        category: stop.category || place?.category,
        tags: place?.tags,
        startTime: stop.startTime,
        note: stop.note,
        estimatedCostTwd: place?.estimatedCostTwd,
      };
    }),
    day.estimatedFoodTicketTwd,
  );
}

// ── 航班併入時間序 ──────────────────────────────────────────────
// 作者航班不再只放在獨立區塊：去程插在第 1 天站點之前、回程插在
// 最後一天站點之後，照時間排序；航班不編號、不算站數。
// 資料來自已存的公開快照（flight 欄位），渲染修正即可，不需重新投稿；
// 只有作者當初沒填的出發／抵達時間（例如台灣起飛時間）才需要補填後重新公開。
type DayTimelineItem =
  | { kind: "flight"; key: string; sortMin: number; event: FlightEvent }
  | { kind: "stop"; key: string; sortMin: number; stop: PublicItinerary["days"][number]["stops"][number]; stopIdx: number };

function hhmmToMin(hhmm?: string): number {
  if (!hhmm) return 0;
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function dayTimelineItems(day: PublicItinerary["days"][number]): DayTimelineItem[] {
  const items: DayTimelineItem[] = day.stops.map((stop, stopIdx) => ({
    kind: "stop" as const,
    key: `stop-${day.dayNumber}-${stop.placeId}-${stopIdx}`,
    sortMin: hhmmToMin(stop.startTime),
    stop,
    stopIdx,
  }));
  if (itinerary.value?.isCommunity && itinerary.value.flight) {
    for (const event of flightEventsForDay(
      itinerary.value.flight,
      day.dayNumber,
      itinerary.value.days.length,
      itinerary.value.cityName,
    )) {
      items.push({ kind: "flight", key: event.id, sortMin: event.sortMin, event });
    }
  }
  return items.sort((a, b) => a.sortMin - b.sortMin);
}

// 餐別標籤：新快照直接存 mealLabel；舊快照沒有就用站名／分類＋開始時間推導，不必重發
function stopMealLabelPublic(stop: PublicItinerary["days"][number]["stops"][number]): string | null {
  if (stop.mealLabel !== undefined) return stop.mealLabel; // null = 作者選「無」，不推導
  const resolved = resolveStopPlace(stop.placeId);
  const place = {
    ...(resolved || ({} as Place)),
    id: stop.placeId,
    name: stop.name || resolved?.name || "",
    category: (stop.category || resolved?.category || "景點") as Place["category"],
    tags: resolved?.tags || [],
  } as Place;
  return inferStopMealLabel(place, stop.startTime ? hhmmToMin(stop.startTime) : undefined);
}

function isAirportStop(day: PublicItinerary["days"][number], stopIdx: number): boolean {
  const stop = day.stops[stopIdx];
  if (!stop) return false;
  const place = resolveStopPlace(stop.placeId);
  return Boolean(
    (place && isAirportPlace(place)) ||
      (stop.name || place?.name || "").includes("機場"),
  );
}

// 末站機場：結束時間是回程起飛時刻，不是任意切的停留分鐘
// （舊快照寫 17:58–19:28 停留 90 分，會讓人以為 19:28 就離開機場）。
function stopEndTimeLabel(day: PublicItinerary["days"][number], stopIdx: number): string {
  const stop = day.stops[stopIdx];
  if (
    stopIdx === day.stops.length - 1 &&
    day.dayNumber === itinerary.value?.days.length &&
    isAirportStop(day, stopIdx) &&
    itinerary.value?.flight?.departureTime
  ) {
    return itinerary.value.flight.departureTime;
  }
  return stop.endTime || "";
}

function stopStayLabelPublic(day: PublicItinerary["days"][number], stopIdx: number): string {
  const stop = day.stops[stopIdx];
  const stay = actualStayMinutes(day, stopIdx);
  if (stopIdx === 0 && day.dayNumber === 1 && isAirportStop(day, stopIdx)) return `入境約 ${formatDurationZh(stay || 0)}`;
  if (stopIdx === day.stops.length - 1 && day.stops.length > 1 && isAirportStop(day, stopIdx)) {
    return "在機場等飛機";
  }
  return `待 ${formatDurationZh(stay || 0)}`;
}

// 公開唯讀頁只講中性資訊（幾點到機場、幾點飛、最晚幾點前到），
// 不出現編輯器警告（「你太早了、可以多玩」是給正在排行程的作者看的）。
function lastAirportWaitPublic(day: PublicItinerary["days"][number]): string | null {
  if (day.dayNumber !== itinerary.value?.days.length) return null;
  const lastIdx = day.stops.length - 1;
  if (lastIdx < 0 || !isAirportStop(day, lastIdx)) return null;
  const summary = airportWaitSummary(
    hhmmToMin(day.stops[lastIdx].startTime),
    itinerary.value?.flight?.departureTime,
  );
  if (!summary) return null;
  const fmt = (min: number) =>
    `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  return `${fmt(summary.arriveMin)} 抵達機場・${fmt(summary.flightMin)} 起飛（最晚 ${fmt(summary.deadlineMin)} 前到機場）`;
}

// 套票卡講清楚用在哪、划不划算：只列精準綁定的站點／路段，
// 不把整天免費景點、餐廳或不適用移動打包進來。
function shortStopName(name: string): string {
  const clean = name.replace(/[（(].*?[）)]/g, "").trim();
  return clean;
}

interface PassSegment {
  day: number;
  from: string;
  to: string;
  modeLabel: string;
  passId?: string;
}

function passSegments(pass: ItineraryPassItem): { days: PublicItinerary["days"]; segments: PassSegment[] } {
  if (!itinerary.value) return { days: [], segments: [] };
  const nameOf = (stop: { placeId: string; name?: string }) =>
    shortStopName(stop.name || resolveStopPlace(stop.placeId)?.name || stop.placeId);
  const segments = itinerary.value.days.flatMap((day) =>
    day.stops.slice(0, -1).flatMap((stop, i) => {
      const segmentKey = `${day.dayNumber}:${stop.placeId}->${day.stops[i + 1].placeId}`;
      const boundPassId =
        segmentPassFor(day, i, false)?.id ||
        (pass.coveredSegmentKeys?.includes(segmentKey) ? pass.id : undefined);
      if (boundPassId !== pass.id) return [];
      return [{
        day: day.dayNumber,
        from: nameOf(stop),
        to: nameOf(day.stops[i + 1]),
        modeLabel: getNextSegmentHint(day.stops, i)?.modeLabel || stop.transportHint || "",
        passId: boundPassId,
      }];
    }),
  );
  const coveredDayNumbers = new Set(segments.map((segment) => segment.day));
  return {
    days: itinerary.value.days.filter((day) => coveredDayNumbers.has(day.dayNumber)),
    segments,
  };
}

// 套票文案跟著實際動線走（舊快照存的 tag/reason 也在這裡校正）：
// - WOWPASS 在計程車／自駕為主的行程講換匯刷卡，不寫「地鐵公車必備」
// 無限搭通票不回本時改推儲值卡，已移到 publishItinerary 用引擎的試算寫進快照
function displayPass(pass: ItineraryPassItem): ItineraryPassItem {
  // 舊快照 reason 寫死的「涵蓋 N 處」跟去重後明細對齊，不再各說各話
  if (classifyPass(pass) === "attraction-pass" && /涵蓋\s*\d+\s*處/.test(pass.reason || "")) {
    const coverage = passCoverage(pass);
    if (coverage) {
      pass = { ...pass, reason: pass.reason.replace(/涵蓋\s*\d+\s*處/, `涵蓋 ${coverage.items.length} 處`) };
    }
  }
  const mode = itinerary.value?.transportMode || "";
  const transitMain = mode.includes("大眾運輸") || mode.includes("地鐵") || mode.includes("公車");
  if (!/WOWPASS/i.test(pass.name) || transitMain) return pass;
  return {
    ...pass,
    tag: "換匯與刷卡消費",
    reason: `這趟主要交通是${mode || "計程車＋步行"}，WOWPASS 在這裡主要用來換匯、刷卡消費與超商付款，不必為了搭車儲值太多。`,
  };
}

// 使用天數區間格式：Day 2 · Day 3 · Day 4 → D2–D4 使用，與規劃器一致
function formatUseDays(useDays: string, coveredDays?: number[]): string {
  // 有算出實際用到的天數就以它為準，標籤才不會跟下面「用在 Day …」對不上
  const days = coveredDays?.length ? coveredDays : [...useDays.matchAll(/Day\s*(\d+)/g)].map((m) => Number(m[1]));
  if (days.length === 0) return useDays;
  const consecutive = days.every((d, i) => i === 0 || d === days[i - 1] + 1);
  if (days.length > 1 && consecutive) return `D${days[0]}–D${days[days.length - 1]} 使用`;
  return `${days.map((d) => `D${d}`).join("、")} 使用`;
}

function chainSegmentsByDay(segments: Array<{ day: number; from: string; to: string }>): string[] {
  const lines: Array<{ day: number; stops: string[] }> = [];
  for (const sg of segments) {
    const last = lines[lines.length - 1];
    if (last && last.day === sg.day && last.stops[last.stops.length - 1] === sg.from) {
      last.stops.push(sg.to);
    } else {
      lines.push({ day: sg.day, stops: [sg.from, sg.to] });
    }
  }
  return lines.map((line) => `Day ${line.day} ${line.stops.join(" → ")}`);
}

function passCoverage(pass: ItineraryPassItem): { label: string; items: string[]; note: string; days: number[] } | null {
  if (!itinerary.value) return null;
  const kind = classifyPass(pass);
  const dayLabelOf = (dayNumbers: number[]) =>
    [...new Set(dayNumbers)].sort((a, b) => a - b).map((day) => `Day ${day}`).join("、");

  if (kind === "attraction-pass" || kind === "single-ticket") {
    const coveredStops = itinerary.value.days.flatMap((day) =>
      day.stops.flatMap((stop) => {
        const place = resolveStopPlace(stop.placeId);
        const stopInfo = {
          placeId: stop.placeId,
          name: stop.name || place?.name || stop.placeId,
          category: stop.category || place?.category,
          tags: place?.tags,
          note: stop.note,
        };
        return passCoversStop(pass, stopInfo)
          ? [{ day: day.dayNumber, placeId: stop.placeId, name: shortStopName(stopInfo.name) }]
          : [];
      }),
    );
    // 換票站＋入場站同一景點只列一次，計數與明細一致
    const dedupedStops = dedupeCoveredStops(coveredStops);
    if (!dedupedStops.length) return null;
    return {
      label: `用在 ${dayLabelOf(dedupedStops.map((stop) => stop.day))}・共 ${dedupedStops.length} 個站點`,
      items: dedupedStops.map((stop) => `Day ${stop.day} ${stop.name}`),
      note: passCoverageNote(pass),
      days: [...new Set(dedupedStops.map((stop) => stop.day))].sort((a, b) => a - b),
    };
  }

  const { segments: allSegments } = passSegments(pass);
  if (!allSegments.length) return null;
  // 多日券只算有效天數內的連續區間，避免把區間外的路段也寫成涵蓋
  const validDays = resolvePassRule(pass).validDays;
  let segments = allSegments;
  if (validDays > 1) {
    const starts = [...new Set(allSegments.map((sg) => sg.day))].sort((a, b) => a - b);
    let best: typeof allSegments = [];
    for (const start of starts) {
      const inWindow = allSegments.filter((sg) => sg.day >= start && sg.day < start + validDays);
      if (inWindow.length > best.length) best = inWindow;
    }
    segments = best;
  }
  const note = passCoverageNote(pass);
  return {
    label: `用在 ${dayLabelOf(segments.map((segment) => segment.day))}・共 ${segments.length} 段移動`,
    // 全部列出精準路段，不只列頭尾兩段；租車行程尤其需要看完整自駕範圍。
    // 同一天接續的路段串成一行（A → B → C），一天一行比較好讀
    items: chainSegmentsByDay(segments),
    note,
    days: [...new Set(segments.map((segment) => segment.day))].sort((a, b) => a - b),
  };
}

// 票券只給直達商品頁連結；平台沒賣或沒有已確認商品頁就不顯示，不連搜尋／分類頁
function getPassProviderLinks(pass: ItineraryPassItem) {
  return directTicketLinksFor(pass.name, `itinerary_pass_${slug.value}`, pass);
}

function handlePassClick(pass: ItineraryPassItem, provider: AffiliateProvider) {
  trackEvent("click_affiliate", {
    offer_id: pass.id,
    provider,
    source_page: `itinerary_pass:${slug.value}`,
  });
}

// 站點導購小字：韓服／門票／療程／美妝等關鍵字命中才出現，每天同類一次、最多兩條。
const stopHintsByDay = computed(() => {
  const item = itinerary.value;
  const byDay = new Map<number, Map<number, StopAffiliateHint>>();
  if (!item) return byDay;
  for (const day of item.days) {
    byDay.set(
      day.dayNumber,
      stopAffiliateHintsForDay(
        day.stops.map((stop) => {
          const place = resolveStopPlace(stop.placeId);
          return {
            text: [stop.name, place?.name, stop.note, stop.insiderTip, ...(place?.tags || [])]
              .filter(Boolean)
              .join(" "),
            stopName: stop.name || place?.name || "",
            lat: place?.lat,
            lng: place?.lng,
          };
        }),
        item.cityName,
        2,
        { dayNumber: day.dayNumber, totalDays: item.days.length },
      ),
    );
  }
  return byDay;
});

function stopAffiliateHint(dayNumber: number, stopIdx: number): StopAffiliateHint | null {
  return stopHintsByDay.value.get(dayNumber)?.get(stopIdx) || null;
}

// 住宿區域導購：這天住哪最順（區域查房價）＋ FAQ 提到住哪就給該區查房價小字。
const STAY_AREAS = ["明洞", "弘大", "西面", "海雲台", "南浦", "難波", "心齋橋", "上野", "新宿", "淺草", "北谷", "美國村", "國際通", "高松", "道後", "松山", "聖水", "江南", "熊本", "長崎", "博多", "福岡", "天神", "佐世保", "小倉", "別府", "由布院", "鹿兒島"];
const CITY_STAY_AREA: Record<string, string> = {
  seoul: "明洞",
  busan: "西面",
  kansai: "難波",
  tokyo: "上野",
  okinawa: "國際通",
  shikoku: "高松",
};

function stayAreaForDay(day: PublicItinerary["days"][number]): string {
  const hotelName = day.stayHotel?.name || "";
  const matched = STAY_AREAS.find((area) => hotelName.includes(area));
  if (matched) return matched;
  // 自訂目的地（例如北九州）不能拿預設城市的區域充數，猜不到就不顯示
  if (itinerary.value?.customDestination || itinerary.value?.isCommunity) return "";
  return CITY_STAY_AREA[itinerary.value?.cityId || ""] || itinerary.value?.cityName || "";
}

function faqHotelAreas(faq: { question: string; answer: string }): string[] {
  const text = `${faq.question} ${faq.answer}`;
  if (!/住|飯店|住宿/.test(text)) return [];
  return STAY_AREAS.filter((area) => text.includes(area)).slice(0, 2);
}

function handleStopHintClick(hint: StopAffiliateHint, provider: AffiliateProvider) {
  trackEvent("click_affiliate", {
    offer_id: `stop_hint_${hint.ruleId}`,
    provider,
    source_page: `itinerary_stop_hint:${slug.value}`,
  });
}

const COMPARE_PROVIDERS: AffiliateProvider[] = ["Klook", "KKday", "Trip.com"];

function ticketCompareLinks(keyword: string) {
  return directTicketLinksFor(keyword, `itinerary_stop_hint_${slug.value}`);
}

const HOTEL_PROVIDERS = ["Agoda", "Booking", "Trip.com"] as const;
function hotelCompareLinks(hotelOrArea: string) {
  return HOTEL_PROVIDERS.map((provider) => ({
    provider,
    url: buildHotelSearchUrl(provider, hotelOrArea, itinerary.value?.cityName || "", `itinerary_hotel_${slug.value}`),
  }));
}

// eSIM：依行程國家自動出現（行程 country + 各站點 country，去重、排除台灣）。
// 自訂目的地解析不到國家時整組不顯示，不拿內建城市的國家亂猜。
const esimGroups = computed(() => {
  const item = itinerary.value;
  if (!item) return [];
  if (item.customDestination?.trim() && !resolveDestinationProfile(item.customDestination)) {
    return [];
  }
  const stopCountries = item.days.flatMap((day) =>
    day.stops.map((stop) => resolveStopPlace(stop.placeId)?.country),
  );
  return buildEsimOfferGroups([item.country, ...stopCountries], slug.value);
});

// 公開頁上半部「這趟會用到的票與住」精選 1–3 項，承接不滑到底的搜尋／社群流量
const quickEssentialItems = computed<QuickEssentialItem[]>(() => {
  const it = itinerary.value;
  if (!it) return [];
  const items: QuickEssentialItem[] = [];

  // 1. 住宿最順區（高分潤訂房）
  const areaKeyword = (it.cityName || "").trim();
  if (areaKeyword) {
    items.push({
      id: `quick_hotel_${slug.value}`,
      tag: "住宿最順區",
      tagTone: "cream",
      subTag: `${areaKeyword}市中心`,
      title: `${areaKeyword}周邊高評價飯店`,
      desc: "依這條路線最順路的區域直接查空房與即時房價",
      primaryCta: `去 Trip.com 查${areaKeyword}房價`,
      links: (["Trip.com", "Agoda", "Booking"] as const).map((provider) => ({
        provider,
        url: buildHotelSearchUrl(provider, `${areaKeyword}市中心`, areaKeyword, `itinerary_quick_hotel_${slug.value}`),
      })),
    });
  }

  // 2. 這趟最推薦的一張交通／景點套票
  const topPass = displayPasses.value.find((p) => getPassProviderLinks(p).length > 0);
  if (topPass) {
    const links = getPassProviderLinks(topPass);
    items.push({
      id: `quick_pass_${topPass.id}`,
      tag: "這趟用得到",
      tagTone: "sage",
      subTag: topPass.priceText || undefined,
      title: topPass.name,
      desc: topPass.summary || "這份行程有排到對應路段或景點，先訂好免現場排隊",
      primaryCta: `去 ${links[0]!.provider} 看最新票價`,
      links,
    });
  }

  // 3. 出發必備 eSIM
  const topEsim = esimGroups.value[0];
  if (topEsim && topEsim.links.length > 0) {
    items.push({
      id: `quick_esim_${topEsim.country}`,
      tag: "出發必備",
      tagTone: "blue",
      subTag: "免換實體卡",
      title: `${topEsim.countryLabel}高速 eSIM（${it.days.length} 天）`,
      desc: "落地掃 QR Code 就有網，不用在機場排隊領卡",
      primaryCta: `去 ${topEsim.links[0]!.provider} 選天數方案`,
      links: topEsim.links,
    });
  }

  return items;
});

function handleEsimClick(country: string, provider: AffiliateProvider) {
  trackEvent("click_affiliate", {
    offer_id: `esim_${country}`,
    provider,
    source_page: `itinerary_esim:${slug.value}`,
  });
}

// 更多行程攻略：同城市、同國家優先，最多 3 篇（桌機剛好一排）。
// 候選要含旅人公開的攻略（跟首頁同一支 /api/itineraries），只用站方精選的話，
// 精選沒涵蓋的地區（例如旅人投稿的國家）會整排都是別的國家。
const { data: allPublicItineraries } = await useFetch<PublicItinerary[]>("/api/itineraries", {
  default: () => PUBLIC_ITINERARIES,
});
const otherItineraries = computed(() => {
  const pool = allPublicItineraries.value?.length ? allPublicItineraries.value : PUBLIC_ITINERARIES;
  return itinerary.value
    ? pickRelatedItineraries(pool, itinerary.value, 3)
    : pool.filter((item) => item.slug !== slug.value).slice(0, 3);
});
// 標題說明照實寫：有同國家的才說「同地區優先」，沒有就直說這區還沒有其他排法
const hasSameRegionRelated = computed(() =>
  Boolean(itinerary.value) && otherItineraries.value.some((item) => item.country === itinerary.value!.country),
);
</script>

<template>
  <article v-if="itinerary" class="max-w-5xl mx-auto px-5 sm:px-8 pt-8 pb-28">
    <!-- 麵包屑 -->
    <nav
      aria-label="麵包屑"
      class="mb-4 font-mono-num text-mini tracking-[0.08em] text-[#736862] flex min-w-0 max-w-full flex-nowrap items-center gap-2 overflow-hidden whitespace-nowrap"
    >
      <NuxtLink to="/" class="shrink-0 hover:text-[#3D2C24]">首頁</NuxtLink>
      <span class="shrink-0" aria-hidden="true">/</span>
      <NuxtLink to="/itinerary" class="shrink-0 hover:text-[#3D2C24] transition-colors">行程靈感</NuxtLink>
      <span class="shrink-0" aria-hidden="true">/</span>
      <span class="min-w-0 truncate text-[#3D2C24]" :title="itinerary.cityName">{{ breadcrumbDestinationLabel(itinerary.cityName) }}</span>
    </nav>

    <!-- 頁首表頭：與全站文創手帳風對齊 -->
    <header class="pb-6">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
        <div class="lg:col-span-8 space-y-2">
          <p
            class="font-mono-num text-mini text-[#4A6B5D] font-bold tracking-wider"
          >
            <span v-if="itinerary.routeKind === 'pass'" class="badge badge-info badge-pill badge-sm mr-1.5 align-middle">Pass 路線</span>
            <span v-else-if="isDayTripItinerary(itinerary)" class="badge badge-info badge-pill badge-sm mr-1.5 align-middle">一日遊</span>
            {{ itinerary.daysCount }} 天 ·
            {{ itinerary.travelStyle }}<template v-if="partyLabelForItinerary(itinerary)"> · {{ partyLabelForItinerary(itinerary) }}</template>
          </p>
          <h1
            class="text-page font-black text-[#3D2C24] leading-snug tracking-tight"
          >
            {{ itinerary.title }}
          </h1>
          <p
            v-if="showHeroDescription"
            class="text-desc text-[#736862] leading-relaxed max-w-2xl"
          >
            {{ itinerary.seoDescription }}
          </p>
          <p class="text-mini text-[#736862] flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
            <span>
              <a
                v-if="resolveAuthorThreadsUrl(itinerary.authorName)"
                :href="resolveAuthorThreadsUrl(itinerary.authorName)!"
                target="_blank"
                rel="noopener noreferrer"
                class="font-semibold text-[#4A6B5D] hover:underline"
              >{{ (itinerary.authorName || "直直走").trim() }} ↗</a>
              <template v-else>{{ itinerary.authorName || "直直走" }}</template> 分享
            </span>
            <span aria-hidden="true">·</span>
            <span class="font-mono-num"><template v-if="itinerary.startDate">{{ itinerary.startDate }} 出發 · </template>{{ itinerary.updatedAt }} 更新</span>
            <a
              v-if="itinerary.isCommunity && !itinerary.editorial"
              :href="`mailto:smoothwaytw@gmail.com?subject=${encodeURIComponent('回報異常行程：' + itinerary.slug)}`"
              class="text-[#A89C90] hover:text-[#B84A27] underline underline-offset-4"
            >
              回報
            </a>
          </p>
        </div>

        <div
          class="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-2.5 lg:items-end"
        >
          <button
            ref="topCopyBtn"
            type="button"
            class="btn-ink doodle-press h-11 w-full sm:w-auto lg:w-full px-5 text-label font-bold"
            @click="handleCopyToPlanner"
          >
            複製到我的行程 →
          </button>
          <NuxtLink
            :to="relatedGuideHref"
            class="btn-line doodle-press h-11 w-full min-w-0 truncate sm:w-auto lg:w-full px-5 text-center text-label font-bold"
          >
            {{ relatedGuide ? (itinerary.cityName.length <= 6 ? `${itinerary.cityName}交通與票券懶人包` : "交通與票券懶人包") : "交通與票券懶人包" }}
          </NuxtLink>
        </div>
      </div>

      <!-- 關鍵資訊橫列：不重複顯示更新日期，只放旅人決策重點 -->
      <dl
        class="mt-5 rounded-2xl bg-[#F2EFE9] px-5 py-3.5 grid gap-4 text-desc"
        :class="itinerary.totalBudgetTwd ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'"
      >
        <div v-if="itinerary.totalBudgetTwd">
          <dt class="text-mini text-[#736862]">預估預算</dt>
          <dd class="font-semibold text-[#3D2C24] mt-0.5">
            {{ itinerary.totalBudgetTwd }}
          </dd>
        </div>
        <div>
          <dt class="text-mini text-[#736862]">主要交通</dt>
          <dd class="font-semibold text-[#3D2C24] mt-0.5">
            {{ itinerary.transportMode }}
          </dd>
        </div>
        <div class="col-span-full sm:col-span-1">
          <dt class="text-mini text-[#736862]">時間參考</dt>
          <dd class="text-mini text-[#3D2C24] mt-0.5">
            皆為當地時間，營業與票價以官方為準
          </dd>
        </div>
      </dl>
    </header>

    <!-- 作者筆記卡片 -->
    <section
      v-if="itinerary.authorBio"
      class="mt-6 rounded-2xl bg-[#DCEFE0]/55 border border-[#C5D8CC] px-5 py-4 flex items-start gap-3.5"
      aria-label="作者筆記"
    >
      <div
        class="shrink-0 h-10 w-10 rounded-full bg-[#233034] text-white flex items-center justify-center text-label font-semibold"
        aria-hidden="true"
      >
        {{ resolveAuthorInitial(itinerary.authorName) }}
      </div>
      <div class="space-y-1 min-w-0">
        <div class="flex flex-wrap items-center gap-2 text-mini">
          <a
            v-if="resolveAuthorThreadsUrl(itinerary.authorName)"
            :href="resolveAuthorThreadsUrl(itinerary.authorName)!"
            target="_blank"
            rel="noopener noreferrer"
            class="font-semibold text-[#4A6B5D] hover:underline"
          >
            {{ (itinerary.authorName || "直直走").trim() }} ↗
          </a>
          <span v-else class="font-semibold text-[#3D2C24]">
            {{ itinerary.authorName || "直直走" }}
          </span>
          <span
            v-if="itinerary.isCommunity && itinerary.visitedDate"
            class="badge badge-success badge-pill badge-sm"
          >
            {{ itinerary.visitedDate }}
          </span>
          <span v-else-if="itinerary.editorial" class="badge badge-pill badge-sm">站方整理</span>
          <span v-else class="badge badge-pill badge-sm">作者筆記</span>
        </div>
        <p class="text-desc text-[#385347] leading-relaxed whitespace-pre-line">
          「{{ itinerary.authorBio }}」
        </p>
      </div>
    </section>

    <!-- 廣告版位 1：行程總覽下方（首屏下方橫幅） -->
    <div class="my-6">
      <AdsAdSlot variant="hero-below" slot-label="首屏下方橫幅廣告" />
    </div>

    <!-- 作者航班已併入下方逐日時間序；登機證區塊社群行程有填航班也顯示 -->
    <details v-if="showBoardingPass" open class="my-6 rounded-2xl bg-white border border-[#DDD3C4] px-5 py-3.5 group">
      <summary class="cursor-pointer list-none flex flex-wrap items-center justify-between gap-2 text-label text-[#3D2C24]">
        <div class="flex items-center gap-2">
          <span class="badge badge-pill badge-sm">
            航班
          </span>
          <span>登機證與時差</span>
        </div>
        <span class="font-mono-num text-mini text-[#4A6B5D] group-open:hidden">展開 <ChevronIcon /></span>
        <span class="font-mono-num text-mini text-[#736862] hidden group-open:inline">收合 <ChevronIcon :open="true" /></span>
      </summary>
      <div class="pt-4 mt-3 border-t border-[#EDE6DA]">
        <BoardingPassCards
          :city-id="itinerary.cityId"
          :flight="itinerary.flight"
          :custom-destination="itinerary.customDestination || itinerary.cityName"
          :start-date="itinerary.startDate"
          :days-count="itinerary.daysCount"
          audience="reader"
          :author-only="itinerary.isCommunity"
        />
      </div>
    </details>

    <!-- 吸頂式快速跳轉頁籤列（無框底線分頁，與全站統一粗炭褐底線） -->
    <nav
      id="itinerary-quick-nav"
      aria-label="行程段落快速跳轉"
      class="sticky top-[110px] sm:top-[118px] md:top-[73px] z-20 -mx-5 sm:-mx-8 px-5 sm:px-8 mb-8 bg-[#FAF8F3]/95 backdrop-blur border-b border-[#DDD3C4]"
    >
      <div class="flex items-center gap-6 overflow-x-auto no-scrollbar pt-2.5 text-label">
        <button
          type="button"
          data-quick-tab="route-overview"
          class="whitespace-nowrap pb-2.5 border-b-[3px] transition-colors"
          :class="
            activeQuickTab === 'route-overview'
              ? 'border-[#3D2C24] text-[#3D2C24] font-black'
              : 'border-transparent text-[#736862] font-medium hover:text-[#3D2C24]'
          "
          @click="jumpToSection('route-overview')"
        >
          路線總覽
        </button>
        <button
          v-for="day in itinerary.days"
          :key="`quick-day-${day.dayNumber}`"
          :data-quick-tab="`day-${day.dayNumber}`"
          type="button"
          class="font-mono-num whitespace-nowrap pb-2.5 border-b-[3px] transition-colors"
          :class="
            activeQuickTab === `day-${day.dayNumber}`
              ? 'border-[#3D2C24] text-[#3D2C24] font-black'
              : 'border-transparent text-[#736862] font-medium hover:text-[#3D2C24]'
          "
          @click="jumpToSection(`day-${day.dayNumber}`, day.dayNumber)"
        >
          DAY {{ String(day.dayNumber).padStart(2, "0") }}
        </button>
        <button
          v-if="displayPasses.length > 0 || stopTicketSummary.length > 0 || esimGroups.length > 0"
          type="button"
          class="whitespace-nowrap pb-2.5 border-b-[3px] transition-colors"
          :class="
            activeQuickTab === 'passes'
              ? 'border-[#3D2C24] text-[#3D2C24] font-black'
              : 'border-transparent text-[#736862] font-medium hover:text-[#3D2C24]'
          "
          data-quick-tab="passes"
          @click="jumpToSection('passes')"
        >
          票券網卡
        </button>
        <button
          type="button"
          class="whitespace-nowrap pb-2.5 border-b-[3px] transition-colors"
          :class="
            activeQuickTab === 'faq'
              ? 'border-[#3D2C24] text-[#3D2C24] font-black'
              : 'border-transparent text-[#736862] font-medium hover:text-[#3D2C24]'
          "
          data-quick-tab="faq"
          @click="jumpToSection('faq')"
        >
          常見問題
        </button>
      </div>
    </nav>

    <!-- 主內容雙欄 -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
      <div class="space-y-10" :class="showSidebarAd ? 'lg:col-span-8' : 'lg:col-span-12'">
        <section id="route-overview" class="scroll-mt-32 space-y-2.5">
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              class="font-mono-num h-8 rounded-full px-3.5 text-label font-bold border transition-colors"
              :class="
                selectedMapDay === 'all'
                  ? 'bg-[#233034] text-[#FAF8F3] border-[#233034]'
                  : 'bg-white text-[#5C4A3E] border-[#3D2C24]/20 hover:border-[#3D2C24]'
              "
              @click="selectedMapDay = 'all'"
            >
              全部天數
            </button>
            <button
              v-for="day in itinerary.days"
              :key="`map-tab-${day.dayNumber}`"
              type="button"
              class="font-mono-num h-8 rounded-full px-3.5 text-label font-bold border transition-colors"
              :class="
                selectedMapDay === day.dayNumber
                  ? 'bg-[#233034] text-[#FAF8F3] border-[#233034]'
                  : 'bg-white text-[#5C4A3E] border-[#3D2C24]/20 hover:border-[#3D2C24]'
              "
              @click="selectedMapDay = day.dayNumber"
            >
              D{{ day.dayNumber }}
            </button>
          </div>

          <MapRouteMapPreview
            :places="mapPlaces"
            :stay-minutes-by-index="mapStayMinutes"
            hide-list
            hero-card
            :title="
              selectedMapDay === 'all'
                ? '行程路線總覽'
                : dayRouteMapTitle(selectedMapDay)
            "
            @select-place="handleSelectMapPlace"
          />
        </section>

        <!-- 上半部「這趟會用到的票與住宿」：不打擾行程主線，方便 Threads / Google 進來的讀者直接比價 -->
        <ItineraryQuickEssentials
          v-if="quickEssentialItems.length > 0"
          :items="quickEssentialItems"
          :source-page="`itinerary_quick:${slug}`"
        />

        <!-- 逐日行程（行程優先，讀完動線再看下方套票） -->
        <template
          v-for="(day, dayIndex) in itinerary.days"
          :key="day.dayNumber"
        >
          <section
            :id="`day-${day.dayNumber}`"
            class="paper-panel p-6 sm:p-8 scroll-mt-32"
          >
            <div
              class="flex flex-col sm:flex-row sm:items-baseline justify-between gap-3 border-b border-[#DDD3C4] pb-5 mb-7"
            >
              <div>
                <span
                  class="font-mono-num text-mini font-semibold tracking-[0.18em] text-[#4A6B5D]"
                >
                  DAY {{ String(day.dayNumber).padStart(2, "0") }}
                </span>
                <h2
                  class="text-section font-black text-[#3D2C24] mt-1"
                >
                  {{ day.title }}
                </h2>
                <p
                  class="text-desc text-[#736862] mt-1.5 leading-relaxed"
                >
                  {{ day.summary }}
                </p>
                <button
                  type="button"
                  data-testid="add-day-button"
                  class="text-desc mt-3 inline-flex items-center gap-1 rounded-full border border-[#4A6B5D]/40 bg-[#DCEFE0] px-3.5 py-1.5 font-medium text-[#385347] transition-colors hover:bg-[#D5E4DA]"
                  @click="addDayNumber = day.dayNumber"
                >
                  ＋ 把這天加到我的行程
                </button>
              </div>
              <div
                v-if="day.estimatedTransportTwd !== undefined || day.estimatedFoodTicketTwd !== undefined"
                class="shrink-0 font-mono-num text-mini text-[#736862] sm:text-right space-y-0.5"
              >
                <p class="text-mini">每人估算・不含機票住宿</p>
                <p v-if="day.estimatedTransportTwd !== undefined">交通 <span class="whitespace-nowrap">NT$ {{ day.estimatedTransportTwd.toLocaleString() }}</span></p>
                <p v-if="day.estimatedFoodTicketTwd !== undefined">餐飲門票 <span class="whitespace-nowrap">NT$ {{ day.estimatedFoodTicketTwd.toLocaleString() }}</span></p>
              </div>
            </div>

            <!-- 扁平化時間軸（不穿插重複票券卡，維持流暢閱讀體驗） -->
            <div class="space-y-6">
              <template v-for="item in dayTimelineItems(day)" :key="item.key">
              <div v-if="item.kind === 'flight'">
                <FlightTimelineEvent :event="item.event" />
              </div>
              <div
                v-else
                :id="`stop-${item.stop.placeId}`"
                class="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-5 scroll-mt-36 transition-colors"
                :class="
                  highlightedPlaceId === item.stop.placeId
                    ? 'bg-[#DCEFE0] -mx-3 px-3 py-2'
                    : ''
                "
              >
                <div
                  class="sm:col-span-2 flex sm:flex-col items-baseline gap-2 pt-0.5"
                >
                  <span class="font-mono-num text-mini font-semibold text-[#4A6B5D] whitespace-nowrap">
                    {{ String(item.stopIdx + 1).padStart(2, "0") }}
                  </span>
                  <span
                    class="font-mono-num text-label font-semibold text-[#3D2C24] whitespace-nowrap"
                  >
                    {{ item.stop.startTime }}<template v-if="stopEndTimeLabel(day, item.stopIdx)">–{{ stopEndTimeLabel(day, item.stopIdx) }}</template>
                  </span>
                  <span class="font-mono-num text-mini text-[#A89C90] whitespace-nowrap">
                    {{ stopStayLabelPublic(day, item.stopIdx) }}
                  </span>
                </div>

                <div
                  class="sm:col-span-10 pb-6 border-l border-[#DDD3C4] pl-5 space-y-3"
                  :class="
                    item.stopIdx === day.stops.length - 1
                      ? 'border-l-transparent pb-0'
                      : ''
                  "
                >
                  <div class="space-y-1.5">
                    <div class="flex items-baseline gap-2.5 flex-wrap">
                      <h3 class="min-w-0 max-w-full break-words leading-snug text-card font-bold text-[#3D2C24]">
                        {{ item.stop.name || resolveStopPlace(item.stop.placeId)?.name || "自訂站點" }}
                      </h3>
                      <PlaceMapLink
                        :name="item.stop.name || resolveStopPlace(item.stop.placeId)?.name"
                        :country="resolveStopPlace(item.stop.placeId)?.country"
                        :lat="resolveStopPlace(item.stop.placeId)?.lat"
                        :lng="resolveStopPlace(item.stop.placeId)?.lng"
                        :local-name="resolveStopPlace(item.stop.placeId)?.localName"
                        :local-address="resolveStopPlace(item.stop.placeId)?.localAddress"
                        :country-hint="itinerary.country"
                      />
                      <span
                        v-if="stopMealLabelPublic(item.stop)"
                        class="rounded-full border border-[#C97355]/50 bg-[#FDF6F3] text-[#9A3E20] px-2 py-0.5 text-mini font-medium"
                      >
                        {{ stopMealLabelPublic(item.stop) }}
                      </span>
                      <button
                        v-if="stopTicketTag(day, item.stopIdx)?.passId"
                        type="button"
                        class="rounded-full border border-[#4A6B5D]/40 bg-[#DCEFE0] px-2 py-0.5 text-mini font-medium text-[#385347] transition-colors hover:bg-[#D5E4DA]"
                        @click="jumpToSection(`pass-${stopTicketTag(day, item.stopIdx)!.passId}`)"
                      >
                        {{ stopTicketTag(day, item.stopIdx)?.label }}
                      </button>
                      <span
                        v-else-if="stopTicketTag(day, item.stopIdx)"
                        class="rounded-full border border-[#C97355]/50 bg-[#FDF6F3] px-2 py-0.5 text-mini font-medium text-[#9A3E20]"
                      >
                        {{ stopTicketTag(day, item.stopIdx)?.label }}
                      </span>
                    </div>
                    <!-- 分類＋營業時間敘述放第二行，不跟站名和地圖膠囊擠同一行 -->
                    <p
                      v-if="displayCategoryLabel(item.stop.category || resolveStopPlace(item.stop.placeId)?.category) || formatOpenHoursLabel(item.stop.openHours || resolveStopPlace(item.stop.placeId)?.openHours)"
                      class="text-mini leading-relaxed text-[#736862] break-words"
                    >
                      <span v-if="displayCategoryLabel(item.stop.category || resolveStopPlace(item.stop.placeId)?.category)">{{ displayCategoryLabel(item.stop.category || resolveStopPlace(item.stop.placeId)?.category) }}</span><span v-if="formatOpenHoursLabel(item.stop.openHours || resolveStopPlace(item.stop.placeId)?.openHours)" class="text-[#A89C90]"><template v-if="displayCategoryLabel(item.stop.category || resolveStopPlace(item.stop.placeId)?.category)"> · </template>{{ formatOpenHoursLabel(item.stop.openHours || resolveStopPlace(item.stop.placeId)?.openHours) }}</span>
                    </p>
                    <ShoppingCouponHint
                      :name="`${item.stop.name || ''} ${resolveStopPlace(item.stop.placeId)?.name || ''}`"
                    />
                    <div v-if="noteLines(item.stop.note).length" class="text-desc text-[#54473F] leading-relaxed">
                      <p v-for="(line, li) in noteLines(item.stop.note)" :key="li">{{ line }}</p>
                    </div>
                    <p
                      v-if="item.stop.insiderTip"
                      class="text-mini text-[#736862] leading-relaxed"
                    >
                      {{ item.stop.insiderTip }}
                    </p>
                    <p v-if="item.stop.officialBookingUrl" class="pt-0.5 text-mini leading-relaxed">
                      <span class="text-[#736862]">需提前預約：</span><a
                        :href="item.stop.officialBookingUrl"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="inline-flex items-center gap-0.5 py-0.5 font-medium text-[#385347] underline decoration-[#C5D8CC] underline-offset-2 transition-colors hover:text-[#3D2C24] hover:decoration-[#4A6B5D]"
                      >{{ item.stop.officialBookingLabel || "官方預約" }}<ExternalIcon /></a>
                    </p>
                    <div
                      v-if="stopAffiliateHint(day.dayNumber, item.stopIdx)"
                      class="max-w-md space-y-2 pt-0.5"
                    >
                      <AffiliateCompareButtons
                        :label="`${stopAffiliateHint(day.dayNumber, item.stopIdx)!.label}・三家比價看看`"
                        :links="ticketCompareLinks(stopAffiliateHint(day.dayNumber, item.stopIdx)!.searchKeyword)"
                        @click="handleStopHintClick(stopAffiliateHint(day.dayNumber, item.stopIdx)!, $event as AffiliateProvider)"
                      />
                      <AffiliateCompareButtons
                        v-if="stopAffiliateHint(day.dayNumber, item.stopIdx)!.extra"
                        :label="`${stopAffiliateHint(day.dayNumber, item.stopIdx)!.extra!.label}・三家比價看看`"
                        :links="ticketCompareLinks(stopAffiliateHint(day.dayNumber, item.stopIdx)!.extra!.searchKeyword)"
                        @click="handleStopHintClick(stopAffiliateHint(day.dayNumber, item.stopIdx)!, $event as AffiliateProvider)"
                      />
                    </div>
                  </div>


                  <div
                    v-if="item.stopIdx === day.stops.length - 1 && lastAirportWaitPublic(day)"
                    class="pt-2 border-t border-dashed border-[#EDE6DA] text-mini leading-relaxed"
                  >
                    <p class="text-[#385347]"><AppIcon name="plane" :size="12" /> {{ lastAirportWaitPublic(day) }}</p>
                  </div>

                  <!-- 往下一站移動：左側連接線上的小標籤（方式＋分鐘），不占整段文字 -->
                  <div
                    v-if="segmentConnectorLabel(day, item.stopIdx)"
                    class="-ml-[26px] flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 pt-1"
                  >
                    <span
                      class="inline-flex max-w-full items-center gap-1 whitespace-normal break-words rounded-[14px] border border-[#C5D8CC] bg-white px-2.5 py-1 text-left text-label font-medium leading-snug text-[#385347]"
                      :title="segmentConnectorLabel(day, item.stopIdx)?.title"
                    >
                      <span aria-hidden="true" class="font-mono-num text-mini text-[#4A6B5D]">↓</span>{{ segmentConnectorLabel(day, item.stopIdx)?.label }}<template v-if="segmentConnectorLabel(day, item.stopIdx)?.gapMinutes"> · 空檔 {{ formatDurationZh(segmentConnectorLabel(day, item.stopIdx)?.gapMinutes || 0) }}</template>
                    </span>
                    <button
                      v-if="segmentConnectorLabel(day, item.stopIdx)?.ticketLabel && segmentConnectorLabel(day, item.stopIdx)?.passId"
                      type="button"
                      class="shrink-0 whitespace-nowrap rounded-full bg-[#DCEFE0] px-1.5 py-0.5 text-mini font-medium leading-none text-[#385347] transition-colors hover:bg-[#D5E4DA]"
                      @click="jumpToSection(`pass-${segmentConnectorLabel(day, item.stopIdx)!.passId}`)"
                    >{{ segmentConnectorLabel(day, item.stopIdx)?.ticketLabel }}</button>
                    <span
                      v-else-if="segmentConnectorLabel(day, item.stopIdx)?.ticketLabel"
                      class="shrink-0 whitespace-nowrap rounded-full bg-[#F2EDE4] px-1.5 py-0.5 text-mini font-medium leading-none text-[#736862]"
                    >{{ segmentConnectorLabel(day, item.stopIdx)?.ticketLabel }}</span>
                    <a
                      v-if="segmentConnectorLabel(day, item.stopIdx)?.buyUrl"
                      :href="segmentConnectorLabel(day, item.stopIdx)!.buyUrl"
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      class="shrink-0 whitespace-nowrap rounded-full border border-[#4A6B5D]/35 bg-white px-2 py-0.5 text-mini font-semibold leading-none text-[#4A6B5D] transition-colors hover:border-[#4A6B5D] hover:bg-[#DCEFE0]"
                      @click="segmentConnectorLabel(day, item.stopIdx)?.pass && segmentConnectorLabel(day, item.stopIdx)?.buyProvider && handlePassClick(segmentConnectorLabel(day, item.stopIdx)!.pass!, segmentConnectorLabel(day, item.stopIdx)!.buyProvider!)"
                    >{{ segmentConnectorLabel(day, item.stopIdx)!.buyLabel }}</a>
                  </div>
                </div>
              </div>
              </template>
            </div>

            <!-- 當日小結與住宿建議（讓每一天都有清楚收尾） -->
            <div
              v-if="(day.estimatedTransportTwd !== undefined && day.estimatedFoodTicketTwd !== undefined) || day.stayHotel || !itinerary.isCommunity"
              class="mt-6 pt-4 border-t border-dashed border-[#DDD3C4] grid grid-cols-1 sm:grid-cols-2 gap-3 text-mini"
            >
              <div
                v-if="day.estimatedTransportTwd !== undefined && day.estimatedFoodTicketTwd !== undefined"
                class="rounded-xl border border-[#DDD3C4] bg-white px-4 py-3"
              >
                <p class="text-mini text-[#736862]">
                  第 {{ day.dayNumber }} 天預算小計（每人估算）
                </p>
                <p class="font-mono-num text-[#3D2C24] mt-0.5">
                  交通 <span class="whitespace-nowrap">NT$ {{ day.estimatedTransportTwd.toLocaleString() }}</span> ＋ 餐飲門票 <span class="whitespace-nowrap">NT$ {{ day.estimatedFoodTicketTwd.toLocaleString() }}</span> ＝
                  <strong class="whitespace-nowrap text-[#4A6B5D]">NT$ {{ (day.estimatedTransportTwd + day.estimatedFoodTicketTwd).toLocaleString() }}</strong>
                </p>
                <details v-if="dayBudgetItems(day).length" class="mt-1.5">
                  <summary class="cursor-pointer text-mini font-medium text-[#4A6B5D] underline-offset-4 hover:underline">
                    餐飲門票 <span class="whitespace-nowrap">NT$ {{ day.estimatedFoodTicketTwd.toLocaleString() }}</span> 怎麼估的？
                  </summary>
                  <ul class="mt-1.5 space-y-1 text-mini leading-relaxed text-[#736862]">
                    <li
                      v-for="budgetItem in dayBudgetItems(day)"
                      :key="budgetItem.label"
                      class="flex items-baseline justify-between gap-3"
                    >
                      <span class="min-w-0">
                        {{ budgetItem.label }}<span v-if="budgetItem.detail" class="text-[#A89C90]">（{{ budgetItem.detail }}）</span>
                      </span>
                      <span class="font-mono-num shrink-0 whitespace-nowrap">約 NT$ {{ budgetItem.amountTwd.toLocaleString() }}</span>
                    </li>
                  </ul>
                  <p class="mt-1.5 text-mini leading-relaxed text-[#A89C90]">
                    每人估算，依當天站點與用餐時段粗估拆分，不含機票住宿，實際依消費為準。
                  </p>
                </details>
              </div>
              <div
                v-if="!isLocalRoute && itinerary.days.length === 1 && !day.stayHotel"
                class="rounded-xl border border-[#DDD3C4] bg-white px-4 py-3"
              >
                <p class="text-mini text-[#736862] font-medium">
                  一日來回・無須住宿
                </p>
                <p class="font-semibold text-[#3D2C24] mt-0.5">
                  當天往返，不用訂飯店
                </p>
                <p class="text-[#736862] text-mini mt-0.5 leading-snug">
                  回程航班建議提早 2.5 小時抵達機場辦理退稅與報到。
                </p>
              </div>
              <div
                v-else-if="!isLocalRoute && itinerary.days.length > 1 && dayIndex === itinerary.days.length - 1"
                class="rounded-xl border border-[#DDD3C4] bg-white px-4 py-3"
              >
                <p class="text-mini text-[#736862] font-medium">
                  返程日・無須住宿
                </p>
                <p class="font-semibold text-[#3D2C24] mt-0.5">
                  整理行李前往機場搭機返台
                </p>
                <p class="text-[#736862] text-mini mt-0.5 leading-snug">
                  國際線建議提早 2.5 小時抵達機場辦理退稅與報到。
                </p>
              </div>
              <div
                v-else-if="day.stayHotel || (!isLocalRoute && !itinerary.isCommunity && !itinerary.customDestination && SAMPLE_CITY_HOTELS[itinerary.cityId])"
                class="rounded-xl border border-[#DDD3C4] bg-white px-4 py-3"
              >
                <p class="text-mini text-[#736862] font-medium">
                  今晚住這裡
                </p>
                <p class="font-semibold text-[#3D2C24] mt-0.5">
                  {{ day.stayHotel?.name || `${stayAreaForDay(day) || '市中心'}一帶住宿` }}
                </p>
                <p
                  v-if="day.stayHotel?.areaNote || (!itinerary.isCommunity && !itinerary.customDestination)"
                  class="text-[#736862] text-mini mt-0.5 leading-snug"
                >
                  {{ day.stayHotel?.areaNote || SAMPLE_CITY_HOTELS[itinerary.cityId]?.areaNote || CITY_STAY_TIPS[itinerary.cityId] || "建議住主要車站周邊，隔日出發最省時。" }}
                </p>
                <p v-if="stayAreaForDay(day) && !day.stayHotel?.areaNote" class="text-mini text-[#736862] mt-1.5">
                  這天住哪最順：{{ stayAreaForDay(day) }}一帶，隔天出發不繞路。
                </p>
                <AffiliateCompareButtons
                  class="mt-2.5 border-t border-[#EDE6DA] pt-2"
                  bare
                  label="三家比價看看"
                  :links="hotelCompareLinks(day.stayHotel?.name || `${stayAreaForDay(day) || '市中心'}飯店`)"
                />
              </div>
            </div>
          </section>

          <!-- 廣告版位 2：每日行程段落間文章內嵌廣告 -->
          <AdsAdSlot
            v-if="dayIndex < itinerary.days.length - 1"
            variant="in-article"
            :slot-label="`Day ${day.dayNumber} 與 Day ${day.dayNumber + 1} 之間原生廣告`"
          />
        </template>

        <!-- 行前票券與網卡：eSIM 網卡固定最上，交通／門票卡接後，同一區同一種卡片樣式 -->
        <section
          v-if="displayPasses.length > 0 || stopTicketSummary.length > 0 || esimGroups.length > 0"
          id="passes"
          class="paper-panel p-6 sm:p-8 space-y-5 scroll-mt-32"
        >
          <div
            class="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-[#DDD3C4] pb-4"
          >
            <div>
              <h2 class="text-section font-black text-[#3D2C24]">
                行前票券與網卡
              </h2>
              <p class="text-desc text-[#736862] mt-1">
                只列這趟實際會用到的交通、門票與上網
              </p>
            </div>
            <NuxtLink
              v-if="itinerary.recommendedPasses.length > 0"
              :to="relatedGuideHref"
              class="text-mini font-medium text-[#736862] hover:text-[#3D2C24] underline underline-offset-4"
            >
              {{ relatedGuide ? "完整票券比較表 →" : "交通懶人包列表 →" }}
            </NuxtLink>
          </div>

          <div class="divide-y divide-[#DDD3C4]">
            <!-- eSIM 網卡：固定放最上，樣式與票券卡一致 -->
            <div
              v-for="(group, groupIdx) in esimGroups"
              :id="groupIdx === 0 ? 'esim' : undefined"
              :key="`esim-${group.country}`"
              class="scroll-mt-44 -mx-2 rounded-xl px-2 py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div class="space-y-1.5">
                <div class="flex flex-wrap items-center gap-2 text-mini">
                  <span
                    class="font-mono-num rounded-full bg-[#EDE6DA] px-2.5 py-0.5 text-[#4A6B5D] font-semibold"
                  >
                    eSIM
                  </span>
                  <span class="text-[#B84A27] font-semibold">出發前先買</span>
                </div>
                <h3 class="text-card font-bold text-[#3D2C24]">
                  {{ group.country }} eSIM 先買好
                </h3>
                <p class="text-desc text-[#736862] leading-relaxed">>
                  手機掃 QR Code 就能開通，不用換實體卡；買之前先確認手機支援 eSIM。
                </p>
              </div>

              <div
                class="flex flex-col items-start sm:items-end justify-between gap-2 shrink-0"
              >
                <AffiliateCompareButtons
                  class="w-full sm:w-64"
                  label="三家比價看看"
                  :links="group.links"
                  @click="handleEsimClick(group.country, $event as AffiliateProvider)"
                />
              </div>
            </div>

            <div
              v-for="rawPass in displayPasses"
              :id="`pass-${rawPass.id}`"
              :key="rawPass.id"
              class="scroll-mt-44 py-5 first:pt-0 last:pb-0 flex flex-col gap-3 transition-colors duration-500"
              :class="highlightedPassId === rawPass.id ? '-mx-2 px-2 rounded-xl bg-[#DCEFE0] ring-2 ring-[#4A6B5D]/50' : ''"
            >
              <!-- 單欄：價格與購買資訊接在說明下面，不推到最右邊 -->
              <div class="min-w-0 space-y-1.5">
                <div class="flex flex-wrap items-center gap-2 text-mini">
                  <span
                    class="font-mono-num rounded-full bg-[#EDE6DA] px-2.5 py-0.5 text-[#4A6B5D] font-semibold"
                  >
                    {{ formatUseDays(rawPass.useDays, passCoverage(rawPass)?.days) }}
                  </span>
                  <span class="text-[#B84A27] font-semibold">{{
                    rawPass.tag
                  }}</span>
                </div>
                <h3 class="text-card font-bold text-[#3D2C24]">
                  {{ rawPass.name }}
                </h3>
                <p class="text-desc text-[#736862] leading-relaxed">>
                  {{ rawPass.reason }}
                </p>
                <div
                  v-if="passCoverage(rawPass)"
                  class="rounded-xl bg-[#FAF8F3] px-3 py-2 text-mini leading-relaxed text-[#736862]"
                >
                  <p class="font-semibold text-[#4A6B5D]">
                    {{ passCoverage(rawPass)!.label }}
                  </p>
                  <ul>
                    <li v-for="line in passCoverage(rawPass)!.items" :key="line">{{ line }}</li>
                  </ul>
                </div>
              </div>

              <div class="flex w-full flex-col items-start gap-2 sm:max-w-sm">
                <span
                  class="font-mono-num text-label font-semibold text-[#3D2C24]"
                >
                  {{ rawPass.priceText }}
                </span>
                <AffiliateCompareButtons
                  v-if="getPassProviderLinks(rawPass).length > 0"
                  class="w-full"
                  label="三家比價看看"
                  :links="getPassProviderLinks(rawPass)"
                  @click="handlePassClick(rawPass, $event as AffiliateProvider)"
                />
                <p v-else class="w-full rounded-lg bg-[#F2EDE4] px-3 py-1.5 text-mini leading-relaxed text-[#736862]">
                  <span class="text-[#736862]">哪裡買</span><br />{{ passBuyWhere(rawPass.name) }}
                </p>
              </div>
            </div>

            <!-- 單點景點票：站卡有票券連結的景點，彙整區也要收進來 -->
            <div
              v-for="item in stopTicketSummary"
              :key="`stop-ticket-${item.key}`"
              class="py-5 first:pt-0 last:pb-0 flex flex-col gap-3"
            >
              <div class="min-w-0 space-y-1.5">
                <div class="text-desc flex flex-wrap items-center gap-2">
                  <span class="font-mono-num rounded-full bg-[#EDE6DA] px-2.5 py-0.5 text-[#4A6B5D] font-semibold">
                    {{ item.dayNumbers.map((d) => `Day ${d}`).join(" · ") }} 使用
                  </span>
                  <span class="text-[#B84A27] font-semibold">單點門票</span>
                </div>
                <h3 class="text-card font-bold text-[#3D2C24]">
                  {{ item.label }}
                </h3>
                <p class="text-desc text-[#736862] leading-relaxed">
                  用在{{ item.stopName }}，只限這個景點。
                </p>
              </div>
              <AffiliateCompareButtons
                class="w-full sm:max-w-sm"
                label="三家比價看看"
                :links="item.links"
                @click="handleStopTicketClick(item.key, $event as AffiliateProvider)"
              />
            </div>

          </div>
        </section>

        <!-- 常見問題：預設收合。複製 CTA 全頁只有標題旁那一顆，這裡不重複 -->
        <section id="faq" class="paper-panel overflow-hidden scroll-mt-32">
          <!-- FAQ：預設收合，只佔一行，點了才展開答案 -->
          <div class="px-4 sm:px-5">
            <h2 class="pt-3 text-mini font-bold tracking-wide text-[#736862]">
              常見問題
            </h2>
            <div class="divide-y divide-[#DDD3C4]">
              <details
                v-for="faq in itinerary.faqs"
                :key="faq.question"
                class="group"
              >
                <summary
                  class="cursor-pointer min-h-[44px] py-2 font-semibold text-body text-[#3D2C24] flex items-center justify-between gap-3 list-none"
                >
                  <span>{{ faq.question }}</span>
                  <ChevronIcon class="shrink-0 text-[#736862] group-open:rotate-180" />
                </summary>
                <div class="pb-3 space-y-2">
                  <p class="text-desc text-[#736862] leading-relaxed">
                    {{ faq.answer }}
                  </p>
                  <AffiliateCompareButtons
                    v-for="area in faqHotelAreas(faq)"
                    :key="area"
                    class="max-w-md"
                    :label="`查${area}房價・三家比價看看`"
                    :links="hotelCompareLinks(`${area}飯店`)"
                  />
                </div>
              </details>
            </div>
          </div>
        </section>

        <!-- 延伸閱讀：用一條分隔線跟本文區隔，卡片對齊精選行程文創框 -->
        <section class="mt-16 space-y-4 border-t border-[#DDD3C4] pt-8">
          <div>
            <h2 class="text-section font-black text-[#3D2C24]">更多行程靈感</h2>
            <p class="mt-1 text-mini text-[#736862]">
              {{ hasSameRegionRelated ? "同地區的其他排法優先，看到喜歡的可以直接複製修改。" : `${itinerary.country || "這個地區"}還沒有其他排法，先看看其他地方的熱門路線。` }}
            </p>
          </div>
          <!-- 手機橫滑；平板以上改成格狀排好，不用左右滑 -->
          <div class="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
            <NuxtLink
              v-for="other in otherItineraries"
              :key="other.slug"
              :to="`/itinerary/${other.slug}`"
              class="doodle-card-sm doodle-press w-[72%] shrink-0 snap-start p-4 sm:w-auto"
            >
              <span class="font-mono-num rounded-full bg-[#DCEFE0] px-2 py-0.5 text-mini font-semibold text-[#385347]">
                {{ other.country }} · {{ other.cityName }} {{ other.daysCount }}D
              </span>
              <span class="mt-2.5 flex items-start gap-2">
                <span class="min-w-0 flex-1 text-label font-semibold leading-snug text-[#3D2C24]">{{ other.title }}</span>
                <span aria-hidden="true" class="shrink-0 text-[#736862]">→</span>
              </span>
            </NuxtLink>
          </div>
        </section>
      </div>

      <!-- 桌面版右側固定邊欄 -->
      <aside v-if="showSidebarAd" class="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
        <!-- 廣告版位 4：桌面版固定側邊欄 300x250 -->
        <AdsAdSlot
          variant="sticky-sidebar"
          slot-label="固定側邊欄 300×250 廣告"
        />

      </aside>
    </div>

    <!-- 頁尾留白：懸浮按鈕不遮住最後的延伸閱讀 -->
    <div class="h-24" aria-hidden="true" />

    <!-- 底部浮動複製按鈕：滑完整份行程才決定要拿來改，不用捲回最上方 -->
    <button
      v-if="!showCopyModal && showFloatingCopy"
      type="button"
      class="fixed right-5 z-30 btn-ink doodle-press h-11 px-5 text-label font-bold shadow-lg bottom-[calc(1.25rem+env(safe-area-inset-bottom))]"
      @click="handleCopyToPlanner"
    >
      複製到我的行程 →
    </button>

    <AddDayToTripSheet
      v-if="itinerary"
      :open="addDayNumber !== null"
      :itinerary="itinerary"
      :day-number="addDayNumber || 1"
      @close="addDayNumber = null"
      @pick-trip="pickTripForDay"
      @new-trip="newTripFromDay"
    />
    <!-- 複製到我的行程彈窗：補填自己的出發日與班機（皆可略過） -->
    <BottomSheet
      :open="showCopyModal"
      label="複製到我的行程"
      panel-class="overflow-hidden sm:max-w-md"
      @close="showCopyModal = false"
    >
      <div class="flex shrink-0 items-center justify-between gap-3 border-b border-[#EDE6DA] px-5 pt-2 pb-3">
        <h2 id="copy-modal-title" class="text-card font-bold text-[#3D2C24]">
          複製到我的行程
        </h2>
        <button
          type="button"
          class="btn-icon-md btn-close"
          aria-label="關閉視窗"
          @click="showCopyModal = false"
        ><CloseIcon :size="18" /></button>
      </div>

      <div class="flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 text-desc" data-scroll-lock-allow>
        <p class="text-[#736862] leading-relaxed">
          已為你複製這篇攻略的<strong class="text-[#3D2C24]">景點順序、停留時間與交通方式</strong>。出發日期與航班不會沿用作者資料，可以先填入你的資訊，或直接略過進去再填。
        </p>

        <!-- 出發日期 -->
        <div class="space-y-1.5">
          <label for="copy-start-date" class="block text-label font-semibold text-[#3D2C24]">
            出發日期（選填）
          </label>
          <input
            id="copy-start-date"
            v-model="copyStartDate"
            type="date"
            class="input input-sm w-full text-body"
          />
        </div>

        <!-- 去回程航班（選填）；只排當地的行程不需要航班 -->
        <div v-if="!isLocalRoute" class="space-y-2 border-t border-[#EDE6DA] pt-3">
          <p class="text-label font-semibold text-[#3D2C24]">
            去回程航班（選填，不填可留空）
          </p>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label for="copy-ob-no" class="mb-1 block text-mini text-[#736862]">
                去程班號
              </label>
              <input
                id="copy-ob-no"
                v-model="copyOutboundFlightNo"
                type="text"
                placeholder="例如 BR198"
                class="input input-sm w-full text-body"
              />
            </div>
            <div>
              <label for="copy-arr-time" class="mb-1 block text-mini text-[#736862]">
                當地落地時間
              </label>
              <Time24Input
                id="copy-arr-time"
                v-model="copyArrivalTime"
                class="input input-sm w-full text-body"
              />
            </div>
            <div>
              <label for="copy-ret-no" class="mb-1 block text-mini text-[#736862]">
                回程班號
              </label>
              <input
                id="copy-ret-no"
                v-model="copyReturnFlightNo"
                type="text"
                placeholder="例如 BR197"
                class="input input-sm w-full text-body"
              />
            </div>
            <div>
              <label for="copy-dep-time" class="mb-1 block text-mini text-[#736862]">
                回程起飛時間
              </label>
              <Time24Input
                id="copy-dep-time"
                v-model="copyDepartureTime"
                class="input input-sm w-full text-body"
              />
            </div>
          </div>
        </div>
      </div>

      <div class="flex shrink-0 flex-col justify-end gap-2 border-t border-[#EDE6DA] bg-[#FAF8F3] px-5 py-3.5 sm:flex-row sm:items-center">
        <button
          type="button"
          class="btn-line h-10 px-4 text-label"
          @click="confirmCopyToPlanner(true)"
        >
          先略過，直接進入
        </button>
        <button
          type="button"
          class="btn-ink doodle-press h-10 px-5 text-label"
          @click="confirmCopyToPlanner(false)"
        >
          確認建立我的行程 →
        </button>
      </div>
    </BottomSheet>
  </article>
</template>
