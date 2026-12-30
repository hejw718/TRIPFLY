<script setup lang="ts">
// 6 個城市共用的「機場到市區」呈現模組：
// 先選「你住哪一區」膠囊 → 左 6 欄最推薦搭法主角卡（doodle-card）× 右 6 欄無框其他進城方式比較。
import AdsAffiliateCard from '~/components/ads/AffiliateCard.vue'
import type { CityDecisionConfig } from '~/data/cityDecision'
import type { CityGuide } from '~/types/travel'
import {
  decisionAlternativeRoutes,
  decisionHotelPlaceholder,
  decisionRecommendedRoute,
} from '~/utils/cityDecision'
import { formatDurationZh } from '~/utils/routeMath'

const props = defineProps<{
  guide: CityGuide
  config: CityDecisionConfig
  /** 外部有傳 buildTrip 時用外部（例如釜山帶入已勾選的 Pass 景點）；否則自行開新行程 */
  externalBuilding?: boolean
  useExternalBuild?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:areaId', id: string): void
  (e: 'build-trip'): void
}>()

const { trackEvent } = useAnalytics()
const creator = useTripCreator({
  initialCity: props.config.cityId,
  initialDays: props.config.defaultDays,
  syncCityWithRecommendation: false,
})

const selectedAreaId = ref(props.config.stayAreas[0]?.id || '')
watch(
  () => props.config.citySlug,
  () => {
    selectedAreaId.value = props.config.stayAreas[0]?.id || ''
    emit('update:areaId', selectedAreaId.value)
  },
)

const selectedArea = computed(
  () => props.config.stayAreas.find((area) => area.id === selectedAreaId.value) || props.config.stayAreas[0],
)
const recommendedRoute = computed(() =>
  selectedArea.value ? decisionRecommendedRoute(props.guide, selectedArea.value) : null,
)
const alternativeRoutes = computed(() =>
  selectedArea.value ? decisionAlternativeRoutes(props.guide, selectedArea.value) : [],
)
const isBuilding = computed(() =>
  props.useExternalBuild ? Boolean(props.externalBuilding) : creator.generating.value,
)

function selectArea(id: string) {
  selectedAreaId.value = id
  emit('update:areaId', id)
}

async function handleBuildTrip() {
  if (props.useExternalBuild) {
    emit('build-trip')
    return
  }
  if (!selectedArea.value) return
  trackEvent('city_decision_build_trip', {
    city: props.config.citySlug,
    area: selectedArea.value.id,
    days: props.config.defaultDays,
  })
  await creator.generateTrip({
    hotel: decisionHotelPlaceholder(props.config, props.guide, selectedArea.value),
  })
}
</script>

<template>
  <div class="space-y-4">
    <!-- 吸頂接在分頁列正下方；手機橫滑單行不佔滿畫面，桌機自動換行 -->
    <div
      class="sticky top-[156px] sm:top-[164px] md:top-[119px] z-[15] -mx-5 sm:-mx-8 px-5 sm:px-8 py-2.5 bg-[#FAF8F3]/95 backdrop-blur border-b border-[#EDE6DA]"
    >
      <div
        class="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap"
        role="group"
        aria-label="選擇住宿區域"
      >
        <span class="shrink-0 whitespace-nowrap text-label font-semibold text-[#5C4A3E]">你住哪一區</span>
        <button
          v-for="area in config.stayAreas"
          :key="area.id"
          type="button"
          class="h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-desc transition-colors"
          :class="
            selectedAreaId === area.id
              ? 'bg-[#233034] font-bold text-[#FAF8F3]'
              : 'bg-[#F2EFE9] font-medium text-[#54473F] hover:bg-[#E7E1D6]'
          "
          :aria-pressed="selectedAreaId === area.id"
          @click="selectArea(area.id)"
        >
          {{ area.label }}
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
      <!-- 左 6 欄：最推薦的搭法（主角卡，桌機版捲動比較右側方案時固定跟隨） -->
      <div
        v-if="recommendedRoute && selectedArea"
        class="doodle-card flex flex-col justify-between gap-4 !bg-[#F6F1E7] p-5 lg:sticky lg:top-[192px] lg:col-span-6"
      >
        <div class="space-y-2">
          <span class="inline-block rounded-full border border-[#3D2C24] bg-[#F5E6C4] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]">
            最推薦這樣搭
          </span>
          <h2 class="text-section font-black text-[#3D2C24]">{{ recommendedRoute.name }}</h2>
          <p class="font-mono-num text-desc font-bold text-[#4A6B5D]">
            約 {{ formatDurationZh(recommendedRoute.durationMinutes) }} · {{ recommendedRoute.costText }}
          </p>
          <p class="text-desc text-[#736862]">{{ recommendedRoute.frequency }}</p>
          <p class="pt-1 text-body leading-relaxed text-[#3D2C24]">{{ selectedArea.reason }}</p>
          <AdsAffiliateCard
            v-if="recommendedRoute.affiliate"
            :offer="recommendedRoute.affiliate"
            :source-page="`guide:${guide.citySlug}`"
          />
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#D9CFC0] pt-3">
          <span class="text-mini text-[#736862]">{{ selectedArea.note }}</span>
          <button
            type="button"
            :disabled="isBuilding"
            class="btn-line doodle-press h-9 shrink-0 px-4 text-label font-bold"
            @click="handleBuildTrip"
          >
            {{ isBuilding ? '排程中...' : `住${selectedArea.label}開始排行程 →` }}
          </button>
        </div>
      </div>

      <!-- 右 6 欄：其他進城方式直接分隔線條列比較（無多餘方框） -->
      <div class="lg:col-span-6">
        <p class="mb-2 text-label font-semibold text-[#736862]">其他進城方式比較</p>
        <div class="divide-y divide-dashed divide-[#DDD3C4] border-y border-dashed border-[#DDD3C4]">
          <div v-for="route in alternativeRoutes" :key="route.name" class="space-y-1 py-3.5">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <h3 class="text-card font-bold text-[#3D2C24]">{{ route.name }}</h3>
              <span class="font-mono-num text-desc font-semibold text-[#4A6B5D]">
                約 {{ formatDurationZh(route.durationMinutes) }} · {{ route.costText }}
              </span>
            </div>
            <p class="text-mini text-[#736862]">{{ route.frequency }}</p>
            <p class="text-desc text-[#54473F]">{{ route.bestFor }}</p>
            <AdsAffiliateCard
              v-if="route.affiliate"
              :offer="route.affiliate"
              :source-page="`guide:${guide.citySlug}`"
              class="mt-2"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
