<script setup lang="ts">
import { PUBLIC_ITINERARIES } from "~/data/itineraries";
import { getPlaceById } from "~/data/places";
import { buildAffiliateUrl } from "~/config/affiliates";
import {
  encodePlannerSharePayload,
  estimateTravelMinutes,
} from "~/utils/routeMath";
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
  if (itinerary.value.recommendedPasses.length > 0) {
    sectionIds.push("passes");
  }
  itinerary.value.days.forEach((d) => {
    sectionIds.push(`day-${d.dayNumber}`);
  });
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

const mapPlaces = computed<Place[]>(() => {
  if (!itinerary.value) return [];
  const targetDays =
    selectedMapDay.value === "all"
      ? itinerary.value.days
      : itinerary.value.days.filter(
          (d) => d.dayNumber === selectedMapDay.value,
        );

  return targetDays
    .flatMap((day) => day.stops.map((stop) => getPlaceById(stop.placeId)))
    .filter((p): p is Place => Boolean(p));
});

const relatedGuideSlug = computed(() => {
  if (!itinerary.value) return "busan";
  if (itinerary.value.cityId === "kansai") return "osaka-kyoto";
  return "busan";
});

useSeoMeta({
  title: () => itinerary.value?.seoTitle || "公開行程攻略",
  description: () => itinerary.value?.seoDescription || "",
  ogTitle: () => itinerary.value?.seoTitle || "",
  ogDescription: () => itinerary.value?.seoDescription || "",
  ogType: "article",
});

