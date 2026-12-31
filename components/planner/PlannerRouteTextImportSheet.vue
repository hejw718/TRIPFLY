<script setup lang="ts">
// 貼上網路行程：貼文字 → /api/parse-route-text 依天整理 → 逐站 /api/geocode 定位 → 預覽勾選、選放哪天 → 套用。
// 文字只送去整理，伺服器不保存。定位查不到的站還是可以加，加入後規劃器會提示補 Google Maps 連結。
// mode="own"：貼自己排好的行程，住宿、航班、巴士／火車段也收（時間照原文），整份建成行程拿去檢查。
import BottomSheet from "~/components/ui/BottomSheet.vue";
import AppIcon from "~/components/ui/AppIcon.vue";
import type { CityId, Place } from "~/types/travel";
import {
  ROUTE_TEXT_LIMITS,
  agreesWithApprox,
  detectImportedTransportMode,
  importDistanceKm,
  matchPoolPlaceLocation,
  keepPlausibleLocations,
  stopGeocodeQueries,
  type RouteTextExtract,
  type RouteTextMode,
  type RouteTextSpot,
  type RouteTextStop,
  type RouteTextTarget,
  type StopLocation,
} from "~/utils/routeTextImport";
import type { OwnTripSelection } from "~/utils/ownTripImport";
import { findSimilarTrip, listMyTrips, type MyTripSummary } from "~/utils/myTrips";
import { allPoolPlaces } from "~/utils/poolBrowse";

export interface RouteTextImportSelection {
  sourceTitle: string;
  days: Array<{
    title: string;
    target: RouteTextTarget;
    stops: Array<{ stop: RouteTextStop; location: StopLocation | null }>;
  }>;
}

const props = defineProps<{
  open: boolean;
  cityId: CityId;
  customDestination?: string;
  dayLabels: string[];
  /** 每天的景點數（不含住宿） */
  dayStopCounts: number[];
  defaultTargets: (importDays: number) => RouteTextTarget[];
  /** 行程裡原本的站，用來判斷貼的行程是不是在別的城市 */
  existingPoints: Array<Pick<Place, "lat" | "lng">>;
  /** guide：貼別人的攻略（只收景點）；own：貼自己排好的行程（整份建好拿去檢查） */
  mode?: RouteTextMode;
  /** own 模式：依文章目的地決定定位用的城市（新的空白行程預設目的地不一定對） */
  ownGeoContext?: (destination?: string) => { city: string; customCity: string };
  /** 目前這份行程的 id：重複匯入檢查時排除自己 */
  currentTripId?: string;
  /** 目前這份行程的出發日期：原文沒寫日期時預覽要說清楚會先用這個預設日期 */
  currentStartDate?: string;
}>();
const { trackEvent } = useAnalytics();
const emit = defineEmits<{
  close: [];
  apply: [selection: RouteTextImportSelection];
  "apply-own": [selection: OwnTripSelection & { destination?: string; startDate?: string }];
}>();
const isOwn = computed(() => props.mode === "own");

type Phase = "input" | "reading" | "locating" | "preview" | "error";
const phase = ref<Phase>("input");
const text = ref("");
const errorMessage = ref("");
const extract = ref<RouteTextExtract | null>(null);
const locations = ref<Array<Array<StopLocation | null>>>([]);
// own 模式另外要定位的：交通段下車地點（to-天-站）、住宿（hotel-天）、機場（airport-in／airport-out）
const extraLocations = ref<Record<string, StopLocation | null>>({});
const checked = ref<boolean[][]>([]);
const dayTargets = ref<string[]>([]); // "d<i>" | "new" | "skip"
const occupiedMode = ref<"append" | "replace">("append");
const locateDone = ref(0);
const locateTotal = ref(0);
let runId = 0;

watch(
  () => props.open,
  (open) => {
    if (open && phase.value !== "preview") reset(false);
  },
);

function reset(keepText = true) {
  runId++;
  phase.value = "input";
  errorMessage.value = "";
  extract.value = null;
  locations.value = [];
  extraLocations.value = {};
  checked.value = [];
  dayTargets.value = [];
  if (!keepText) text.value = "";
}

const tooLong = computed(() => text.value.length > ROUTE_TEXT_LIMITS.maxChars);

