<script setup lang="ts">
import BoardingPassCards from "~/components/planner/BoardingPassCards.vue";
import { PUBLIC_ITINERARIES } from "~/data/itineraries";
import { getPlaceById } from "~/data/places";
import { SAMPLE_CITY_HOTELS } from "~/data/sampleHotels";
import { buildAffiliateUrl, buildTicketSearchUrl, type AffiliateProvider } from "~/config/affiliates";
import {
  encodePlannerSharePayload,
  estimateTravelMinutes,
} from "~/utils/routeMath";
import { formatPublishDate, itineraryPublishDate } from "~/utils/publishDate";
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

const selectedMapDay = ref<number | "all">(1);
const activeQuickTab = ref<string>("passes");
const highlightedPlaceId = ref<string | null>(null);
const isProgrammaticScroll = ref(false);
let scrollLockTimer: ReturnType<typeof setTimeout> | null = null;

// 點擊快速 Tab 平滑跳轉到指定區塊（含頂部導覽高度補償，並同步切換右側地圖天數）
function jumpToSection(sectionId: string, dayNum?: number) {
  activeQuickTab.value = sectionId;
  if (typeof dayNum === "number") {
    selectedMapDay.value = dayNum;
  }
  if (import.meta.client) {
    isProgrammaticScroll.value = true;
    if (scrollLockTimer) clearTimeout(scrollLockTimer);
    scrollLockTimer = setTimeout(() => {
      isProgrammaticScroll.value = false;
    }, 650);

    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
}

// 捲動頁面時自動追蹤目前所在段落，即時更新 JUMP TO 高亮頁籤
function updateActiveTabOnScroll() {
  if (!import.meta.client || isProgrammaticScroll.value || !itinerary.value) return;

  const sectionIds: string[] = [];
  itinerary.value.days.forEach((d) => {
    sectionIds.push(`day-${d.dayNumber}`);
  });
  if (itinerary.value.recommendedPasses.length > 0) {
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

onMounted(() => {
  if (!import.meta.client) return;
  updateActiveTabOnScroll();
  window.addEventListener("scroll", updateActiveTabOnScroll, { passive: true });
});

onBeforeUnmount(() => {
  if (!import.meta.client) return;
  window.removeEventListener("scroll", updateActiveTabOnScroll);
  if (scrollLockTimer) clearTimeout(scrollLockTimer);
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
    getPlaceById(placeId)
  );
}

const mapPlaces = computed<Place[]>(() => {
  if (!itinerary.value) return [];
  const targetDays =
    selectedMapDay.value === "all"
      ? itinerary.value.days
      : itinerary.value.days.filter(
          (d) => d.dayNumber === selectedMapDay.value,
        );

  return targetDays
    .flatMap((day) => day.stops.map((stop) => resolveStopPlace(stop.placeId)))
    .filter((p): p is Place => Boolean(p));
});

const relatedGuideSlug = computed(() => {
  if (!itinerary.value) return "busan";
  if (itinerary.value.cityId === "kansai") return "osaka-kyoto";
  return "busan";
});

const runtimeConfig = useRuntimeConfig();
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

const ogImageUrl = computed(
  () => CITY_OG_IMAGES[itinerary.value?.cityId || "kansai"] || CITY_OG_IMAGES.kansai,
);

const publishDateLabel = computed(() =>
  itinerary.value ? formatPublishDate(itinerary.value) : "",
);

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
        name: "旅跡 TripFly 首頁",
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

// 依套票的 useDays 文字（例如 "Day 1 · Day 5"、"Day 2 – Day 4"、"全日"）判斷該套票是否適用於指定天數
function getPassesForDay(dayNumber: number): ItineraryPassItem[] {
  if (!itinerary.value) return [];
  return itinerary.value.recommendedPasses.filter((pass) => {
    const text = pass.useDays;
    if (text.includes("全程") || text.includes("全日")) return true;
    const rangeMatch = text.match(/Day\s*(\d+)\s*[–-]\s*Day\s*(\d+)/i);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      return dayNumber >= start && dayNumber <= end;
    }
    const dayMatches = Array.from(text.matchAll(/Day\s*(\d+)/gi)).map((m) =>
      Number(m[1]),
    );
    if (dayMatches.includes(dayNumber)) return true;
    if (text.includes("機場") && (dayNumber === 1 || dayNumber === itinerary.value!.days.length)) {
      return true;
    }
    return false;
  });
}

// 複製到我的行程前的輕量彈窗：讓使用者補填自己的出發日期與航班（皆可略過）
const showCopyModal = ref(false);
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
    Boolean(
      copyOutboundFlightNo.value.trim() ||
        copyArrivalTime.value.trim() ||
        copyReturnFlightNo.value.trim() ||
        copyDepartureTime.value.trim(),
    );

  const state: PlannerState = {
    id: `copy-${itinerary.value.slug}`,
    title: `${itinerary.value.cityName} 自訂版：${itinerary.value.title}`,
    cityId: itinerary.value.cityId,
    startDate:
      !skipPersonalInfo && copyStartDate.value.trim()
        ? copyStartDate.value.trim()
        : undefined,
    transportMode:
      itinerary.value.transportMode === "自駕為主" ? "car" : "transit",
    flight: hasFlightInput
      ? {
          outboundFlightNo: copyOutboundFlightNo.value.trim() || undefined,
          arrivalTime: copyArrivalTime.value.trim() || "12:00",
          returnFlightNo: copyReturnFlightNo.value.trim() || undefined,
          departureTime: copyDepartureTime.value.trim() || "18:00",
        }
      : undefined,
    customPlaces: itinerary.value.customPlaces,
    ownedPassIds: itinerary.value.isCommunity
      ? itinerary.value.recommendedPasses.map((p) => p.id)
      : undefined,
    days: itinerary.value.days.map((day) => {
      const stayOverrides: Record<number, number> = {};
      const stopStartOverrides: Record<number, string> = {};
      const stopNotes: Record<number, string> = {};
      const segmentOverrides: PlannerState["days"][number]["segmentOverrides"] = {};
      day.stops.forEach((s, idx) => {
        const stay = s.stayMinutes ?? resolveStopPlace(s.placeId)?.stayMinutes;
        if (stay) stayOverrides[idx] = stay;
        if (s.startTime) stopStartOverrides[idx] = s.startTime;
        if (s.note) stopNotes[idx] = s.note;
        if (s.transportToNext) {
          segmentOverrides[idx] = {
            mode: s.transportToNext.mode,
            minutes: s.transportToNext.minutes,
            bufferMinutes: s.transportToNext.gapMinutes || undefined,
          };
        }
      });
      return {
        dayNumber: day.dayNumber,
        title: day.title,
        placeIds: day.stops.map((s) => s.placeId),
        stayOverrides,
        stopStartOverrides,
        stopNotes,
        segmentOverrides,
        passIds: getPassesForDay(day.dayNumber).map((p) => p.id),
      };
    }),
  };

  trackEvent("copy_itinerary", {
    slug: itinerary.value.slug,
    city: itinerary.value.cityId,
  });

  showCopyModal.value = false;
  const token = encodePlannerSharePayload(state);
  router.push(`/planner/${state.id}?data=${token}`);
}

function getNextSegmentHint(
  stops: { placeId: string; transportToNext?: { modeLabel: string; minutes: number; gapMinutes: number } }[],
  index: number,
) {
  if (index >= stops.length - 1) return null;
  const actual = stops[index].transportToNext;
  if (actual) {
    return {
      modeLabel: actual.modeLabel,
      minutes: actual.minutes,
      gapMinutes: actual.gapMinutes,
      distanceKm: null as number | null,
    };
  }
  const current = resolveStopPlace(stops[index].placeId);
  const next = resolveStopPlace(stops[index + 1].placeId);
  if (!current || !next || (!current.lat && !current.lng) || (!next.lat && !next.lng)) return null;
  const est = estimateTravelMinutes(current, next, "transit");
  return { ...est, gapMinutes: 0 };
}

// 同一張交通套票同時提供 Klook / KKday / Trip.com 精準搜尋直達按鈕，絕不連到無效或過期商品編號
function getPassProviderLinks(pass: ItineraryPassItem): Array<{
  provider: AffiliateProvider;
  url: string;
}> {
  const providers: AffiliateProvider[] = [pass.provider];
  for (const extra of pass.extraProviders || []) {
    if (!providers.includes(extra.provider)) providers.push(extra.provider);
  }
  for (const fallback of ["Klook", "KKday", "Trip.com"] as AffiliateProvider[]) {
    if (!providers.includes(fallback)) providers.push(fallback);
  }

  return providers.map((provider) => ({
    provider,
    url: buildTicketSearchUrl(provider, pass.name, `itinerary_pass_${slug.value}`),
  }));
}

function handlePassClick(pass: ItineraryPassItem, provider: AffiliateProvider) {
  trackEvent("click_affiliate", {
    offer_id: pass.id,
    provider,
    source_page: `itinerary_pass:${slug.value}`,
  });
}

const otherItineraries = computed(() =>
  PUBLIC_ITINERARIES.filter((item) => item.slug !== slug.value),
);
</script>

<template>
  <article v-if="itinerary" class="max-w-6xl mx-auto px-5 sm:px-8 pt-8 pb-12">
    <!-- 麵包屑與頁面定位說明（一眼區分「範本行程」與「我的行程」） -->
    <div class="mb-5 space-y-3">
      <nav
        aria-label="麵包屑"
        class="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#7B91A1] flex items-center gap-2"
      >
        <NuxtLink to="/" class="hover:text-[#1E3240]">HOME</NuxtLink>
        <span>/</span>
        <NuxtLink to="/itinerary" class="hover:text-[#1E3240] transition-colors">行程攻略</NuxtLink>
        <span>/</span>
        <span class="text-[#1E3240]">{{ itinerary.cityName }}</span>
      </nav>
      <div class="rounded-xl bg-white border border-[#D7E1E8] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5D7485]">
        <p>
          <span class="badge badge-success badge-pill badge-sm mr-2">行程攻略</span>
          <template v-if="itinerary.isCommunity">
            這是 {{ itinerary.authorName || "旅人" }} 公開分享的行程安排<template v-if="itinerary.startDate">（出發日 {{ itinerary.startDate }}）</template>，站點與時間照作者排的顯示；想微調順序或換上自己的班機，點「複製到我的行程」即可自由修改。
          </template>
          <template v-else>
            這是參考路線，可直接照著走；想微調順序或換上自己的班機，點「複製到我的行程」即可自由修改。
          </template>
        </p>
        <button
          type="button"
          class="shrink-0 text-[#1E3240] hover:text-[#4A6B5D] font-semibold underline underline-offset-4"
          @click="handleCopyToPlanner"
        >
          複製到我的行程 →
        </button>
      </div>
    </div>

    <!-- 雜誌專欄文章式表頭（無漸層色塊） -->
    <header class="border-b border-[#1E3240] pb-8">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
        <div class="lg:col-span-8 space-y-3">
          <p
            class="font-mono-num text-xs text-[#4A6B5D] font-semibold tracking-wider"
          >
            {{ itinerary.daysCount }} DAYS ITINERARY ·
            {{ itinerary.travelStyle }}
            <span v-if="itinerary.isCommunity" class="text-[#B84A27] ml-2">
              · 由 {{ itinerary.authorName || "匿名旅人" }} 公開分享
            </span>
          </p>
          <h1
            class="font-editorial text-2xl sm:text-4xl font-bold text-[#1E3240] leading-[1.25]"
          >
            {{ itinerary.title }}
          </h1>
          <p
            class="text-sm sm:text-[15px] text-[#5D7485] leading-relaxed max-w-2xl"
          >
            {{ itinerary.seoDescription }}
          </p>
          <p class="font-mono-num text-[11px] text-[#7B91A1] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span><template v-if="publishDateLabel">{{ publishDateLabel }} 公開 · </template>更新於 {{ itinerary.updatedAt }} · 票價與營業時間以官方最新公告為準</span>
            <a
              v-if="itinerary.isCommunity"
              :href="`mailto:hello@tripfly.app?subject=${encodeURIComponent('回報異常旅人分享：' + itinerary.slug)}`"
              class="text-[#8FA4B3] hover:text-[#B84A27] underline underline-offset-4"
            >
              回報不當內容
            </a>
          </p>
        </div>

        <div
          class="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-2.5 lg:items-end"
        >
          <button
            type="button"
            class="btn btn-brand btn-pill w-full sm:w-auto lg:w-full text-xs sm:text-sm font-medium"
            @click="handleCopyToPlanner"
          >
            複製到我的行程修改 →
          </button>
          <NuxtLink
            :to="`/guides/${relatedGuideSlug}`"
            class="btn btn-pill w-full sm:w-auto lg:w-full text-center text-xs font-medium"
          >
            {{ itinerary.cityName }}機場與交通票券懶人包
          </NuxtLink>
        </div>
      </div>

      <!-- 關鍵資訊橫列 -->
      <dl
        class="mt-8 pt-5 border-t border-[#D7E1E8] grid grid-cols-2 md:grid-cols-4 gap-5 text-xs"
      >
        <div v-if="itinerary.totalBudgetTwd">
          <dt
            class="text-[11px] tracking-wider text-[#7B91A1]"
          >
            預估預算
          </dt>
          <dd class="font-semibold text-[#1E3240] mt-1">
            {{ itinerary.totalBudgetTwd }}
          </dd>
        </div>
        <div>
          <dt
            class="text-[11px] tracking-wider text-[#7B91A1]"
          >
            主要交通
          </dt>
          <dd class="font-semibold text-[#1E3240] mt-1">
            {{ itinerary.transportMode }}
          </dd>
        </div>
        <div v-if="itinerary.bestSeason">
          <dt
            class="text-[11px] tracking-wider text-[#7B91A1]"
          >
            適合季節
          </dt>
          <dd class="font-semibold text-[#1E3240] mt-1">
            {{ itinerary.bestSeason }}
          </dd>
        </div>
        <div>
          <dt
            class="text-[11px] tracking-wider text-[#7B91A1]"
          >
            最後更新
          </dt>
          <dd class="font-mono-num font-semibold text-[#1E3240] mt-1">
            {{ itinerary.updatedAt }}
          </dd>
        </div>
      </dl>
    </header>

    <!-- 作者實訪筆記卡片（提升真實旅人經驗與信任感） -->
    <section
      v-if="itinerary.authorBio"
      class="mt-6 rounded-2xl bg-[#E3ECE6]/55 border border-[#C5D8CC] px-5 py-4 flex items-start gap-3.5"
      aria-label="作者實訪筆記"
    >
      <div
        class="shrink-0 h-10 w-10 rounded-full bg-[#1E3240] text-white flex items-center justify-center text-sm font-semibold"
        aria-hidden="true"
      >
        {{ (itinerary.authorName || "旅").slice(0, 1) }}
      </div>
      <div class="space-y-1 min-w-0">
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <span class="font-semibold text-[#1E3240]">
            {{ itinerary.authorName || "旅跡實訪編輯" }}
          </span>
          <span
            v-if="itinerary.visitedDate"
            class="badge badge-success badge-pill badge-sm"
          >
            {{ itinerary.visitedDate }}
          </span>
        </div>
        <p class="text-xs sm:text-[13px] text-[#385347] leading-relaxed">
          「{{ itinerary.authorBio }}」
        </p>
      </div>
    </section>

    <!-- 行程實景封面大圖（供讀者視覺預覽與 SEO 圖片索引） -->
    <figure class="mt-8 rounded-2xl overflow-hidden border border-[#D7E1E8] bg-[#E6EEF3]">
      <div class="aspect-[21/9] sm:aspect-[24/9] w-full overflow-hidden">
        <img
          :src="ogImageUrl"
          :alt="`${itinerary.cityName}自由行：${itinerary.title}`"
          class="h-full w-full object-cover"
        />
      </div>
    </figure>

    <!-- 廣告版位 1：行程總覽下方（首屏下方橫幅） -->
    <div class="my-8">
      <AdsAdSlot variant="hero-below" slot-label="首屏下方橫幅廣告" />
    </div>

    <!-- 參考去回程航班登機證（預設收合，區隔範本頁與我的行程頁，想看再展開） -->
    <section
      v-if="itinerary.isCommunity && itinerary.flight"
      class="my-6 rounded-2xl bg-white border border-[#D7E1E8] px-5 py-4 text-xs sm:text-sm text-[#1E3240] space-y-1.5"
      aria-label="作者航班"
    >
      <p class="flex items-center gap-2">
        <span class="badge badge-pill badge-sm">作者航班</span>
        <span class="text-[#5D7485]">照作者填的顯示</span>
      </p>
      <p v-if="itinerary.flight.outboundFlightNo || itinerary.flight.arrivalTime">
        去程 {{ itinerary.flight.outboundAirline || "" }} {{ itinerary.flight.outboundFlightNo || "" }}
        <template v-if="itinerary.flight.outboundDepartTime">{{ itinerary.flight.outboundFromCode || "" }} {{ itinerary.flight.outboundDepartTime }} 出發</template>
        <template v-if="itinerary.flight.arrivalTime">→ {{ itinerary.flight.outboundToCode || "" }} {{ itinerary.flight.arrivalTime }} 抵達</template>
      </p>
      <p v-if="itinerary.flight.returnFlightNo || itinerary.flight.departureTime">
        回程 {{ itinerary.flight.returnAirline || "" }} {{ itinerary.flight.returnFlightNo || "" }}
        <template v-if="itinerary.flight.departureTime">{{ itinerary.flight.returnFromCode || "" }} {{ itinerary.flight.departureTime }} 出發</template>
        <template v-if="itinerary.flight.returnArrivalTime">→ {{ itinerary.flight.returnToCode || "" }} {{ itinerary.flight.returnArrivalTime }} 抵達</template>
      </p>
    </section>
    <details v-else-if="!itinerary.isCommunity" class="my-6 rounded-2xl bg-white border border-[#D7E1E8] px-5 py-3.5 group">
      <summary class="cursor-pointer list-none flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[#1E3240]">
        <div class="flex items-center gap-2">
          <span class="badge badge-pill badge-sm">
            參考航班
          </span>
          <span>範例參考，非你的航班（點擊展開登機證與時差）</span>
        </div>
        <span class="font-mono-num text-[11px] text-[#4A6B5D] group-open:hidden">展開 ▾</span>
        <span class="font-mono-num text-[11px] text-[#7B91A1] hidden group-open:inline">收合 ▴</span>
      </summary>
      <div class="pt-4 mt-3 border-t border-[#E6EEF3]">
        <BoardingPassCards
          :city-id="itinerary.cityId"
          :days-count="itinerary.daysCount"
          :show-sample-badge="true"
        />
      </div>
    </details>

    <!-- 吸頂式快速跳轉頁籤列（Quick Jump Tabs） -->
    <nav
      aria-label="行程段落快速跳轉"
      class="sticky top-16 z-20 -mx-5 sm:-mx-8 px-5 sm:px-8 mb-8 bg-[#F4F7F9]/95 backdrop-blur border-y border-[#D7E1E8]"
    >
      <div class="flex items-center gap-5 overflow-x-auto py-3 text-xs">
        <span
          class="text-[11px] tracking-wider text-[#8FA4B3] shrink-0"
        >
          快速跳轉
        </span>
        <button
          v-for="day in itinerary.days"
          :key="`quick-day-${day.dayNumber}`"
          type="button"
          class="font-mono-num whitespace-nowrap pb-0.5 border-b-2 transition-colors"
          :class="
            activeQuickTab === `day-${day.dayNumber}`
              ? 'border-[#4A6B5D] text-[#1E3240] font-semibold'
              : 'border-transparent text-[#5D7485] hover:text-[#1E3240]'
          "
          @click="jumpToSection(`day-${day.dayNumber}`, day.dayNumber)"
        >
          DAY {{ String(day.dayNumber).padStart(2, "0") }}
        </button>
        <button
          v-if="itinerary.recommendedPasses.length > 0"
          type="button"
          class="whitespace-nowrap pb-0.5 border-b-2 transition-colors"
          :class="
            activeQuickTab === 'passes'
              ? 'border-[#4A6B5D] text-[#1E3240] font-semibold'
              : 'border-transparent text-[#5D7485] hover:text-[#1E3240]'
          "
          @click="jumpToSection('passes')"
        >
          交通套票
        </button>
        <button
          type="button"
          class="whitespace-nowrap pb-0.5 border-b-2 transition-colors"
          :class="
            activeQuickTab === 'faq'
              ? 'border-[#4A6B5D] text-[#1E3240] font-semibold'
              : 'border-transparent text-[#5D7485] hover:text-[#1E3240]'
          "
          @click="jumpToSection('faq')"
        >
          常見問題
        </button>
      </div>
    </nav>

    <!-- 主內容雙欄 -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
      <div class="lg:col-span-8 space-y-10">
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
              class="flex flex-col sm:flex-row sm:items-baseline justify-between gap-3 border-b border-[#D7E1E8] pb-5 mb-7"
            >
              <div>
                <span
                  class="font-mono-num text-xs font-semibold tracking-[0.18em] text-[#4A6B5D]"
                >
                  DAY {{ String(day.dayNumber).padStart(2, "0") }}
                </span>
                <h2
                  class="font-editorial text-xl font-bold text-[#1E3240] mt-1"
                >
                  {{ day.title }}
                </h2>
                <p
                  class="text-xs sm:text-sm text-[#5D7485] mt-1.5 leading-relaxed"
                >
                  {{ day.summary }}
                </p>
              </div>
              <div
                v-if="day.estimatedTransportTwd !== undefined || day.estimatedFoodTicketTwd !== undefined"
                class="shrink-0 font-mono-num text-[11px] text-[#7B91A1] sm:text-right space-y-0.5"
              >
                <p v-if="day.estimatedTransportTwd !== undefined">交通 NT$ {{ day.estimatedTransportTwd.toLocaleString() }}</p>
                <p v-if="day.estimatedFoodTicketTwd !== undefined">餐飲門票 NT$ {{ day.estimatedFoodTicketTwd.toLocaleString() }}</p>
              </div>
            </div>

            <!-- 扁平化時間軸（不穿插重複票券卡，維持流暢閱讀體驗） -->
            <ol class="space-y-6">
              <li
                v-for="(stop, stopIdx) in day.stops"
                :id="`stop-${stop.placeId}`"
                :key="`${day.dayNumber}-${stop.placeId}-${stopIdx}`"
                class="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-5 scroll-mt-36 transition-colors"
                :class="
                  highlightedPlaceId === stop.placeId
                    ? 'bg-[#E3ECE6] -mx-3 px-3 py-2'
                    : ''
                "
              >
                <div
                  class="sm:col-span-2 flex sm:flex-col items-baseline gap-2 pt-0.5"
                >
                  <span
                    class="font-mono-num text-sm font-semibold text-[#1E3240] whitespace-nowrap"
                  >
                    {{ stop.startTime }}<template v-if="stop.endTime">–{{ stop.endTime }}</template>
                  </span>
                  <span class="font-mono-num text-[11px] text-[#8FA4B3] whitespace-nowrap">
                    停留 {{ stop.stayMinutes ?? resolveStopPlace(stop.placeId)?.stayMinutes }} 分
                  </span>
                </div>

                <div
                  class="sm:col-span-10 pb-6 border-l border-[#D7E1E8] pl-5 space-y-3"
                  :class="
                    stopIdx === day.stops.length - 1
                      ? 'border-l-transparent pb-0'
                      : ''
                  "
                >
                  <div class="space-y-1.5">
                    <div class="flex items-baseline gap-2.5 flex-wrap">
                      <h3 class="text-base font-bold text-[#1E3240]">
                        {{ stop.name || resolveStopPlace(stop.placeId)?.name || "自訂站點" }}
                      </h3>
                      <span v-if="stop.category || resolveStopPlace(stop.placeId)?.category" class="text-[11px] text-[#7B91A1]">
                        {{ stop.category || resolveStopPlace(stop.placeId)?.category }}
                      </span>
                      <span v-if="stop.openHours || resolveStopPlace(stop.placeId)?.openHours" class="text-[11px] text-[#8FA4B3]">
                        · {{ stop.openHours || resolveStopPlace(stop.placeId)?.openHours }}
                      </span>
                    </div>
                    <p v-if="stop.note" class="text-sm text-[#3C5464] leading-relaxed whitespace-pre-line">
                      {{ stop.note }}
                    </p>
                    <p
                      v-if="stop.insiderTip"
                      class="text-xs text-[#5D7485] leading-relaxed pl-3 border-l border-[#C5D8CC]"
                    >
                      {{ stop.insiderTip }}
                    </p>
                  </div>

                  <!-- 往下一站移動資訊（純交通提示，票券統一收斂於文末） -->
                  <div
                    v-if="stopIdx < day.stops.length - 1"
                    class="pt-2 text-xs text-[#4A6B5D] flex flex-wrap items-center gap-2"
                  >
                    <span class="font-mono-num text-[11px]">↓</span>
                    <span v-if="stop.transportHint">{{
                      stop.transportHint
                    }}</span>
                    <span v-else-if="getNextSegmentHint(day.stops, stopIdx)">
                      {{ getNextSegmentHint(day.stops, stopIdx)?.modeLabel }}
                      {{ getNextSegmentHint(day.stops, stopIdx)?.minutes }} 分鐘<template v-if="getNextSegmentHint(day.stops, stopIdx)?.gapMinutes">，空檔 {{ getNextSegmentHint(day.stops, stopIdx)?.gapMinutes }} 分鐘</template><template v-if="getNextSegmentHint(day.stops, stopIdx)?.distanceKm">（{{ getNextSegmentHint(day.stops, stopIdx)?.distanceKm }} km）</template>
                    </span>
                  </div>
                </div>
              </li>
            </ol>

            <!-- 當日小結與住宿建議（讓每一天都有清楚收尾） -->
            <div
              v-if="(day.estimatedTransportTwd !== undefined && day.estimatedFoodTicketTwd !== undefined) || day.stayHotel || !itinerary.isCommunity"
              class="mt-6 pt-4 border-t border-dashed border-[#D7E1E8] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
            >
              <div
                v-if="day.estimatedTransportTwd !== undefined && day.estimatedFoodTicketTwd !== undefined"
                class="rounded-xl bg-[#F4F7F9] px-3.5 py-2.5"
              >
                <p class="text-[11px] text-[#7B91A1]">
                  第 {{ day.dayNumber }} 天預算小計
                </p>
                <p class="font-mono-num text-[#1E3240] mt-0.5">
                  交通 NT$ {{ day.estimatedTransportTwd.toLocaleString() }} ＋ 餐飲門票 NT$ {{ day.estimatedFoodTicketTwd.toLocaleString() }} ＝
                  <strong class="text-[#4A6B5D]">NT$ {{ (day.estimatedTransportTwd + day.estimatedFoodTicketTwd).toLocaleString() }}</strong>
                </p>
              </div>
              <div
                v-if="itinerary.days.length > 1 && dayIndex === itinerary.days.length - 1"
                class="rounded-xl bg-[#F4F7F9] px-3.5 py-2.5"
              >
                <p class="text-[11px] text-[#7B91A1] font-medium">
                  返程日・無須住宿
                </p>
                <p class="font-semibold text-[#1E3240] mt-0.5">
                  整理行李前往機場搭機返台
                </p>
                <p class="text-[#5D7485] text-[11px] mt-0.5 leading-snug">
                  國際線建議提早 2.5 小時抵達機場辦理退稅與報到。
                </p>
              </div>
              <div
                v-else-if="day.stayHotel || !itinerary.isCommunity"
                class="rounded-xl bg-[#E3ECE6]/55 px-3.5 py-2.5"
              >
                <p class="text-[11px] text-[#4A6B5D] font-medium">
                  {{ itinerary.isCommunity ? "作者下榻飯店" : "示範下榻飯店" }}
                </p>
                <p class="font-semibold text-[#1E3240] mt-0.5">
                  {{ day.stayHotel?.name || SAMPLE_CITY_HOTELS[itinerary.cityId]?.place.name || "市區車站周邊飯店" }}
                </p>
                <p
                  v-if="day.stayHotel?.areaNote || !itinerary.isCommunity"
                  class="text-[#5D7485] text-[11px] mt-0.5 leading-snug"
                >
                  {{ day.stayHotel?.areaNote || SAMPLE_CITY_HOTELS[itinerary.cityId]?.areaNote || CITY_STAY_TIPS[itinerary.cityId] || "建議住主要車站周邊，隔日出發最省時。" }}
                </p>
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

        <!-- 本行程建議交通套票與票券清單（移至時間軸之後，先看動線再挑套票） -->
        <section
          v-if="itinerary.recommendedPasses.length > 0"
          id="passes"
          class="paper-panel p-6 sm:p-8 space-y-5 scroll-mt-32"
        >
          <div
            class="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-[#D7E1E8] pb-4"
          >
            <div>
              <p
                class="text-xs text-[#4A6B5D] font-semibold"
              >
                交通票券整理
              </p>
              <h2 class="font-editorial text-xl font-bold text-[#1E3240] mt-1">
                {{ itinerary.isCommunity ? "作者用到的交通套票" : "本行程會用到的交通套票" }}
              </h2>
              <p class="text-xs text-[#7B91A1] mt-1">
                <template v-if="itinerary.isCommunity">只列作者持有或在路段標記用到的票券，沒有自動加入的推薦商品。</template>
                <template v-else>點選票券連結皆會開啟新分頁，你原本正在看的行程不會不見。</template>
              </p>
            </div>
            <NuxtLink
              :to="`/guides/${relatedGuideSlug}`"
              class="text-xs font-medium text-[#5D7485] hover:text-[#1E3240] underline underline-offset-4"
            >
              完整票券比較表 →
            </NuxtLink>
          </div>

          <div class="divide-y divide-[#D7E1E8]">
            <div
              v-for="pass in itinerary.recommendedPasses"
              :key="pass.id"
              class="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div class="space-y-1.5">
                <div class="flex flex-wrap items-center gap-2 text-[11px]">
                  <span
                    class="font-mono-num bg-[#E6EEF3] border border-[#D7E1E8] px-2 py-0.5 text-[#4A6B5D] font-semibold"
                  >
                    {{ pass.useDays }}
                  </span>
                  <span class="text-[#B84A27] font-semibold">{{
                    pass.tag
                  }}</span>
                </div>
                <h3 class="text-sm sm:text-base font-bold text-[#1E3240]">
                  {{ pass.name }}
                </h3>
                <p class="text-xs text-[#5D7485] leading-relaxed">
                  {{ pass.reason }}
                </p>
              </div>

              <div
                class="flex flex-col items-start sm:items-end justify-between gap-2 shrink-0"
              >
                <span
                  class="font-mono-num text-sm font-semibold text-[#1E3240]"
                >
                  {{ pass.priceText }}
                </span>
                <div class="flex flex-wrap items-center sm:justify-end gap-1.5">
                  <a
                    v-for="(link, lIdx) in getPassProviderLinks(pass)"
                    :key="`${pass.id}-${link.provider}`"
                    :href="link.url"
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    class="inline-flex items-center gap-1 rounded-full border text-xs font-medium px-3 py-1 transition-colors"
                    :class="
                      lIdx === 0
                        ? 'border-[#1E3240] bg-[#1E3240] hover:bg-[#4A6B5D] hover:border-[#4A6B5D] text-white'
                        : 'border-[#C9D6DF] bg-white hover:border-[#1E3240] text-[#3C5464] hover:text-[#1E3240]'
                    "
                    @click="handlePassClick(pass, link.provider)"
                  >
                    <span>{{ link.provider }}</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- 常見問題 -->
        <section id="faq" class="paper-panel p-6 sm:p-8 space-y-4 scroll-mt-32">
          <h2 class="font-editorial text-xl font-bold text-[#1E3240]">
            常見問題
          </h2>
          <div class="divide-y divide-[#D7E1E8]">
            <details
              v-for="(faq, idx) in itinerary.faqs"
              :key="faq.question"
              :open="idx === 0"
              class="py-4 group"
            >
              <summary
                class="cursor-pointer font-semibold text-sm text-[#1E3240] flex items-center justify-between list-none"
              >
                <span>{{ faq.question }}</span>
                <span
                  class="font-mono-num text-xs text-[#7B91A1] group-open:rotate-45 transition-transform"
                  >+</span
                >
              </summary>
              <p class="mt-2.5 text-sm text-[#5D7485] leading-relaxed">
                {{ faq.answer }}
              </p>
            </details>
          </div>
        </section>

        <!-- 文末轉換 CTA：一鍵把這條路線帶進排程工作台 -->
        <section class="rounded-2xl bg-[#1E3240] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="space-y-1">
            <p class="font-mono-num text-[10px] uppercase tracking-[0.18em] text-[#A8C2D1]">
              CUSTOMIZE THIS ROUTE
            </p>
            <h2 class="text-lg">
              想增減景點或套上自己的班機日期？
            </h2>
            <p class="text-xs text-white/75">
              一鍵把這條{{ itinerary.cityName }}路線帶進我的行程，免登入直接拖曳微調、匯出 Excel 或旅行手冊。
            </p>
          </div>
          <button
            type="button"
            class="shrink-0 rounded-full bg-white hover:bg-[#E3ECE6] text-[#1E3240] text-xs sm:text-sm px-6 py-3 transition-colors"
            @click="handleCopyToPlanner"
          >
            用這條路線開始排我的行程 →
          </button>
        </section>

        <!-- 延伸閱讀 -->
        <section class="space-y-4">
          <h2
            class="text-sm font-semibold text-[#5D7485]"
          >
            更多行程攻略
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <NuxtLink
              v-for="other in otherItineraries"
              :key="other.slug"
              :to="`/itinerary/${other.slug}`"
              class="paper-panel p-5 hover:border-[#1E3240] transition-colors"
            >
              <span class="font-mono-num text-[11px] text-[#7B91A1]">
                {{ other.country }} · {{ other.cityName }} ·
                {{ other.daysCount }}D
              </span>
              <h3
                class="font-editorial text-base font-bold text-[#1E3240] mt-1.5 leading-snug"
              >
                {{ other.title }}
              </h3>
            </NuxtLink>
          </div>
        </section>
      </div>

      <!-- 桌面版右側固定邊欄 -->
      <aside class="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
        <div class="space-y-2.5">
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              class="font-mono-num px-2.5 py-1 text-[11px] border transition-colors"
              :class="
                selectedMapDay === 'all'
                  ? 'bg-[#1E3240] text-[#F4F7F9] border-[#1E3240]'
                  : 'bg-white text-[#5D7485] border-[#D7E1E8] hover:border-[#1E3240]'
              "
              @click="selectedMapDay = 'all'"
            >
              ALL
            </button>
            <button
              v-for="day in itinerary.days"
              :key="`map-tab-${day.dayNumber}`"
              type="button"
              class="font-mono-num px-2.5 py-1 text-[11px] border transition-colors"
              :class="
                selectedMapDay === day.dayNumber
                  ? 'bg-[#1E3240] text-[#F4F7F9] border-[#1E3240]'
                  : 'bg-white text-[#5D7485] border-[#D7E1E8] hover:border-[#1E3240]'
              "
              @click="selectedMapDay = day.dayNumber"
            >
              D{{ day.dayNumber }}
            </button>
          </div>

          <MapRouteMapPreview
            :places="mapPlaces"
            :title="
              selectedMapDay === 'all'
                ? '全行程座標動線'
                : `DAY ${String(selectedMapDay).padStart(2, '0')} 座標動線`
            "
            @select-place="handleSelectMapPlace"
          />
        </div>

        <!-- 廣告版位 4：桌面版固定側邊欄 300x250 -->
        <AdsAdSlot
          variant="sticky-sidebar"
          slot-label="固定側邊欄 300×250 廣告"
        />

        <div class="paper-panel p-5 space-y-3">
          <p class="font-editorial text-base font-bold text-[#1E3240]">
            依你的班機時間微調這份路線
          </p>
          <p class="text-xs text-[#5D7485] leading-relaxed">
            將這篇行程攻略複製到「我的行程」，自由增減景點、填入班機與住宿，並產生分享連結。
          </p>
          <button
            type="button"
            class="w-full bg-[#4A6B5D] hover:bg-[#3A574B] text-[#F4F7F9] text-xs font-medium py-2.5 transition-colors"
            @click="handleCopyToPlanner"
          >
            複製到我的行程 →
          </button>
        </div>
      </aside>
    </div>

    <!-- 複製到我的行程彈窗：補填自己的出發日與班機（皆可略過） -->
    <Teleport to="body">
      <div
        v-if="showCopyModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-[#1E3240]/45 backdrop-blur-[2px] p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="copy-modal-title"
        @click.self="showCopyModal = false"
      >
        <div class="w-full max-w-md rounded-2xl bg-white border border-[#D7E1E8] shadow-xl overflow-hidden">
          <div class="px-5 py-4 border-b border-[#E6EEF3] flex items-center justify-between gap-3">
            <div>
              <p class="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#4A6B5D] font-semibold">
                COPY TO MY TRIP
              </p>
              <h2 id="copy-modal-title" class="text-base font-bold text-[#1E3240] mt-0.5">
                複製到我的行程
              </h2>
            </div>
            <button
              type="button"
              class="h-8 w-8 rounded-full border border-[#D7E1E8] text-[#5D7485] hover:text-[#1E3240] hover:border-[#1E3240] flex items-center justify-center text-sm"
              aria-label="關閉視窗"
              @click="showCopyModal = false"
            >
              ×
            </button>
          </div>

          <div class="p-5 space-y-4 text-xs">
            <p class="text-[#5D7485] leading-relaxed">
              已為你複製這篇攻略的<strong class="text-[#1E3240]">景點順序、停留時間與交通方式</strong>。出發日期與航班不會沿用作者資料，可以先填入你的資訊，或直接略過進去再填。
            </p>

            <!-- 出發日期 -->
            <div class="space-y-1.5">
              <label for="copy-start-date" class="block font-medium text-[#1E3240]">
                出發日期（選填）
              </label>
              <input
                id="copy-start-date"
                v-model="copyStartDate"
                type="date"
                class="input input-sm w-full text-xs"
              />
            </div>

            <!-- 去回程航班（選填） -->
            <div class="space-y-2 pt-1 border-t border-[#E6EEF3]">
              <p class="font-medium text-[#1E3240]">
                去回程航班（選填，不填可留空）
              </p>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label for="copy-ob-no" class="block text-[11px] text-[#7B91A1] mb-1">
                    去程班號
                  </label>
                  <input
                    id="copy-ob-no"
                    v-model="copyOutboundFlightNo"
                    type="text"
                    placeholder="例如 BR198"
                    class="input input-sm w-full text-xs"
                  />
                </div>
                <div>
                  <label for="copy-arr-time" class="block text-[11px] text-[#7B91A1] mb-1">
                    當地落地時間
                  </label>
                  <input
                    id="copy-arr-time"
                    v-model="copyArrivalTime"
                    type="time"
                    class="input input-sm w-full text-xs"
                  />
                </div>
                <div>
                  <label for="copy-ret-no" class="block text-[11px] text-[#7B91A1] mb-1">
                    回程班號
                  </label>
                  <input
                    id="copy-ret-no"
                    v-model="copyReturnFlightNo"
                    type="text"
                    placeholder="例如 BR197"
                    class="input input-sm w-full text-xs"
                  />
                </div>
                <div>
                  <label for="copy-dep-time" class="block text-[11px] text-[#7B91A1] mb-1">
                    回程起飛時間
                  </label>
                  <input
                    id="copy-dep-time"
                    v-model="copyDepartureTime"
                    type="time"
                    class="input input-sm w-full text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          <div class="px-5 py-3.5 bg-[#F4F7F9] border-t border-[#E6EEF3] flex flex-col sm:flex-row sm:items-center justify-end gap-2">
            <button
              type="button"
              class="rounded-full border border-[#C9D6DF] bg-white hover:border-[#1E3240] text-[#5D7485] hover:text-[#1E3240] px-4 py-2 text-xs font-medium transition-colors"
              @click="confirmCopyToPlanner(true)"
            >
              先略過，直接進入
            </button>
            <button
              type="button"
              class="btn btn-brand btn-pill btn-sm text-xs font-medium"
              @click="confirmCopyToPlanner(false)"
            >
              確認建立我的行程 →
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </article>
</template>
