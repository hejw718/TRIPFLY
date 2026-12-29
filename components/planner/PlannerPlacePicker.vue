<script setup lang="ts">
// 第 3 步右欄「加景點」面板：雙分頁（找景點加入｜貼文／行程匯入），
// 合併重複入口、收起次要場景篩選，讓首屏直接看得到景點清單。
import { computed, defineAsyncComponent, ref } from "vue";
import type { CityId, ItineraryPassItem, Place } from "~/types/travel";
import type { IgImportCandidate } from "~/components/planner/PlannerIgImportPanel.vue";
import PlaceAutocomplete from "~/components/place/PlaceAutocomplete.vue";
// IG 匯入面板較大，用到才載入
const PlannerIgImportPanel = defineAsyncComponent(() => import("~/components/planner/PlannerIgImportPanel.vue"));
import { displayCategoryLabel } from "~/utils/categoryLabel";
import { formatDurationZh } from "~/utils/routeMath";
import { passCoversStop, shortPassName } from "~/utils/ticketBinding";
import { scheduledDaysOf } from "~/utils/stopPlacement";

const props = defineProps<{
  cityId: CityId;
  cityLabel: string;
  customDestination?: string;
  readonly: boolean;
  /** 篩選後要列出的推薦景點 */
  places: Place[];
  aiStatus: "idle" | "loading" | "failed";
  /** 搜尋時「離這裡近的排前面」的基準點 */
  anchorPlace?: Place | null;
  excludeIds: string[];
  existingPlaces: Place[];
  geocodeFeedback: string;
  geocodingCustom: boolean;
  categories: string[];
  attractionPassFilters: ItineraryPassItem[];
  /** 地點名稱 → 已排在第幾天（標示「已在 D1」，避免重複加） */
  scheduledDays?: Record<string, number[]>;
}>();

const scheduledLabel = (place: Place) => {
  const days = props.scheduledDays ? scheduledDaysOf(props.scheduledDays, place) : [];
  return days.length ? `已在 ${days.map((d) => `D${d}`).join("、")}` : "";
};

const emit = defineEmits<{
  retryAi: [];
  selectAutocomplete: [place: Place, isCustom: boolean];
  importIg: [items: IgImportCandidate[], onImported: () => void];
  importRouteText: [];
  searchAndAdd: [];
  addPlace: [placeId: string];
}>();

const activePlaceCategory = defineModel<string>("activePlaceCategory", { required: true });
const activeSceneTag = defineModel<string>("activeSceneTag", { required: true });
const searchQuery = defineModel<string>("searchQuery", { required: true });

// 雙分頁：找景點（預設）vs. 貼文／行程匯入，避免兩個匯入框擠在清單上面
const activeTab = ref<"browse" | "import">("browse");
// 場景標籤與清單內關鍵字過濾預設收合，有選用條件時自動顯示計數提示
const showMoreFilters = ref(false);

const SCENE_TAG_OPTIONS = ["雨天室內", "一人友善", "長輩好走", "推車友善"];
function sceneTagsOf(place: Place): string[] {
  return (place.tags || []).filter((t) => SCENE_TAG_OPTIONS.includes(t));
}

const activeExtraFilterCount = computed(
  () => (activeSceneTag.value ? 1 : 0) + (searchQuery.value.trim() ? 1 : 0),
);

function placeCoveringPassLabel(place: Place): string | null {
  const pass = props.attractionPassFilters.find((candidate) =>
    passCoversStop(candidate, { placeId: place.id, name: place.name, category: place.category, tags: place.tags }),
  );
  return pass ? `${shortPassName(pass)} 適用` : null;
}

function clearExtraFilters() {
  activeSceneTag.value = "";
  searchQuery.value = "";
}
</script>