const ERROR_TEXT: Record<string, string> = {
  "no-key": "AI 整理暫時不能用。可以改用「加景點」裡的「從 IG 貼文／攻略文字匯入」一次加一天。",
  "rate-limited": "這個小時整理太多次了，請晚一點再試。",
  "gemini-error": "整理時出了點問題，你貼的文字還在，再按一次「整理」試試。",
  "too-long": `文字太長了，請只貼行程的部分（${ROUTE_TEXT_LIMITS.maxChars} 字內）。`,
  nothing: "沒有讀到具體的地點。這篇可能只有心得或美食清單，可以改用搜尋一個一個加。",
};

async function parse() {
  const t = text.value.trim();
  if (!t || tooLong.value) return;
  const id = ++runId;
  phase.value = "reading";
  trackEvent("import_start", { source: isOwn.value ? "own_trip" : "guide_text" });
  try {
    const res = await $fetch<{ extract: RouteTextExtract | null; source: string; retryAfterSec?: number }>("/api/parse-route-text", {
      method: "POST",
      body: { text: t, mode: isOwn.value ? "own" : "guide" },
    });
    if (id !== runId) return;
    if (!res?.extract) {
      if (res?.source === "rate-limited" && res.retryAfterSec) {
        const mins = Math.max(1, Math.ceil(res.retryAfterSec / 60));
        errorMessage.value = `這個小時整理太多次了，大約 ${mins} 分鐘後再試，你貼的文字還在。`;
      } else {
        errorMessage.value = ERROR_TEXT[res?.source] || "整理失敗，你貼的文字還在，再按一次試試。";
      }
      phase.value = "error";
      trackEvent("import_fail", { reason: String(res?.source || "parse_failed") });
      return;
    }
    extract.value = res.extract;
    await locateAll(res.extract, id);
  } catch (e: any) {
    if (id !== runId) return;
    const status = e?.response?.status || e?.statusCode || e?.status;
    errorMessage.value = status === 429
      ? "按太快了，稍等一下再試，你貼的文字還在。"
      : "連線逾時，你貼的文字還在，再按一次試試。";
    phase.value = "error";
    trackEvent("import_fail", { reason: status === 429 ? "rate_limited" : "network" });
  }
}

async function locateOne(stop: Pick<RouteTextStop, "name" | "localName" | "address" | "approx">, geo: { city: string; customCity: string }, pool: ReturnType<typeof allPoolPlaces>): Promise<StopLocation | null> {
  // 站內清單有的地點先用查證過的座標，不要去地圖搜尋同名地標
  // （沖繩「美國村」會搜到大宜味村的顕彰碑，清單裡的北谷美國村才是對的）
  const poolHit = matchPoolPlaceLocation(stop, pool);
  if (poolHit) return poolHit;
  for (const q of stopGeocodeQueries(stop)) {
    try {
      const res = await $fetch<{ found?: boolean; candidates?: Array<{ lat: number; lng: number; displayName?: string }> }>(
        "/api/geocode",
        { query: { q, city: geo.city, customCity: geo.customCity, limit: "1" } },
      );
      const c = res?.candidates?.[0];
      // 跟 AI 推估位置差太遠＝找到同名的別處（例如 厳島神社 找到橫濱那間），換下一種查法
      if (res?.found && c && Number.isFinite(c.lat) && Number.isFinite(c.lng) && agreesWithApprox(c, stop.approx)) {
        return { lat: c.lat, lng: c.lng, displayAddress: c.displayName };
      }
    } catch {
      // 換下一種查法
    }
  }
  // 地圖都查不到：用 AI 推估的位置，標成推估讓使用者確認
  return stop.approx ? { ...stop.approx, approximate: true } : null;
}

