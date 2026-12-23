<script setup lang="ts">
// 第 3 步右欄「景點資料庫」：搜尋加景點、IG 匯入、分類／周遊券／場景篩選與推薦清單。
// 從 pages/planner/[id].vue 拆出；清單篩選與加入行程的邏輯仍在頁面。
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

// 場景標籤篩選（雨天室內／一人友善／長輩好走／推車友善），與分類篩選疊加
const SCENE_TAG_OPTIONS = ["雨天室內", "一人友善", "長輩好走", "推車友善"];
function sceneTagsOf(place: Place): string[] {
  return (place.tags || []).filter((t) => SCENE_TAG_OPTIONS.includes(t));
}

function placeCoveringPassLabel(place: Place): string | null {
  const pass = props.attractionPassFilters.find((candidate) =>
    passCoversStop(candidate, { placeId: place.id, name: place.name, category: place.category, tags: place.tags }),
  );
  return pass ? `${shortPassName(pass)} 適用` : null;
}
</script>

<template>
  <div class="paper-panel p-5 space-y-3.5">
      <div
        class="flex items-baseline justify-between gap-2 border-b border-[#D7E1E8] pb-3"
      >
        <h2 class="text-card font-semibold tracking-wide text-[#1E3240]">
          {{ cityLabel }} 景點資料庫
        </h2>
        <span class="text-mini font-mono-num text-[#566C7C]">
          {{ places.length }} PLACES
        </span>
      </div>

      <p
        v-if="aiStatus === 'loading'"
        class="text-desc text-[#566C7C] bg-[#F4F7F9] border border-[#D7E1E8] px-2.5 py-1.5"
      >
        正在請 AI 挑選{{ cityLabel }}的景點與餐廳，約需 10–20 秒…
      </p>
      <p
        v-else-if="aiStatus === 'failed'"
        class="text-desc flex items-center justify-between gap-2 text-[#B84A27] bg-[#FBEFEA] border border-[#B84A27]/25 px-2.5 py-1.5"
      >
        <span>{{ cityLabel }}的推薦景點暫時抓不到，可以先用上方搜尋加入。</span>
        <button type="button" class="shrink-0 underline underline-offset-4" @click="emit('retryAi')">重試</button>
      </p>

      <!-- Google Maps 風格快速搜尋並點選加入任意真實地點（依距離當日最新景點由近到遠排序） -->
      <PlaceAutocomplete
        :city-id="cityId"
        :city-label="cityLabel"
        :custom-city="customDestination"
        :near-lat="anchorPlace?.lat"
        :near-lng="anchorPlace?.lng"
        :near-label="anchorPlace?.name"
        :exclude-ids="excludeIds"
        :extra-places="existingPlaces"
        :placeholder="`搜尋${cityLabel}任何景點、餐廳，或貼 Google Maps 連結...`"
        @select="(place, isCustom) => emit('selectAutocomplete', place, isCustom)"
      />

      <!-- 整篇多天行程（部落格／IG 攻略）：AI 分天、用地址定位，在 PlannerRouteTextImportSheet 預覽後加入 -->
      <button
        v-if="!readonly"
        type="button"
        data-testid="route-text-open"
        class="text-desc flex w-full items-center justify-between gap-2 rounded-xl border border-dashed border-[#C9D6DF] px-3 py-2.5 text-left text-[#385347] hover:border-[#4A6B5D]"
        @click="emit('importRouteText')"
      >
        <span><span class="font-medium text-[#1E3240]">📋 貼上整篇網路行程</span><span class="block text-[#566C7C]">好幾天的也可以，自動分天、用地址找位置</span></span>
        <span aria-hidden="true">→</span>
      </button>

      <!-- 從 IG 連結或複製攻略文案批次匯入（抽離至 PlannerIgImportPanel.vue） -->
      <PlannerIgImportPanel
        :city-id="cityId"
        :custom-destination="customDestination"
        :readonly="readonly"
        @import-candidates="(items, onImported) => emit('importIg', items, onImported)"
      />

      <p
        v-if="geocodeFeedback"
        class="text-desc text-[#4A6B5D] bg-[#E3ECE6] border border-[#4A6B5D]/25 px-2.5 py-1.5"
      >
        {{ geocodeFeedback }}
      </p>

      <!-- 該城市內的分類快速篩選 -->
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="cat in categories"
          :key="`cat-${cat}`"
          type="button"
          class="px-2 border transition-colors btn-h-sm"
          :class="
            activePlaceCategory === cat
              ? 'bg-[#1E3240] text-[#F4F7F9] border-[#1E3240]'
              : 'bg-white text-[#566C7C] border-[#D7E1E8] hover:border-[#1E3240]'
          "
          @click="activePlaceCategory = cat"
        >
          {{ cat === "all" ? "全部" : cat }}
        </button>
        <button
          v-for="pass in attractionPassFilters"
          :key="`pass-filter-${pass.id}`"
          type="button"
          class="px-2 border transition-colors btn-h-sm"
          :class="
            activePlaceCategory === `pass:${pass.id}`
              ? 'bg-[#4A6B5D] text-[#F4F7F9] border-[#4A6B5D]'
              : 'bg-[#E3ECE6]/60 text-[#385347] border-[#4A6B5D]/40 hover:border-[#4A6B5D]'
          "
          @click="activePlaceCategory = activePlaceCategory === `pass:${pass.id}` ? 'all' : `pass:${pass.id}`"
        >
          {{ shortPassName(pass) }}適用
        </button>
      </div>

      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="tag in SCENE_TAG_OPTIONS"
          :key="`scene-${tag}`"
          type="button"
          class="px-2 border transition-colors btn-h-sm rounded-full"
          :class="
            activeSceneTag === tag
              ? 'bg-[#4A6B5D] text-[#F4F7F9] border-[#4A6B5D]'
              : 'bg-white text-[#566C7C] border-[#D7E1E8] hover:border-[#4A6B5D]'
          "
          @click="activeSceneTag = activeSceneTag === tag ? '' : tag"
        >
          {{ tag }}
        </button>
      </div>

      <input
        aria-label="篩選或輸入任何新景點名稱..."
        v-model="searchQuery"
        type="search"
        placeholder="篩選或輸入任何新景點名稱..."
        class="text-body input input-sm w-full"
      />

      <!-- 當搜尋關鍵字不在本地庫時，直接提供免 Key 線上真實定位並加入按鈕 -->
      <div
        v-if="searchQuery.trim() && places.length === 0"
        class="border border-dashed border-[#C9D6DF] bg-[#F4F7F9] p-3.5 text-center space-y-2.5"
      >
        <p class="text-desc text-[#566C7C]">
          本地庫尚無「<strong class="text-[#1E3240]">{{ searchQuery.trim() }}</strong>」
        </p>
        <button
          type="button"
          :disabled="geocodingCustom"
          class="btn-h-md btn-h-rect w-full bg-[#4A6B5D] hover:bg-[#3A574B] text-[#F4F7F9] font-medium transition-colors disabled:opacity-50"
          @click="emit('searchAndAdd')"
        >
          {{
            geocodingCustom
              ? "正在透過 OpenStreetMap 抓取真實座標..."
              : `免費定位並加入「${searchQuery.trim()}」`
          }}
        </button>
      </div>

      <ul class="divide-y divide-[#E6EEF3] max-h-72 overflow-y-auto pr-1">
        <li
          v-for="place in places"
          :key="place.id"
          class="py-2.5 flex items-center justify-between gap-3"
        >
          <div class="min-w-0">
            <p class="text-card font-semibold text-[#1E3240] min-w-0 break-words">
              {{ place.name }}
              <span
                v-if="placeCoveringPassLabel(place)"
                class="text-mini ml-1 inline-block rounded-full border border-[#4A6B5D]/40 bg-[#E3ECE6] px-1.5 py-px align-middle font-medium text-[#385347]"
              >{{ placeCoveringPassLabel(place) }}</span>
              <span
                v-if="scheduledLabel(place)"
                class="text-mini ml-1 inline-block rounded-full bg-[#1E3240] px-1.5 py-px align-middle font-medium text-white"
              >{{ scheduledLabel(place) }}</span>
            </p>
            <p class="text-desc font-mono-num text-[#566C7C] mt-0.5">
              {{ place.cityName }} · {{ displayCategoryLabel(place.category) ? `${displayCategoryLabel(place.category)} · ` : "" }}建議待 {{ formatDurationZh(place.stayMinutes) }}<template v-if="sceneTagsOf(place).length"> · {{ sceneTagsOf(place).join("・") }}</template>
            </p>
          </div>
          <button
            type="button"
            class="btn btn-pill shrink-0 font-medium btn-sm btn-h-sm"
            :class="scheduledLabel(place) ? 'btn-quiet' : ''"
            :aria-label="scheduledLabel(place) ? `${place.name}${scheduledLabel(place)}，再加一次` : `加入${place.name}`"
            @click="emit('addPlace', place.id)"
          >
            {{ scheduledLabel(place) ? "再加一次" : "+ 加入" }}
          </button>
        </li>
      </ul>
  </div>
</template>
