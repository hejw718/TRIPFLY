<script setup lang="ts">
// 貼上網路行程：貼文字 → /api/parse-route-text 依天整理 → 逐站 /api/geocode 定位 → 預覽勾選、選放哪天 → 套用。
// 文字只送去整理，伺服器不保存。定位查不到的站還是可以加，加入後規劃器會提示補 Google Maps 連結。
import BottomSheet from "~/components/ui/BottomSheet.vue";
import type { CityId, Place } from "~/types/travel";
import {
  ROUTE_TEXT_LIMITS,
  agreesWithApprox,
  importDistanceKm,
  keepPlausibleLocations,
  stopGeocodeQueries,
  type RouteTextExtract,
  type RouteTextStop,
  type RouteTextTarget,
  type StopLocation,
} from "~/utils/routeTextImport";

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
}>();
const emit = defineEmits<{
  close: [];
  apply: [selection: RouteTextImportSelection];
}>();

type Phase = "input" | "reading" | "locating" | "preview" | "error";
const phase = ref<Phase>("input");
const text = ref("");
const errorMessage = ref("");
const extract = ref<RouteTextExtract | null>(null);
const locations = ref<Array<Array<StopLocation | null>>>([]);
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
  checked.value = [];
  dayTargets.value = [];
  if (!keepText) text.value = "";
}

const tooLong = computed(() => text.value.length > ROUTE_TEXT_LIMITS.maxChars);

const ERROR_TEXT: Record<string, string> = {
  "no-key": "AI 整理暫時不能用。可以改用「加景點」裡的「從 IG 貼文／攻略文字匯入」一次加一天。",
  "rate-limited": "這個小時整理太多次了，請晚一點再試。",
  "too-long": `文字太長了，請只貼行程的部分（${ROUTE_TEXT_LIMITS.maxChars} 字內）。`,
  nothing: "沒有讀到具體的地點。這篇可能只有心得或美食清單，可以改用搜尋一個一個加。",
};

async function parse() {
  const t = text.value.trim();
  if (!t || tooLong.value) return;
  const id = ++runId;
  phase.value = "reading";
  try {
    const res = await $fetch<{ extract: RouteTextExtract | null; source: string }>("/api/parse-route-text", {
      method: "POST",
      body: { text: t },
    });
    if (id !== runId) return;
    if (!res?.extract) {
      errorMessage.value = ERROR_TEXT[res?.source] || "整理失敗，請稍後再試。";
      phase.value = "error";
      return;
    }
    extract.value = res.extract;
    await locateAll(res.extract, id);
  } catch {
    if (id !== runId) return;
    errorMessage.value = "連線逾時，請稍後再試。";
    phase.value = "error";
  }
}