async function locateAll(ex: RouteTextExtract, id: number) {
  phase.value = "locating";
  // 行程本身是自訂目的地就用它；內建城市用文章的目的地當提示（例如京阪神行程貼比叡山 → 京都）。
  // 自己的行程整份照文章建，目的地看文章
  const geo = isOwn.value && props.ownGeoContext
    ? props.ownGeoContext(ex.destination)
    : { city: props.cityId, customCity: props.customDestination?.trim() || ex.destination || "" };
  type Job = { spot: Pick<RouteTextStop, "name" | "localName" | "address" | "approx">; set: (loc: StopLocation | null) => void };
  const result: Array<Array<StopLocation | null>> = ex.days.map((d) => d.stops.map(() => null));
  const extras: Record<string, StopLocation | null> = {};
  const jobs: Job[] = ex.days.flatMap((d, di) => d.stops.map((s, si) => ({ spot: s, set: (loc: StopLocation | null) => { result[di][si] = loc; } })));
  if (isOwn.value) {
    const extraJob = (key: string, spot?: RouteTextSpot) => {
      if (spot) jobs.push({ spot, set: (loc) => { extras[key] = loc; } });
    };
    ex.days.forEach((d, di) => {
      d.stops.forEach((s, si) => extraJob(`to-${di}-${si}`, s.kind === "transit" ? s.to : undefined));
      // 連住同一間只查一次
      const prev = ex.days[di - 1]?.hotel;
      if (d.hotel && !(prev && prev.name === d.hotel.name)) extraJob(`hotel-${di}`, d.hotel);
    });
    extraJob("airport-in", ex.flight?.arrivalAirport);
    extraJob("airport-out", ex.flight?.departureAirport);
  }
  const pool = allPoolPlaces().filter((pl) => pl.poolSlug === geo.city || pl.cityId === geo.city);
  locateDone.value = 0;
  locateTotal.value = jobs.length;
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      const loc = await locateOne(job.spot, geo, pool);
      if (id !== runId) return;
      job.set(loc);
      locateDone.value++;
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (id !== runId) return;
  // 同名地點定位到別的城市：離其他站太遠的當成沒定位到
  const flat = result.flat();
  // 自己的行程常跨城市（名古屋 → 高山 → 白川鄉），放寬到 400 公里才當成找錯
  const keep = keepPlausibleLocations(flat, isOwn.value ? 400 : undefined);
  let k = 0;
  locations.value = result.map((row) => row.map((loc) => (keep[k++] ? loc : null)));
  extraLocations.value = extras;
  checked.value = ex.days.map((d) => d.stops.map((s) => !s.optional));
  const defaults = props.defaultTargets(ex.days.length);
  dayTargets.value = defaults.map((t) => (t.mode === "skip" ? "skip" : t.dayIndex === undefined || t.mode === "new-end" ? "new" : `d${t.dayIndex}`));
  occupiedMode.value = "append";
  phase.value = "preview";
}

const located = computed(() => locations.value.flat().filter((l): l is StopLocation => !!l));

const distanceWarning = computed(() => {
  const km = importDistanceKm(located.value, props.existingPoints);
  return km !== null && km > 150 ? Math.round(km / 10) * 10 : null;
});

const anyOccupiedTarget = computed(() =>
  dayTargets.value.some((t, i) => {
    if (!t.startsWith("d") || !checked.value[i]?.some(Boolean)) return false;
    return (props.dayStopCounts[Number(t.slice(1))] || 0) > 0;
  }),
);

function targetFor(value: string): RouteTextTarget {
  if (value === "skip") return { mode: "skip" };
  if (value === "new") return { mode: "new-end" };
  const idx = Number(value.slice(1));
  return { mode: (props.dayStopCounts[idx] || 0) > 0 ? occupiedMode.value : "replace", dayIndex: idx };
}

const selection = computed<RouteTextImportSelection | null>(() => {
  const ex = extract.value;
  if (!ex) return null;
  return {
    sourceTitle: ex.title || "貼上的行程",
    days: ex.days.map((d, di) => ({
      title: d.title,
      target: targetFor(dayTargets.value[di] || "skip"),
      stops: d.stops
        .map((stop, si) => ({ stop, location: locations.value[di]?.[si] || null, on: checked.value[di]?.[si] }))
        .filter((x) => x.on)
        .map(({ stop, location }) => ({ stop, location })),
    })),
  };
});

const summary = computed(() => {
  const sel = selection.value;
  if (!sel) return { days: 0, stops: 0, unlocated: 0, approx: 0 };
  const used = sel.days.filter((d) => d.target.mode !== "skip" && d.stops.length);
  const stops = used.flatMap((d) => d.stops);
  return {
    days: used.length,
    stops: stops.length,
    unlocated: stops.filter((s) => !s.location).length,
    approx: stops.filter((s) => s.location?.approximate).length,
  };
});

function apply() {
  if (isOwn.value) {
    if (!ownSelection.value) return;
    emit("apply-own", ownSelection.value);
    reset(false);
    return;
  }
  if (!selection.value || !summary.value.stops) return;
  emit("apply", selection.value);
  reset(false);
}