<template>
  <div class="doodle-card-sm p-5 space-y-3.5" data-testid="planner-place-picker">
    <!-- 頂部標題 + 雙無框底線分頁（對齊全站風格） -->
    <div class="border-b border-[#EDE6DA]">
      <div class="flex items-baseline justify-between gap-2 pb-2.5">
        <h2 class="text-card font-bold text-[#3D2C24]">
          加{{ cityLabel }}景點或餐廳
        </h2>
        <span class="text-mini font-mono-num text-[#736862]">
          {{ places.length }} 個
        </span>
      </div>

      <div v-if="!readonly" role="tablist" aria-label="加入景點方式" class="flex gap-5">
        <button
          type="button"
          role="tab"
          data-testid="picker-tab-browse"
          :aria-selected="activeTab === 'browse'"
          class="-mb-px border-b-2 pb-2 text-label font-bold transition-colors"
          :class="activeTab === 'browse' ? 'border-[#3D2C24] text-[#3D2C24]' : 'border-transparent text-[#736862] hover:text-[#3D2C24]'"
          @click="activeTab = 'browse'"
        >
          找景點加入
        </button>
        <button
          type="button"
          role="tab"
          data-testid="picker-tab-import"
          :aria-selected="activeTab === 'import'"
          class="-mb-px border-b-2 pb-2 text-label font-bold transition-colors"
          :class="activeTab === 'import' ? 'border-[#3D2C24] text-[#3D2C24]' : 'border-transparent text-[#736862] hover:text-[#3D2C24]'"
          @click="activeTab = 'import'"
        >
          貼文／行程匯入
        </button>
      </div>
    </div>

    <p
      v-if="geocodeFeedback"
      class="text-desc rounded-xl border border-[#5E806C]/40 bg-[#DCEFE0] px-3 py-2 text-[#4A6B5D]"
    >
      {{ geocodeFeedback }}
    </p>

    <!-- 分頁 1：找景點加入 -->
    <template v-if="activeTab === 'browse' || readonly">
      <p
        v-if="aiStatus === 'loading'"
        class="text-desc rounded-xl border border-[#DDD3C4] bg-[#FAF8F3] px-3 py-2 text-[#736862]"
      >
        正在整理{{ cityLabel }}的景點與餐廳，約需 10–20 秒…
      </p>
      <p
        v-else-if="aiStatus === 'failed'"
        class="text-desc flex items-center justify-between gap-2 rounded-xl border border-[#B84A27]/25 bg-[#FBEFEA] px-3 py-2 text-[#B84A27]"
      >
        <span>{{ cityLabel }}的推薦清單暫時抓不到，可以直接用下方搜尋加入。</span>
        <button type="button" class="shrink-0 underline underline-offset-4" @click="emit('retryAi')">重試</button>
      </p>

      <!-- 單一主搜尋框：可搜內建景點、任意真實地點或貼 Google Maps 連結 -->
      <PlaceAutocomplete
        :city-id="cityId"
        :city-label="cityLabel"
        :custom-city="customDestination"
        :near-lat="anchorPlace?.lat"
        :near-lng="anchorPlace?.lng"
        :near-label="anchorPlace?.name"
        :exclude-ids="excludeIds"
        :extra-places="existingPlaces"
        :placeholder="`搜${cityLabel}景點、餐廳，或貼地圖連結`"
        @select="(place, isCustom) => emit('selectAutocomplete', place, isCustom)"
      />

      <!-- 單排橫滑分類膠囊 + 精簡「條件篩選」切換鈕（不再折成 4 排擠掉景點列表） -->
      <div class="flex items-center gap-2">
        <div class="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto pb-0.5">
          <button
            v-for="cat in categories"
            :key="`cat-${cat}`"
            type="button"
            class="chip-filter shrink-0"
            :class="activePlaceCategory === cat ? 'chip-filter-active' : ''"
            :aria-pressed="activePlaceCategory === cat"
            @click="activePlaceCategory = cat"
          >
            {{ cat === "all" ? "全部" : cat }}
          </button>
          <button
            v-for="pass in attractionPassFilters"
            :key="`pass-filter-${pass.id}`"
            type="button"
            class="chip-filter shrink-0"
            :class="activePlaceCategory === `pass:${pass.id}` ? 'chip-filter-active' : ''"
            :aria-pressed="activePlaceCategory === `pass:${pass.id}`"
            @click="activePlaceCategory = activePlaceCategory === `pass:${pass.id}` ? 'all' : `pass:${pass.id}`"
          >
            {{ shortPassName(pass) }}適用
          </button>
        </div>

        <button
          type="button"
          data-testid="picker-more-filters-btn"
          :aria-expanded="showMoreFilters"
          class="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border-[1.5px] px-2.5 text-mini font-semibold transition-colors"
          :class="showMoreFilters || activeExtraFilterCount > 0 ? 'border-[#3D2C24] bg-[#F5E6C4] text-[#3D2C24]' : 'border-[#DDD3C4] bg-white text-[#54473F] hover:border-[#3D2C24]'"
          @click="showMoreFilters = !showMoreFilters"
        >
          <span>篩選</span>
          <span v-if="activeExtraFilterCount > 0" class="font-mono-num">({{ activeExtraFilterCount }})</span>
          <span aria-hidden="true">{{ showMoreFilters ? "▴" : "▾" }}</span>
        </button>
      </div>

      <!-- 展開後才顯示：場景標籤（雨天／一人／長輩／推車）＋ 清單內關鍵字過濾 -->
      <div
        v-if="showMoreFilters"
        data-testid="picker-more-filters-panel"
        class="space-y-2.5 rounded-xl bg-[#F6F1E7] p-3"
      >
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            v-for="tag in SCENE_TAG_OPTIONS"
            :key="`scene-${tag}`"
            type="button"
            class="chip-filter"
            :class="activeSceneTag === tag ? 'chip-filter-active' : ''"
            :aria-pressed="activeSceneTag === tag"
            @click="activeSceneTag = activeSceneTag === tag ? '' : tag"
          >
            {{ tag }}
          </button>
        </div>
        <div class="flex items-center gap-2">
          <input
            v-model="searchQuery"
            type="search"
            aria-label="篩選下方清單關鍵字"
            placeholder="在下方清單中過濾名稱…"
            class="h-9 min-w-0 flex-1 rounded-xl border border-[#DDD3C4] bg-white px-3 text-body text-[#3D2C24] placeholder:text-[#A89C90] focus:border-[#3D2C24] focus:outline-none"
          >
          <button
            v-if="activeExtraFilterCount > 0"
            type="button"
            class="shrink-0 text-mini font-semibold text-[#736862] underline underline-offset-2 hover:text-[#3D2C24]"
            @click="clearExtraFilters"
          >
            清除
          </button>
        </div>
      </div>

      <!-- 清單關鍵字查無結果時，提供線上真實定位並加入 -->
      <div
        v-if="searchQuery.trim() && places.length === 0"
        class="space-y-2.5 rounded-xl border-[1.5px] border-dashed border-[#CFC3B1] bg-[#FAF8F3] p-3.5 text-center"
      >
        <p class="text-desc text-[#736862]">
          清單裡還沒有「<strong class="text-[#3D2C24]">{{ searchQuery.trim() }}</strong>」
        </p>
        <button
          type="button"
          :disabled="geocodingCustom"
          class="btn-ink doodle-press h-10 w-full px-5 text-label"
          @click="emit('searchAndAdd')"
        >
          {{
            geocodingCustom
              ? "正在找地點座標…"
              : `直接定位並加入「${searchQuery.trim()}」`
          }}
        </button>
      </div>

      <!-- 推薦景點清單：移除重複城市前綴，首屏露出更多選項 -->
      <ul v-else-if="places.length" class="max-h-80 divide-y divide-[#EDE6DA] overflow-y-auto pr-1">
        <li
          v-for="place in places"
          :key="place.id"
          class="flex items-center justify-between gap-3 py-2.5"
        >
          <div class="min-w-0">
            <p class="min-w-0 break-words text-label font-bold text-[#3D2C24]">
              {{ place.name }}
              <span
                v-if="placeCoveringPassLabel(place)"
                class="ml-1 inline-block rounded-full border border-[#5E806C] bg-[#DCEFE0] px-2 py-px align-middle text-mini font-medium text-[#3D2C24]"
              >{{ placeCoveringPassLabel(place) }}</span>
              <span
                v-if="scheduledLabel(place)"
                class="ml-1 inline-block rounded-full border border-[#3D2C24] bg-[#F5E6C4] px-2 py-px align-middle text-mini font-bold text-[#3D2C24]"
              >{{ scheduledLabel(place) }}</span>
            </p>
            <p class="mt-0.5 font-mono-num text-mini text-[#736862]">
              <template v-if="displayCategoryLabel(place.category)">{{ displayCategoryLabel(place.category) }} · </template>建議待 {{ formatDurationZh(place.stayMinutes) }}<template v-if="sceneTagsOf(place).length"> · {{ sceneTagsOf(place).join("・") }}</template>
            </p>
          </div>
          <button
            type="button"
            class="h-9 shrink-0 px-3.5 text-label"
            :class="scheduledLabel(place) ? 'rounded-full border-[1.5px] border-[#DDD3C4] bg-white font-medium text-[#736862] hover:border-[#3D2C24] hover:text-[#3D2C24]' : 'btn-line font-semibold'"
            :aria-label="scheduledLabel(place) ? `${place.name}${scheduledLabel(place)}，再加一次` : `加入${place.name}`"
            @click="emit('addPlace', place.id)"
          >
            {{ scheduledLabel(place) ? "再加一次" : "+ 加入" }}
          </button>
        </li>
      </ul>

      <p v-else class="rounded-xl bg-[#FAF8F3] px-4 py-6 text-center text-desc text-[#736862]">
        這個條件下沒有符合的景點，換個分類或清除篩選試試。
      </p>
    </template>

    <!-- 分頁 2：貼文／行程匯入（把兩個文字匯入整併在同一個清楚的分頁） -->
    <div v-else class="space-y-3">
      <button
        type="button"
        data-testid="route-text-open"
        class="flex w-full items-center justify-between gap-3 rounded-xl border-[1.5px] border-dashed border-[#CFC3B1] bg-[#FAF8F3] px-3.5 py-3 text-left transition-colors hover:border-[#3D2C24]"
        @click="emit('importRouteText')"
      >
        <div class="min-w-0">
          <p class="text-label font-bold text-[#3D2C24]">📋 貼上整篇多天行程</p>
          <p class="mt-0.5 text-mini text-[#736862]">部落格、旅遊筆記或多天路線，自動分天並找位置</p>
        </div>
        <span aria-hidden="true" class="shrink-0 text-label font-bold text-[#3D2C24]">→</span>
      </button>

      <PlannerIgImportPanel
        :city-id="cityId"
        :custom-destination="customDestination"
        :readonly="readonly"
        @import-candidates="(items, onImported) => emit('importIg', items, onImported)"
      />
    </div>
  </div>
</template>