async function locateOne(stop: RouteTextStop, customCity: string): Promise<StopLocation | null> {
  for (const q of stopGeocodeQueries(stop)) {
    try {
      const res = await $fetch<{ found?: boolean; candidates?: Array<{ lat: number; lng: number; displayName?: string }> }>(
        "/api/geocode",
        { query: { q, city: props.cityId, customCity, limit: "1" } },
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
  // 行程本身是自訂目的地就用它；內建城市用文章的目的地當提示（例如京阪神行程貼比叡山 → 京都）
  const customCity = props.customDestination?.trim() || ex.destination || "";
  const jobs = ex.days.flatMap((d, di) => d.stops.map((s, si) => ({ di, si, s })));
  const result: Array<Array<StopLocation | null>> = ex.days.map((d) => d.stops.map(() => null));
  locateDone.value = 0;
  locateTotal.value = jobs.length;
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      const loc = await locateOne(job.s, customCity);
      if (id !== runId) return;
      result[job.di][job.si] = loc;
      locateDone.value++;
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (id !== runId) return;
  // 同名地點定位到別的城市：離其他站太遠的當成沒定位到
  const flat = result.flat();
  const keep = keepPlausibleLocations(flat);
  let k = 0;
  locations.value = result.map((row) => row.map((loc) => (keep[k++] ? loc : null)));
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
  if (!selection.value || !summary.value.stops) return;
  emit("apply", selection.value);
  reset(false);
}

function dayOptionLabel(i: number) {
  const n = props.dayStopCounts[i] || 0;
  return `${props.dayLabels[i]}${n ? `（已有 ${n} 站）` : "（空）"}`;
}
</script>

<template>
  <BottomSheet :open="open" label="貼上網路行程" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-xl" @close="emit('close')">
    <div class="space-y-4" data-scroll-lock-allow data-testid="route-text-sheet">
      <div>
        <h3 class="text-card font-bold text-[#1E3240]">貼上網路行程</h3>
        <p class="text-desc mt-0.5 text-[#5D7485]">從部落格、IG、Threads 複製整篇行程貼上，會自動分天、用文章裡的地址找位置，你再挑要加哪些。</p>
      </div>

      <!-- 貼文字 -->
      <template v-if="phase === 'input' || phase === 'error'">
        <textarea
          v-model="text"
          rows="9"
          data-testid="route-text-input"
          aria-label="貼上行程文字"
          placeholder="例如：&#10;DAY 1｜松島 → 海雲台&#10;📍第一站｜松島海上纜車　地址：부산 서구 송도해변로 171&#10;📍第二站｜BUSAN X the SKY ..."
          class="text-body input w-full resize-y"
        />
        <div class="flex items-center justify-between gap-2">
          <span class="text-desc" :class="tooLong ? 'text-[#9A3E20]' : 'text-[#7B91A1]'">{{ text.length }} / {{ ROUTE_TEXT_LIMITS.maxChars }} 字</span>
          <span class="text-desc text-[#7B91A1]">文字會交給 AI 整理，本站不保存</span>
        </div>
        <p v-if="phase === 'error'" role="alert" data-testid="route-text-error" class="text-desc rounded-xl bg-[#FDF0EC] px-3 py-2 text-[#9A3E20]">{{ errorMessage }}</p>
        <div class="flex justify-end gap-2 border-t border-[#E6EEF3] pt-3">
          <button type="button" class="btn btn-pill font-medium btn-sm btn-h-sm" @click="emit('close')">取消</button>
          <button
            type="button"
            data-testid="route-text-parse"
            class="btn btn-brand btn-pill font-medium btn-sm btn-h-sm"
            :disabled="!text.trim() || tooLong"
            @click="parse"
          >
            整理成行程
          </button>
        </div>
      </template>

      <!-- 整理中／定位中 -->
      <div v-else-if="phase === 'reading' || phase === 'locating'" class="space-y-3 py-6 text-center" role="status" data-testid="route-text-progress">
        <p class="text-body text-[#1E3240]">{{ phase === "reading" ? "正在整理成每天的行程…" : `正在找地點位置 ${locateDone} / ${locateTotal}` }}</p>
        <div v-if="phase === 'locating'" class="mx-auto h-1.5 w-48 overflow-hidden rounded-full bg-[#E6EEF3]">
          <div class="h-full bg-[#4A6B5D] transition-all" :style="{ width: `${locateTotal ? (locateDone / locateTotal) * 100 : 0}%` }" />
        </div>
        <button type="button" class="text-desc text-[#5D7485] underline underline-offset-4" @click="reset()">取消，回去改文字</button>
      </div>

      <!-- 預覽 -->
      <template v-else-if="phase === 'preview' && extract">
        <p v-if="extract.title" class="text-desc text-[#5D7485]">「{{ extract.title }}」{{ extract.destination ? `・${extract.destination}` : "" }}・{{ extract.days.length }} 天</p>
        <p v-if="distanceWarning" role="status" data-testid="route-text-far" class="text-desc rounded-xl bg-[#FFF6E5] px-3 py-2 text-[#8A5A00]">
          ⚠️ 這篇行程的地點離你這份行程約 {{ distanceWarning }} 公里，確認一下是不是要加進這份行程。
        </p>

        <div v-for="(day, di) in extract.days" :key="di" class="rounded-2xl border border-[#E6EEF3] p-3" data-testid="route-text-day">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-card min-w-0 break-words font-bold text-[#1E3240]">第 {{ di + 1 }} 天{{ day.title ? `｜${day.title}` : "" }}</p>
            <label class="text-desc flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[#5D7485]">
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
                  <span class="text-body break-words font-medium text-[#1E3240]">{{ stop.name }}</span>
                  <span v-if="stop.optional" class="text-mini ml-1.5 rounded-full bg-[#F1ECFA] px-2 py-0.5 text-[#5B4A86]">{{ stop.group }}</span>
                  <span v-if="locations[di]?.[si]?.approximate" class="text-desc block text-[#8A5A00]" data-testid="route-text-approx">📍 AI 推估的位置，出發前確認一下</span>
                  <span v-else-if="locations[di]?.[si]" class="text-desc block break-words text-[#7B91A1]">📍 {{ locations[di][si]!.displayAddress || stop.address || "已找到位置" }}</span>
                  <span v-else class="text-desc block text-[#9A6A00]" data-testid="route-text-unlocated">⚠️ 找不到位置，加入後可補 Google Maps 連結</span>
                  <span v-if="stop.note" class="text-desc block break-words text-[#5D7485]">{{ stop.note }}</span>
                </span>
              </label>
            </li>
          </ul>
          <details v-if="day.tips.length" class="mt-2">
            <summary class="text-desc cursor-pointer text-[#7B91A1]">沒有具體地點的建議（{{ day.tips.length }}，不會加入）</summary>
            <ul class="text-desc mt-1 list-disc space-y-0.5 pl-5 text-[#5D7485]">
              <li v-for="(tip, ti) in day.tips" :key="ti">{{ tip }}</li>
            </ul>
          </details>
        </div>

        <div v-if="anyOccupiedTarget" class="space-y-1.5">
          <span class="text-label block font-medium text-[#1E3240]">放到已經有景點的天</span>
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
                ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#385347] font-semibold'
                : 'border-[#D7E1E8] text-[#5D7485] hover:border-[#4A6B5D]'"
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

        <div class="flex flex-wrap items-center gap-2 border-t border-[#E6EEF3] pt-3">
          <button type="button" class="text-desc text-[#5D7485] underline underline-offset-4" @click="reset()">重新貼</button>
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