/** 連住：沒有自己定位結果的那晚用第一晚的 */
function hotelLocation(di: number): StopLocation | null {
  const ex = extract.value;
  if (!ex) return null;
  for (let i = di; i >= 0; i--) {
    if (`hotel-${i}` in extraLocations.value) return extraLocations.value[`hotel-${i}`];
    if (!ex.days[i - 1]?.hotel || ex.days[i - 1].hotel!.name !== ex.days[i].hotel?.name) break;
  }
  return null;
}

const ownSelection = computed<(OwnTripSelection & { destination?: string; startDate?: string }) | null>(() => {
  const ex = extract.value;
  if (!ex || !isOwn.value) return null;
  // 原文明寫租車／自駕就判自駕，不靠 AI 有沒有填對
  const transportMode = detectImportedTransportMode(text.value) || ex.transportMode;
  return {
    title: ex.title,
    destination: ex.destination,
    ...(ex.startDate ? { startDate: ex.startDate } : {}),
    ...(transportMode ? { transportMode } : {}),
    days: ex.days.map((d, di) => ({
      title: d.title,
      ...(d.transportMode ? { transportMode: d.transportMode } : {}),
      stops: d.stops
        .map((stop, si) => ({
          stop,
          location: locations.value[di]?.[si] || null,
          toLocation: extraLocations.value[`to-${di}-${si}`] ?? null,
          on: checked.value[di]?.[si],
        }))
        .filter((x) => x.on)
        .map(({ stop, location, toLocation }) => ({ stop, location, toLocation })),
      ...(d.hotel ? { hotel: { spot: d.hotel, location: hotelLocation(di) } } : {}),
    })),
    ...(ex.flight
      ? {
          flight: {
            flight: ex.flight,
            arrivalAirport: extraLocations.value["airport-in"] ?? null,
            departureAirport: extraLocations.value["airport-out"] ?? null,
          },
        }
      : {}),
  };
});

const ownSummary = computed(() => {
  const sel = ownSelection.value;
  if (!sel) return { days: 0, stops: 0, transit: 0, hotels: 0 };
  const stops = sel.days.flatMap((d) => d.stops);
  const hotelNames = new Set(sel.days.map((d) => d.hotel?.spot.name).filter(Boolean));
  return {
    days: sel.days.length,
    stops: stops.filter((s) => s.stop.kind !== "transit").length,
    transit: stops.filter((s) => s.stop.kind === "transit").length,
    hotels: hotelNames.size,
  };
});

// 重複匯入：這台裝置已經有同天數、標題高度相似的行程（AI 每次取的標題會差幾個字），
// 多半是同一段貼過一次，提醒打開那份；不擋，使用者可照樣建立新的一份
const duplicateTrip = computed<MyTripSummary | null>(() => {
  const ex = extract.value;
  if (!isOwn.value || !ex?.title || !import.meta.client) return null;
  return findSimilarTrip(listMyTrips(), {
    title: ex.title,
    destination: ex.destination,
    daysCount: ex.days.length,
    excludeId: props.currentTripId,
  });
});

/** 定位狀態誠實標示：精準／推估／未定位 */
function locLabel(loc: StopLocation | null | undefined): { text: string; tone: string } {
  if (!loc) return { text: "未定位", tone: "text-[#9A6A00]" };
  if (loc.approximate) return { text: "推估位置", tone: "text-[#8A5A00]" };
  return { text: "已定位", tone: "text-[#4A6B5D]" };
}

function dayOptionLabel(i: number) {
  const n = props.dayStopCounts[i] || 0;
  return `${props.dayLabels[i]}${n ? `（已有 ${n} 站）` : "（空）"}`;
}
</script>