useHead(() => {
  if (!itinerary.value) return {};
  const tripSchema = {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: itinerary.value.title,
    description: itinerary.value.seoDescription,
    touristType: itinerary.value.travelStyle,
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

  return {
    script: [
      { type: "application/ld+json", innerHTML: JSON.stringify(tripSchema) },
      { type: "application/ld+json", innerHTML: JSON.stringify(faqSchema) },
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

// 針對時間軸上的某一段移動，自動比對是否對應到本行程的交通套票
function getMatchedPassForSegment(
  transportHint?: string,
  placeId?: string,
): ItineraryPassItem | undefined {
  if (!itinerary.value) return undefined;
  const hint = transportHint || "";
  return itinerary.value.recommendedPasses.find((pass) => {
    if (hint.includes("南海") && pass.name.includes("南海")) return true;
    if (hint.includes("京阪") && pass.name.includes("京阪")) return true;
    if (hint.includes("JR") && pass.name.includes("JR")) return true;
    if (hint.includes("Skyliner") && pass.name.includes("Skyliner")) return true;
    if (
      hint.includes("地鐵") &&
      (pass.name.includes("Subway") || pass.name.includes("WOWPASS"))
    )
      return true;
    if (placeId?.includes("blueline") && pass.name.includes("Busan Pass"))
      return true;
    return false;
  });
}

function handleCopyToPlanner() {
  if (!itinerary.value) return;
  const state: PlannerState = {
    id: `copy-${itinerary.value.slug}`,
    title: `${itinerary.value.cityName} 自訂版：${itinerary.value.title}`,
    cityId: itinerary.value.cityId,
    transportMode:
      itinerary.value.transportMode === "自駕為主" ? "car" : "transit",
    days: itinerary.value.days.map((day) => ({
      dayNumber: day.dayNumber,
      title: day.title,
      placeIds: day.stops.map((s) => s.placeId),
      passIds: getPassesForDay(day.dayNumber).map((p) => p.id),
    })),
  };

  trackEvent("copy_itinerary", {
    slug: itinerary.value.slug,
    city: itinerary.value.cityId,
  });

  const token = encodePlannerSharePayload(state);
  router.push(`/planner/${state.id}?data=${token}`);
}

function getNextSegmentHint(stops: { placeId: string }[], index: number) {
  if (index >= stops.length - 1) return null;
  const current = getPlaceById(stops[index].placeId);
  const next = getPlaceById(stops[index + 1].placeId);
  if (!current || !next) return null;
  return estimateTravelMinutes(current, next, "transit");
}

function getPassTrackedUrl(pass: ItineraryPassItem) {
  return buildAffiliateUrl(
    pass.provider,
    pass.url,
    `itinerary_pass_${slug.value}`,
  );
}

function handlePassClick(pass: ItineraryPassItem) {
  trackEvent("click_affiliate", {
    offer_id: pass.id,
    provider: pass.provider,
    source_page: `itinerary_pass:${slug.value}`,
  });
}

const otherItineraries = computed(() =>
  PUBLIC_ITINERARIES.filter((item) => item.slug !== slug.value),
);
</script>

<template>
  <article v-if="itinerary" class="max-w-6xl mx-auto px-5 sm:px-8 pt-8 pb-12">
    <!-- 麵包屑與分類列 -->
    <nav
      aria-label="麵包屑"
      class="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#78716C] flex items-center gap-2 mb-5"
    >
      <NuxtLink to="/" class="hover:text-[#1C1917]">HOME</NuxtLink>
      <span>/</span>
      <span>{{ itinerary.country }}</span>
      <span>/</span>
      <span class="text-[#1C1917]">{{ itinerary.cityName }}</span>
    </nav>

    <!-- 雜誌專欄文章式表頭（無漸層色塊） -->
    <header class="border-b border-[#1C1917] pb-8">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
        <div class="lg:col-span-8 space-y-3">
          <p
            class="font-mono-num text-xs text-[#1E4D40] font-semibold tracking-wider"
          >
            {{ itinerary.daysCount }} DAYS ITINERARY ·
            {{ itinerary.travelStyle }}
            <span v-if="itinerary.isCommunity" class="text-[#B84A27] ml-2">
              · 由 {{ itinerary.authorName || "匿名旅人" }} 公開分享
            </span>
          </p>
          <h1
            class="font-editorial text-2xl sm:text-4xl font-bold text-[#1C1917] leading-[1.25]"
          >
            {{ itinerary.title }}
          </h1>
          <p
            class="text-sm sm:text-[15px] text-[#57534E] leading-relaxed max-w-2xl"
          >
            {{ itinerary.seoDescription }}
          </p>
        </div>

        <div
          class="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-2.5 lg:items-end"
        >
          <button
            type="button"
            class="w-full sm:w-auto lg:w-full bg-[#1C1917] hover:bg-[#1E4D40] text-[#FAF8F5] text-xs sm:text-sm font-medium px-5 py-3 transition-colors"
            @click="handleCopyToPlanner"
          >
            複製到我的排程工作台修改 →
          </button>
          <NuxtLink
            :to="`/guides/${relatedGuideSlug}`"
            class="w-full sm:w-auto lg:w-full text-center border border-[#D6D0C4] bg-white hover:border-[#1C1917] text-[#44403C] text-xs font-medium px-4 py-2.5 transition-colors"
          >
            {{ itinerary.cityName }}機場與交通票券懶人包
          </NuxtLink>
        </div>
      </div>

      <!-- 關鍵資訊橫列 -->
      <dl
        class="mt-8 pt-5 border-t border-[#E7E2D9] grid grid-cols-2 md:grid-cols-4 gap-5 text-xs"
      >
        <div>
          <dt
            class="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#78716C]"
          >
            EST. BUDGET
          </dt>
          <dd class="font-semibold text-[#1C1917] mt-1">
            {{ itinerary.totalBudgetTwd }}
          </dd>
        </div>
        <div>
          <dt
            class="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#78716C]"
          >
            TRANSPORT
          </dt>
          <dd class="font-semibold text-[#1C1917] mt-1">
            {{ itinerary.transportMode }}
          </dd>
        </div>
        <div>
          <dt
            class="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#78716C]"
          >
            BEST SEASON
          </dt>
          <dd class="font-semibold text-[#1C1917] mt-1">
            {{ itinerary.bestSeason }}
          </dd>
        </div>
        <div>
          <dt
            class="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#78716C]"
          >
            UPDATED
          </dt>
          <dd class="font-mono-num font-semibold text-[#1C1917] mt-1">
            {{ itinerary.updatedAt }}
          </dd>
        </div>
      </dl>
    </header>

    <!-- 廣告版位 1：行程總覽下方（首屏下方橫幅） -->
    <div class="my-8">
      <AdsAdSlot variant="hero-below" slot-label="首屏下方橫幅廣告" />
    </div>

    <!-- 吸頂式快速跳轉頁籤列（Quick Jump Tabs） -->
    <nav
      aria-label="行程段落快速跳轉"
      class="sticky top-16 z-20 -mx-5 sm:-mx-8 px-5 sm:px-8 mb-8 bg-[#FAF8F5]/95 backdrop-blur border-y border-[#E7E2D9]"
    >
      <div class="flex items-center gap-5 overflow-x-auto py-3 text-xs">
        <span
          class="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#A8A29E] shrink-0"
        >
          JUMP TO
        </span>
        <button
          v-if="itinerary.recommendedPasses.length > 0"
          type="button"
          class="whitespace-nowrap pb-0.5 border-b-2 transition-colors"
          :class="
            activeQuickTab === 'passes'
              ? 'border-[#1E4D40] text-[#1C1917] font-semibold'
              : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
          "
          @click="jumpToSection('passes')"
        >
          交通套票
        </button>
        <button
          v-for="day in itinerary.days"
          :key="`quick-day-${day.dayNumber}`"
          type="button"
          class="font-mono-num whitespace-nowrap pb-0.5 border-b-2 transition-colors"
          :class="
            activeQuickTab === `day-${day.dayNumber}`
              ? 'border-[#1E4D40] text-[#1C1917] font-semibold'
              : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
          "
          @click="jumpToSection(`day-${day.dayNumber}`, day.dayNumber)"
        >
          DAY {{ String(day.dayNumber).padStart(2, "0") }}
        </button>
        <button
          type="button"
          class="whitespace-nowrap pb-0.5 border-b-2 transition-colors"
          :class="
            activeQuickTab === 'faq'
              ? 'border-[#1E4D40] text-[#1C1917] font-semibold'
              : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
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
        <!-- 本行程建議交通套票與票券清單 -->
        <section
          v-if="itinerary.recommendedPasses.length > 0"
          id="passes"
          class="paper-panel p-6 sm:p-8 space-y-5 scroll-mt-32"
        >
          <div
            class="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-[#E7E2D9] pb-4"
          >
            <div>
              <p
                class="font-mono-num text-[11px] uppercase tracking-[0.16em] text-[#1E4D40] font-semibold"
              >
                RECOMMENDED TRANSIT PASSES
              </p>
              <h2 class="font-editorial text-xl font-bold text-[#1C1917] mt-1">
                本行程會用到的交通套票
              </h2>
            </div>
            <NuxtLink
              :to="`/guides/${relatedGuideSlug}`"
              class="text-xs font-medium text-[#57534E] hover:text-[#1C1917] underline underline-offset-4"
            >
              完整票券比較表 →
            </NuxtLink>
          </div>

          <div class="divide-y divide-[#E7E2D9]">
            <div
              v-for="pass in itinerary.recommendedPasses"
              :key="pass.id"
              class="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div class="space-y-1.5">
                <div class="flex flex-wrap items-center gap-2 text-[11px]">
                  <span
                    class="font-mono-num bg-[#F4F0E8] border border-[#E7E2D9] px-2 py-0.5 text-[#1E4D40] font-semibold"
                  >
                    {{ pass.useDays }}
                  </span>
                  <span class="text-[#B84A27] font-semibold">{{
                    pass.tag
                  }}</span>
                  <span class="text-[#D6D0C4]">|</span>
                  <span class="font-mono-num text-[#78716C]">{{
                    pass.provider
                  }}</span>
                </div>
                <h3 class="text-sm sm:text-base font-bold text-[#1C1917]">
                  {{ pass.name }}
                </h3>
                <p class="text-xs text-[#57534E] leading-relaxed">
                  {{ pass.reason }}
                </p>
              </div>

              <div
                class="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0"
              >
                <span
                  class="font-mono-num text-sm font-semibold text-[#1C1917]"
                >
                  {{ pass.priceText }}
                </span>
                <a
                  :href="getPassTrackedUrl(pass)"
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  class="inline-flex items-center gap-1 border border-[#1C1917] bg-white hover:bg-[#1C1917] text-[#1C1917] hover:text-[#FAF8F5] text-xs font-medium px-3.5 py-1.5 transition-colors"
                  @click="handlePassClick(pass)"
                >
                  <span>查看套票</span>
                  <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        <!-- 逐日行程 -->
        <template
          v-for="(day, dayIndex) in itinerary.days"
          :key="day.dayNumber"
        >
          <section
            :id="`day-${day.dayNumber}`"
            class="paper-panel p-6 sm:p-8 scroll-mt-32"
          >
            <div
              class="flex flex-col sm:flex-row sm:items-baseline justify-between gap-3 border-b border-[#E7E2D9] pb-5 mb-7"
            >
              <div>
                <span
                  class="font-mono-num text-xs font-semibold tracking-[0.18em] text-[#1E4D40]"
                >
                  DAY {{ String(day.dayNumber).padStart(2, "0") }}
                </span>
                <h2
                  class="font-editorial text-xl font-bold text-[#1C1917] mt-1"
                >
                  {{ day.title }}
                </h2>
                <p
                  class="text-xs sm:text-sm text-[#57534E] mt-1.5 leading-relaxed"
                >
                  {{ day.summary }}
                </p>
              </div>
              <div
                class="shrink-0 font-mono-num text-[11px] text-[#78716C] sm:text-right space-y-0.5"
              >
                <p>交通 NT$ {{ day.estimatedTransportTwd }}</p>
                <p>餐飲門票 NT$ {{ day.estimatedFoodTicketTwd }}</p>
              </div>
            </div>

            <!-- 本日標記使用的交通套票 -->
            <div
              v-if="getPassesForDay(day.dayNumber).length > 0"
              class="mb-6 bg-[#FAF8F5] border border-[#E7E2D9] border-l-[3px] border-l-[#1E4D40] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-mono-num text-[10px] uppercase tracking-wider text-[#1E4D40] font-semibold">
                  本日使用套票
                </span>
                <a
                  v-for="pass in getPassesForDay(day.dayNumber)"
                  :key="`day-pass-${day.dayNumber}-${pass.id}`"
                  :href="getPassTrackedUrl(pass)"
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  class="inline-flex items-center gap-1 border border-[#D6D0C4] bg-white hover:border-[#1E4D40] px-2.5 py-1 text-[11px] font-medium text-[#1C1917] transition-colors"
                  @click="handlePassClick(pass)"
                >
                  <span>{{ pass.name }}</span>
                  <span class="font-mono-num text-[#B84A27]">{{ pass.priceText }}</span>
                  <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>

            <!-- 扁平化時間軸 -->
            <ol class="space-y-6">
              <li
                v-for="(stop, stopIdx) in day.stops"
                :id="`stop-${stop.placeId}`"
                :key="`${day.dayNumber}-${stop.placeId}-${stopIdx}`"
                class="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-5 scroll-mt-36 transition-colors"
                :class="
                  highlightedPlaceId === stop.placeId
                    ? 'bg-[#F4F8F6] -mx-3 px-3 py-2'
                    : ''
                "
              >
                <div
                  class="sm:col-span-2 flex sm:flex-col items-baseline gap-2 pt-0.5"
                >
                  <span
                    class="font-mono-num text-sm font-semibold text-[#1C1917]"
                  >
                    {{ stop.startTime }}
                  </span>
                  <span class="font-mono-num text-[11px] text-[#A8A29E]">
                    {{ getPlaceById(stop.placeId)?.stayMinutes }}m
                  </span>
                </div>

                <div
                  v-if="getPlaceById(stop.placeId)"
                  class="sm:col-span-10 pb-6 border-l border-[#E7E2D9] pl-5 space-y-3"
                  :class="
                    stopIdx === day.stops.length - 1
                      ? 'border-l-transparent pb-0'
                      : ''
                  "
                >
                  <div class="space-y-1">
                    <div class="flex items-baseline gap-2.5 flex-wrap">
                      <h3 class="text-base font-bold text-[#1C1917]">
                        {{ getPlaceById(stop.placeId)?.name }}
                      </h3>
                      <span class="text-[11px] text-[#78716C]">
                        {{ getPlaceById(stop.placeId)?.category }}
                      </span>
                    </div>
                    <p class="text-xs text-[#78716C]">
                      營業時間：{{ getPlaceById(stop.placeId)?.openHours }}
                    </p>
                  </div>

                  <p class="text-sm text-[#44403C] leading-relaxed">
                    {{ stop.note }}
                  </p>

                  <!-- 相關旅遊票券與住宿資訊 -->
                  <AdsAffiliateCard
                    v-if="getPlaceById(stop.placeId)?.affiliate"
                    :offer="getPlaceById(stop.placeId)!.affiliate!"
                    :source-page="`itinerary:${itinerary.slug}`"
                  />

                  <!-- 往下一站移動資訊（若該段適用套票則直接標註在移動線上） -->
                  <div
                    v-if="stopIdx < day.stops.length - 1"
                    class="pt-2 text-xs text-[#1E4D40] flex flex-wrap items-center gap-2"
                  >
                    <span class="font-mono-num text-[11px]">↓</span>
                    <span v-if="stop.transportHint">{{
                      stop.transportHint
                    }}</span>
                    <span v-else-if="getNextSegmentHint(day.stops, stopIdx)">
                      {{ getNextSegmentHint(day.stops, stopIdx)?.modeLabel }}約
                      {{ getNextSegmentHint(day.stops, stopIdx)?.minutes }}
                      分鐘（{{
                        getNextSegmentHint(day.stops, stopIdx)?.distanceKm
                      }}
                      km）
                    </span>
                    <a
                      v-if="
                        getMatchedPassForSegment(
                          stop.transportHint,
                          stop.placeId,
                        )
                      "
                      :href="
                        getPassTrackedUrl(
                          getMatchedPassForSegment(
                            stop.transportHint,
                            stop.placeId,
                          )!,
                        )
                      "
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      class="inline-flex items-center gap-1 bg-[#F4F8F6] border border-[#1E4D40]/35 px-2 py-0.5 text-[11px] font-semibold text-[#1E4D40] hover:bg-[#1E4D40] hover:text-[#FAF8F5] transition-colors"
                      @click="
                        handlePassClick(
                          getMatchedPassForSegment(
                            stop.transportHint,
                            stop.placeId,
                          )!,
                        )
                      "
                    >
                      <span>
                        用套票：{{
                          getMatchedPassForSegment(
                            stop.transportHint,
                            stop.placeId,
                          )?.name.split("（")[0]
                        }}
                      </span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              </li>
            </ol>
          </section>

          <!-- 廣告版位 2：每日行程段落間文章內嵌廣告 -->
          <AdsAdSlot
            v-if="dayIndex < itinerary.days.length - 1"
            variant="in-article"
            :slot-label="`Day ${day.dayNumber} 與 Day ${day.dayNumber + 1} 之間原生廣告`"
          />
        </template>

        <!-- 常見問題 -->
        <section id="faq" class="paper-panel p-6 sm:p-8 space-y-4 scroll-mt-32">
          <h2 class="font-editorial text-xl font-bold text-[#1C1917]">
            常見問題
          </h2>
          <div class="divide-y divide-[#E7E2D9]">
            <details
              v-for="(faq, idx) in itinerary.faqs"
              :key="faq.question"
              :open="idx === 0"
              class="py-4 group"
            >
              <summary
                class="cursor-pointer font-semibold text-sm text-[#1C1917] flex items-center justify-between list-none"
              >
                <span>{{ faq.question }}</span>
                <span
                  class="font-mono-num text-xs text-[#78716C] group-open:rotate-45 transition-transform"
                  >+</span
                >
              </summary>
              <p class="mt-2.5 text-sm text-[#57534E] leading-relaxed">
                {{ faq.answer }}
              </p>
            </details>
          </div>
        </section>

        <!-- 延伸閱讀 -->
        <section class="space-y-4">
          <h2
            class="font-mono-num text-xs uppercase tracking-[0.16em] text-[#78716C]"
          >
            MORE ITINERARIES
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <NuxtLink
              v-for="other in otherItineraries"
              :key="other.slug"
              :to="`/itinerary/${other.slug}`"
              class="paper-panel p-5 hover:border-[#1C1917] transition-colors"
            >
              <span class="font-mono-num text-[11px] text-[#78716C]">
                {{ other.country }} · {{ other.cityName }} ·
                {{ other.daysCount }}D
              </span>
              <h3
                class="font-editorial text-base font-bold text-[#1C1917] mt-1.5 leading-snug"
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
                  ? 'bg-[#1C1917] text-[#FAF8F5] border-[#1C1917]'
                  : 'bg-white text-[#57534E] border-[#E7E2D9] hover:border-[#1C1917]'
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
                  ? 'bg-[#1C1917] text-[#FAF8F5] border-[#1C1917]'
                  : 'bg-white text-[#57534E] border-[#E7E2D9] hover:border-[#1C1917]'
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
          <p class="font-editorial text-base font-bold text-[#1C1917]">
            依你的班機時間微調這份路線
          </p>
          <p class="text-xs text-[#57534E] leading-relaxed">
            將這篇公開行程複製到免登入排程器，自由增減景點並產生分享短網址。
          </p>
          <button
            type="button"
            class="w-full bg-[#1E4D40] hover:bg-[#163A30] text-[#FAF8F5] text-xs font-medium py-2.5 transition-colors"
            @click="handleCopyToPlanner"
          >
            複製到編輯器 →
          </button>
        </div>
      </aside>
    </div>
  </article>
</template>