<template>
  <BottomSheet :open="open" :label="isOwn ? '貼上排好的行程' : '貼上網路行程'" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-xl" @close="emit('close')">
    <div class="space-y-4" data-scroll-lock-allow data-testid="route-text-sheet" :data-mode="isOwn ? 'own' : 'guide'">
      <div v-if="isOwn">
        <h3 class="text-card font-bold text-[#3D2C24]">貼上你排好的行程，幫你檢查</h3>
        <p class="text-desc mt-0.5 text-[#736862]">照你寫的時間建好每一天，住宿、航班、巴士和火車時刻都保留，再幫你看哪天太趕、哪段接不上、有沒有遇到打烊或公休。</p>
      </div>
      <div v-else>
        <h3 class="text-card font-bold text-[#3D2C24]">貼上網路行程</h3>
        <p class="text-desc mt-0.5 text-[#736862]">從部落格、IG、Threads 複製整篇行程貼上，會自動分天、用文章裡的地址找位置，你再挑要加哪些。住宿和機場不會加進來。</p>
      </div>

      <!-- 貼文字 -->
      <template v-if="phase === 'input' || phase === 'error'">
        <textarea
          v-model="text"
          rows="9"
          data-testid="route-text-input"
          aria-label="貼上行程文字"
          :placeholder="isOwn
            ? '例如：\nD1 12:25 降落中部機場 → 14:30 巴士去高山，住高山\nD2 新穗高纜車、高山老街\nD3 07:20 巴士去白川鄉，16:30 巴士回名古屋，住名古屋站附近 ...'
            : '例如：\nDAY 1｜松島 → 海雲台\n📍第一站｜松島海上纜車　地址：부산 서구 송도해변로 171\n📍第二站｜BUSAN X the SKY ...'"
          class="text-body input w-full resize-y"
        />
        <div class="flex items-center justify-between gap-2">
          <span class="text-desc" :class="tooLong ? 'text-[#9A3E20]' : 'text-[#736862]'">{{ text.length }} / {{ ROUTE_TEXT_LIMITS.maxChars }} 字</span>
          <span class="text-desc text-[#736862]">文字會交給 AI 整理，本站不保存</span>
        </div>
        <p v-if="phase === 'error'" role="alert" data-testid="route-text-error" class="text-desc rounded-xl bg-[#FDF0EC] px-3 py-2 text-[#9A3E20]">{{ errorMessage }}</p>
        <div class="flex justify-end gap-2 border-t border-[#EDE6DA] pt-3">
          <button type="button" class="btn btn-pill font-medium btn-sm btn-h-sm" @click="emit('close')">取消</button>
          <button
            type="button"
            data-testid="route-text-parse"
            class="btn btn-brand btn-pill font-medium btn-sm btn-h-sm"
            :disabled="!text.trim() || tooLong"
            @click="parse"
          >
            {{ isOwn ? "整理並檢查" : "整理成行程" }}
          </button>
        </div>
      </template>

      <!-- 整理中／定位中 -->
      <div v-else-if="phase === 'reading' || phase === 'locating'" class="space-y-3 py-6 text-center" role="status" data-testid="route-text-progress">
        <p class="text-body text-[#3D2C24]">{{ phase === "reading" ? "正在整理成每天的行程…" : `正在找地點位置 ${locateDone} / ${locateTotal}` }}</p>
        <p v-if="phase === 'reading'" class="text-desc text-[#736862]">長一點的行程大約要 20–40 秒</p>
        <div v-if="phase === 'locating'" class="mx-auto h-1.5 w-48 overflow-hidden rounded-full bg-[#EDE6DA]">
          <div class="h-full bg-[#4A6B5D] transition-all" :style="{ width: `${locateTotal ? (locateDone / locateTotal) * 100 : 0}%` }" />
        </div>
        <button type="button" class="text-desc text-[#736862] underline underline-offset-4" @click="reset()">取消，回去改文字</button>
      </div>

      <!-- 預覽：自己的行程（整份建好拿去檢查） -->
      <template v-else-if="phase === 'preview' && extract && isOwn">
        <p class="text-desc text-[#736862]">{{ extract.title ? `「${extract.title}」` : "" }}{{ extract.destination ? `${extract.destination}・` : "" }}{{ extract.days.length }} 天</p>
        <p v-if="extract.startDate" class="text-desc text-[#736862]" data-testid="route-text-start-date">出發日期：{{ extract.startDate }}（原文寫的）</p>
        <p v-else class="text-desc rounded-xl bg-[#FFF6E5] px-3 py-2 text-[#8A5A00]" data-testid="route-text-start-date-default">
          原文沒寫出發日期，先用預設日期{{ currentStartDate ? ` ${currentStartDate}` : "" }}建好，之後到 STEP 01 改成你的出發日。
        </p>
        <p v-if="existingPoints.length" role="status" data-testid="route-text-replace-warning" class="text-desc rounded-xl bg-[#FFF6E5] px-3 py-2 text-[#8A5A00]">
          這份行程原本的站會被換成貼上的內容（建立後可以復原）。
        </p>
        <div v-if="duplicateTrip" role="status" data-testid="route-text-duplicate" class="text-desc rounded-xl bg-[#FFF6E5] px-3 py-2 text-[#8A5A00]">
          你已經有一份差不多的「{{ duplicateTrip.title }}」（{{ duplicateTrip.daysCount }} 天），可能是同一段貼過了。
          <NuxtLink :to="`/planner/${duplicateTrip.id}`" class="font-medium underline underline-offset-4" @click="emit('close')">打開那份</NuxtLink>，或照樣建立新的一份。
        </div>

        <div v-if="extract.flight" class="rounded-2xl border border-[#EDE6DA] p-3" data-testid="route-text-flight">
          <p class="flex items-center gap-1.5 text-card font-bold text-[#3D2C24]"><AppIcon name="plane" :size="18" />航班</p>
          <p v-if="extract.flight.arrivalTime" class="text-body text-[#3D2C24]">
            去程 {{ extract.flight.arrivalTime }} 落地{{ extract.flight.arrivalAirport ? `・${extract.flight.arrivalAirport.name}` : "" }}{{ extract.flight.outboundFlightNo ? `（${extract.flight.outboundFlightNo}）` : "" }}
          </p>
          <p v-if="extract.flight.departureTime" class="text-body text-[#3D2C24]">
            回程 {{ extract.flight.departureTime }} 起飛{{ extract.flight.departureAirport ? `・${extract.flight.departureAirport.name}` : "" }}{{ extract.flight.returnFlightNo ? `（${extract.flight.returnFlightNo}）` : "" }}
          </p>
          <p v-else class="text-desc text-[#8A5A00]" data-testid="route-text-return-missing">
            回程：原文沒寫起飛時間，建好後先空著（待填），到 STEP 02 補上
          </p>
        </div>

        <div v-for="(day, di) in extract.days" :key="di" class="rounded-2xl border border-[#EDE6DA] p-3" data-testid="route-text-day">
          <p class="text-card min-w-0 break-words font-bold text-[#3D2C24]">第 {{ di + 1 }} 天{{ day.title ? `｜${day.title}` : "" }}</p>
          <p v-if="!day.stops.length" class="text-desc mt-1 text-[#736862]">這天沒有寫到地點</p>
          <ul class="mt-2 space-y-1.5">
            <li v-for="(stop, si) in day.stops" :key="si">
              <label class="flex items-start gap-2">
                <input v-model="checked[di][si]" type="checkbox" class="mt-1 h-4 w-4 shrink-0 accent-[#4A6B5D]" :data-testid="`route-text-stop-${di}-${si}`" />
                <span class="min-w-0 flex-1">
                  <template v-if="stop.kind === 'transit'">
                    <span class="text-body break-words font-medium text-[#3D2C24]" data-testid="route-text-transit">
                      <AppIcon :name="stop.transitMode === 'train' ? 'train' : stop.transitMode === 'ferry' ? 'ferry' : 'bus'" :size="16" class="mr-1" />
                      <span class="font-mono-num">{{ stop.startTime }}</span>{{ stop.endTime ? `–${stop.endTime}` : "" }}
                      {{ stop.lineName || `${stop.name} → ${stop.to?.name || "?"}` }}
                    </span>
                    <span class="text-desc block break-words text-[#736862]">
                      {{ stop.name }} 上車（<span :class="locLabel(locations[di]?.[si]).tone">{{ locLabel(locations[di]?.[si]).text }}</span>）<template v-if="stop.to"> → {{ stop.to.name }} 下車（<span :class="locLabel(extraLocations[`to-${di}-${si}`]).tone">{{ locLabel(extraLocations[`to-${di}-${si}`]).text }}</span>）</template>
                    </span>
                    <span class="text-desc block text-[#736862]">時間照你寫的固定，前面的站排太久會提醒趕不上</span>
                  </template>
                  <template v-else>
                    <span class="text-body break-words font-medium text-[#3D2C24]"><span v-if="stop.startTime" class="font-mono-num">{{ stop.startTime }} </span>{{ stop.name }}</span>
                    <span v-if="stop.optional" class="text-mini ml-1.5 rounded-full bg-[#F1ECFA] px-2 py-0.5 text-[#5B4A86]">{{ stop.group }}</span>
                    <span class="text-desc block break-words" :class="locLabel(locations[di]?.[si]).tone" data-testid="route-text-loc">
                      <AppIcon name="pin" :size="14" /> {{ locLabel(locations[di]?.[si]).text }}<template v-if="locations[di]?.[si] && !locations[di]![si]!.approximate">・{{ locations[di]![si]!.displayAddress || stop.address || "" }}</template>
                    </span>
                  </template>
                  <span v-if="stop.note" class="text-desc block break-words text-[#736862]">{{ stop.note }}</span>
                </span>
              </label>
            </li>
          </ul>
          <p v-if="day.hotel" class="text-desc mt-2 break-words rounded-xl bg-[#FAF8F3] px-3 py-2 text-[#3D2C24]" data-testid="route-text-hotel">
            <AppIcon name="hotel" :size="14" /> 今晚住 {{ day.hotel.name }}（<span :class="locLabel(hotelLocation(di)).tone">{{ locLabel(hotelLocation(di)).text }}</span>）
          </p>
          <details v-if="day.tips.length" class="mt-2">
            <summary class="text-desc cursor-pointer text-[#736862]">沒有具體地點的內容（{{ day.tips.length }}，不會建成站）</summary>
            <ul class="text-desc mt-1 list-disc space-y-0.5 pl-5 text-[#736862]">
              <li v-for="(tip, ti) in day.tips" :key="ti">{{ tip }}</li>
            </ul>
          </details>
        </div>

        <p class="text-desc text-[#385347]" data-testid="route-text-summary">
          會建立 {{ ownSummary.days }} 天、{{ ownSummary.stops }} 站<template v-if="ownSummary.transit">、{{ ownSummary.transit }} 段固定時間交通</template><template v-if="ownSummary.hotels">、{{ ownSummary.hotels }} 間住宿</template><template v-if="extract.flight">和航班</template><template v-if="ownSelection?.transportMode === 'car'">，移動方式照原文用自駕算</template>，建好馬上幫你檢查。
        </p>
        <p class="text-desc text-[#736862]">貼的是別人的攻略、只想挑景點？改用規劃器「加景點 → 貼上整篇網路行程」。</p>

        <div class="flex flex-wrap items-center gap-2 border-t border-[#EDE6DA] pt-3">
          <button type="button" class="text-desc text-[#736862] underline underline-offset-4" @click="reset()">重新貼</button>
          <span class="flex-1"></span>
          <button type="button" class="btn btn-pill font-medium btn-sm btn-h-sm" @click="emit('close')">取消</button>
          <button
            type="button"
            data-testid="route-text-apply"
            class="btn btn-brand btn-pill font-medium btn-sm btn-h-sm"
            :disabled="!ownSummary.days"
            @click="apply"
          >
            建立並檢查
          </button>
        </div>
      </template>

      <!-- 預覽 -->
      <template v-else-if="phase === 'preview' && extract">
        <p v-if="extract.title" class="text-desc text-[#736862]">「{{ extract.title }}」{{ extract.destination ? `・${extract.destination}` : "" }}・{{ extract.days.length }} 天</p>
        <p v-if="distanceWarning" role="status" data-testid="route-text-far" class="text-desc rounded-xl bg-[#FFF6E5] px-3 py-2 text-[#8A5A00]">
          <AppIcon name="warning" :size="14" /> 這篇行程的地點離你這份行程約 {{ distanceWarning }} 公里，確認一下是不是要加進這份行程。
        </p>

        <div v-for="(day, di) in extract.days" :key="di" class="rounded-2xl border border-[#EDE6DA] p-3" data-testid="route-text-day">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-card min-w-0 break-words font-bold text-[#3D2C24]">第 {{ di + 1 }} 天{{ day.title ? `｜${day.title}` : "" }}</p>
            <label class="text-desc flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[#736862]">
              放到
              <select v-model="dayTargets[di]" class="input text-desc h-9 w-auto py-0" :data-testid="`route-text-target-${di}`" :aria-label="`第 ${di + 1} 天放到哪裡`">
                <option v-for="(_, i) in dayLabels" :key="i" :value="`d${i}`">{{ dayOptionLabel(i) }}</option>
                <option value="new">新增一天</option>
                <option value="skip">不加入</option>
              </select>
            </label>
          </div>
          <ul class="mt-2 space-y-1.5" :class="{ 'opacity-40': dayTargets[di] === 'skip' }">
            <li v-for="(stop, si) in day.stops" :key="si">
              <label class="flex items-start gap-2">
                <input v-model="checked[di][si]" type="checkbox" class="mt-1 h-4 w-4 shrink-0 accent-[#4A6B5D]" :disabled="dayTargets[di] === 'skip'" :data-testid="`route-text-stop-${di}-${si}`" />
                <span class="min-w-0 flex-1">
                  <span class="text-body break-words font-medium text-[#3D2C24]">{{ stop.name }}</span>
                  <span v-if="stop.optional" class="text-mini ml-1.5 rounded-full bg-[#F1ECFA] px-2 py-0.5 text-[#5B4A86]">{{ stop.group }}</span>
                  <span v-if="locations[di]?.[si]?.approximate" class="text-desc block text-[#8A5A00]" data-testid="route-text-approx"><AppIcon name="pin" :size="14" /> AI 推估的位置，出發前確認一下</span>
                  <span v-else-if="locations[di]?.[si]" class="text-desc block break-words text-[#736862]"><AppIcon name="pin" :size="14" /> {{ locations[di][si]!.displayAddress || stop.address || "已找到位置" }}</span>
                  <span v-else class="text-desc block text-[#9A6A00]" data-testid="route-text-unlocated"><AppIcon name="warning" :size="14" /> 找不到位置，加入後可補 Google Maps 連結</span>
                  <span v-if="stop.note" class="text-desc block break-words text-[#736862]">{{ stop.note }}</span>
                </span>
              </label>
            </li>
          </ul>
          <details v-if="day.tips.length" class="mt-2">
            <summary class="text-desc cursor-pointer text-[#736862]">沒有具體地點的建議（{{ day.tips.length }}，不會加入）</summary>
            <ul class="text-desc mt-1 list-disc space-y-0.5 pl-5 text-[#736862]">
              <li v-for="(tip, ti) in day.tips" :key="ti">{{ tip }}</li>
            </ul>
          </details>
        </div>

        <div v-if="anyOccupiedTarget" class="space-y-1.5">
          <span class="text-label block font-medium text-[#3D2C24]">放到已經有景點的天</span>
          <div class="flex flex-wrap gap-1.5" role="radiogroup" aria-label="接在後面或取代">
            <button
              v-for="opt in ([['append', '接在後面'], ['replace', '取代那天的景點']] as const)"
              :key="opt[0]"
              type="button"
              role="radio"
              :data-testid="`route-text-mode-${opt[0]}`"
              :aria-checked="occupiedMode === opt[0]"
              class="text-desc rounded-full border px-3 py-1.5 transition-colors"
              :class="occupiedMode === opt[0]
                ? 'border-[#4A6B5D] bg-[#DCEFE0] text-[#385347] font-semibold'
                : 'border-[#DDD3C4] text-[#736862] hover:border-[#4A6B5D]'"
              @click="occupiedMode = opt[0]"
            >
              {{ opt[1] }}
            </button>
          </div>
        </div>

        <p class="text-desc text-[#385347]" data-testid="route-text-summary">
          <template v-if="summary.stops">會加入 {{ summary.days }} 天、{{ summary.stops }} 站<template v-if="summary.unlocated || summary.approx">（{{ [summary.approx ? `${summary.approx} 站是推估位置` : "", summary.unlocated ? `${summary.unlocated} 站沒找到位置` : ""].filter(Boolean).join("、") }}）</template>，加入後可以復原。</template>
          <template v-else>還沒選任何站。</template>
        </p>

        <div class="flex flex-wrap items-center gap-2 border-t border-[#EDE6DA] pt-3">
          <button type="button" class="text-desc text-[#736862] underline underline-offset-4" @click="reset()">重新貼</button>
          <span class="flex-1"></span>
          <button type="button" class="btn btn-pill font-medium btn-sm btn-h-sm" @click="emit('close')">取消</button>
          <button
            type="button"
            data-testid="route-text-apply"
            class="btn btn-brand btn-pill font-medium btn-sm btn-h-sm"
            :disabled="!summary.stops"
            @click="apply"
          >
            加入行程
          </button>
        </div>
      </template>
    </div>
  </BottomSheet>
</template>
