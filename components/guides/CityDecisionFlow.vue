<script setup lang="ts">
// 多城市共用三步決策模組：住哪區→機場交通、要不要買 Pass、優惠與 FAQ→排進行程。
// 畫面邏輯共用，城市差異全走 data/cityDecision.ts 設定＋CityGuide 既有資料；
// Pass 試算接既有引擎元件，排進行程接既有 useTripCreator 建立流程。
import BusanPassCalculator from '~/components/guides/BusanPassCalculator.vue'
import ChevronIcon from '~/components/ui/ChevronIcon.vue'
import ExternalIcon from '~/components/ui/ExternalIcon.vue'
import type { CityDecisionConfig } from '~/data/cityDecision'
import { couponHref, type KoreaCoupon } from '~/data/koreaCoupons'
import type { CityGuide } from '~/types/travel'
import {
  decisionAlternativeRoutes,
  decisionHotelPlaceholder,
  decisionRecommendedRoute,
  decisionWishlist,
} from '~/utils/cityDecision'
import { formatDurationZh } from '~/utils/routeMath'

const props = defineProps<{
  guide: CityGuide
  config: CityDecisionConfig
  coupons: KoreaCoupon[]
}>()

const { trackEvent } = useAnalytics()
const creator = useTripCreator({
  initialCity: props.config.cityId,
  initialDays: props.config.defaultDays,
  syncCityWithRecommendation: false,
})

const step = ref<1 | 2 | 3>(1)
const selectedAreaId = ref(props.config.stayAreas[0]?.id || '')
const selectedPlaceIds = ref<string[]>([])
const showAlternatives = ref(false)

const selectedArea = computed(
  () => props.config.stayAreas.find((area) => area.id === selectedAreaId.value) || props.config.stayAreas[0],
)
const recommendedRoute = computed(() =>
  selectedArea.value ? decisionRecommendedRoute(props.guide, selectedArea.value) : null,
)
const alternativeRoutes = computed(() =>
  selectedArea.value ? decisionAlternativeRoutes(props.guide, selectedArea.value) : [],
)
const dayOptions = [2, 3, 4, 5, 6]

const steps = [
  { id: 1 as const, label: '機場到市區' },
  { id: 2 as const, label: '要不要買 Pass' },
  { id: 3 as const, label: '購物優惠' },
]

function goStep(next: 1 | 2 | 3) {
  step.value = next
  trackEvent('city_decision_step', { city: props.config.citySlug, step: next })
}

function selectArea(id: string) {
  selectedAreaId.value = id
  showAlternatives.value = false
}

async function buildTrip() {
  if (!selectedArea.value) return
  trackEvent('city_decision_build_trip', {
    city: props.config.citySlug,
    area: selectedArea.value.id,
    days: creator.selectedDays.value,
    places: selectedPlaceIds.value.length,
  })
  await creator.generateTrip({
    wishlist: decisionWishlist(selectedPlaceIds.value),
    hotel: decisionHotelPlaceholder(props.config, props.guide, selectedArea.value),
  })
}
</script>

<template>
  <section class="doodle-card space-y-5 p-4 sm:p-7" aria-label="三步決策">
    <!-- 三步頁籤 -->
    <div class="flex flex-wrap gap-2" role="tablist" aria-label="決策步驟">
      <button
        v-for="item in steps"
        :key="item.id"
        type="button"
        role="tab"
        :aria-selected="step === item.id"
        class="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border-[1.5px] px-4 text-label transition-colors"
        :class="
          step === item.id
            ? 'border-[#5E806C] bg-[#DCEFE0] font-bold text-[#3D2C24]'
            : 'border-transparent font-medium text-[#736862] hover:text-[#3D2C24]'
        "
        @click="goStep(item.id)"
      >
        <span class="font-mono-num text-mini font-bold" aria-hidden="true">{{ item.id }}</span>{{ item.label }}
      </button>
    </div>

    <!-- STEP 1：住哪區 → 機場交通推薦 -->
    <div v-if="step === 1" class="space-y-4">
      <div class="space-y-1">
        <h2 class="text-section font-black tracking-tight text-[#3D2C24]">
          {{ guide.cityName }}怎麼從機場到飯店？
        </h2>
        <p class="text-desc text-[#736862]">選好住哪一區，我幫你挑最順的進城方式。</p>
      </div>

      <div class="space-y-2">
        <p class="text-label font-semibold text-[#3D2C24]">你住哪一區？</p>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="area in config.stayAreas"
            :key="area.id"
            type="button"
            class="min-h-[44px] rounded-full border-[1.5px] px-4 py-2 text-desc transition-colors"
            :class="
              selectedAreaId === area.id
                ? 'border-[#3D2C24] bg-[#233034] font-bold text-[#FAF8F3] shadow-[0_2px_0_#3D2C24]'
                : 'border-[#3D2C24] bg-white font-medium text-[#54473F] hover:bg-[#FAF8F3]'
            "
            :aria-pressed="selectedAreaId === area.id"
            @click="selectArea(area.id)"
          >
            {{ area.label }}
          </button>
        </div>
        <p v-if="selectedArea" class="text-desc text-[#736862]">{{ selectedArea.note }}</p>
      </div>

      <div
        v-if="recommendedRoute && selectedArea"
        class="space-y-2 rounded-[20px] bg-[#F6F1E7] p-4 sm:p-5"
      >
        <p class="inline-flex rounded-full bg-[#F5E6C4] px-2.5 py-0.5 text-mini font-bold text-[#7A4B2A]">推薦這樣搭</p>
        <h3 class="text-card font-bold text-[#3D2C24]">{{ recommendedRoute.name }}</h3>
        <p class="font-mono-num text-desc font-semibold text-[#4A6B5D]">
          約 {{ formatDurationZh(recommendedRoute.durationMinutes) }} · {{ recommendedRoute.costText }}
        </p>
        <p class="text-desc text-[#736862]">{{ recommendedRoute.frequency }}</p>
        <p class="text-body text-[#54473F]">{{ selectedArea.reason }}</p>
      </div>

      <div v-if="alternativeRoutes.length" class="space-y-2">
        <button
          type="button"
          class="flex min-h-[44px] w-full items-center justify-between rounded-full border-[1.5px] border-[#3D2C24] bg-white px-4 text-desc font-medium text-[#54473F]"
          :aria-expanded="showAlternatives"
          @click="showAlternatives = !showAlternatives"
        >
          <span>查看其他 {{ alternativeRoutes.length }} 種交通</span>
          <ChevronIcon class="shrink-0 transition-transform" :class="showAlternatives ? 'rotate-180' : ''" />
        </button>
        <div v-if="showAlternatives" class="space-y-2">
          <div
            v-for="route in alternativeRoutes"
            :key="route.name"
            class="space-y-1 rounded-[20px] bg-[#F2EFE9] px-4 py-3"
          >
            <p class="text-desc font-semibold text-[#3D2C24]">{{ route.name }}</p>
            <p class="font-mono-num text-desc text-[#4A6B5D]">
              約 {{ formatDurationZh(route.durationMinutes) }} · {{ route.costText }}
            </p>
            <p class="text-desc text-[#736862]">{{ route.bestFor }}</p>
          </div>
        </div>
      </div>

      <button
        type="button"
        class="btn-ink doodle-press h-12 w-full text-body"
        @click="goStep(2)"
      >
        下一步：要不要買 Pass →
      </button>
      <p class="text-center text-mini text-[#736862]">選的住宿區會帶進後面的行程</p>
    </div>

    <!-- STEP 2：Pass 試算（既有引擎） -->
    <div v-else-if="step === 2" class="space-y-4">
      <div class="space-y-1">
        <h2 class="text-section font-black tracking-tight text-[#3D2C24]">這趟要不要買 Pass？</h2>
        <p class="text-desc text-[#736862]">勾想去的景點，我直接算最省的方案。門票粗估，Pass 是官方價。</p>
      </div>

      <div class="space-y-2">
        <p class="text-label font-semibold text-[#3D2C24]">1. 玩幾天？</p>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="days in dayOptions"
            :key="days"
            type="button"
            class="min-h-[44px] min-w-[52px] rounded-full border-[1.5px] px-3 text-desc transition-colors"
            :class="
              creator.selectedDays.value === days
                ? 'border-[#3D2C24] bg-[#233034] font-bold text-[#FAF8F3] shadow-[0_2px_0_#3D2C24]'
                : 'border-[#3D2C24] bg-white font-medium text-[#54473F] hover:bg-[#FAF8F3]'
            "
            :aria-pressed="creator.selectedDays.value === days"
            @click="creator.selectDays(days)"
          >
            {{ days }} 天
          </button>
        </div>
      </div>

      <div class="space-y-2">
        <p class="text-label font-semibold text-[#3D2C24]">2. 想去哪些要門票的景點？</p>
        <BusanPassCalculator
          v-if="config.passCalculator === 'busan'"
          embedded
          @update:selected="selectedPlaceIds = $event"
        />
      </div>

      <button
        type="button"
        class="btn-ink doodle-press h-12 w-full text-body"
        @click="goStep(3)"
      >
        下一步：購物優惠與 FAQ →
      </button>
    </div>

    <!-- STEP 3：購物優惠、FAQ、一鍵排進行程 -->
    <div v-else class="space-y-4">
      <div class="space-y-1">
        <h2 class="text-section font-black tracking-tight text-[#3D2C24]">購物優惠 &amp; 實用補充</h2>
        <p class="text-desc text-[#736862]">合作優惠券，逛街前先領起來。</p>
      </div>

      <div v-if="coupons.length" class="space-y-2">
        <a
          v-for="coupon in coupons"
          :key="coupon.id"
          :href="couponHref(coupon, 'guide_decision')"
          target="_blank"
          rel="noopener noreferrer"
          class="flex min-h-[44px] items-center gap-3 rounded-[20px] bg-[#F6F1E7] px-4 py-3 transition-colors hover:bg-[#F1E4C8]"
        >
          <span class="min-w-0 flex-1 space-y-0.5">
            <span class="block text-card font-semibold text-[#3D2C24]">{{ coupon.store }}</span>
            <span class="block text-desc text-[#736862]">{{ coupon.benefit }}</span>
          </span>
          <ExternalIcon class="shrink-0 text-[#736862]" />
        </a>
      </div>
      <p v-else class="text-desc text-[#736862]">目前沒有還沒過期的購物優惠券，下面 FAQ 先看。</p>

      <div class="space-y-1">
        <h3 class="text-card font-semibold text-[#3D2C24]">常見問題</h3>
        <div class="divide-y divide-[#DDD3C4]">
          <details v-for="faq in guide.faqs.slice(0, 3)" :key="faq.question" class="group">
            <summary
              class="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 py-2 text-card font-semibold text-[#3D2C24]"
            >
              <span>{{ faq.question }}</span>
              <ChevronIcon class="shrink-0 text-[#736862] group-open:rotate-180" />
            </summary>
            <p class="pb-3 text-body text-[#736862]">{{ faq.answer }}</p>
          </details>
        </div>
      </div>

      <div class="rounded-[20px] bg-[#DCEFE0] px-4 py-3 text-desc font-medium text-[#2E5244]">
        住{{ selectedArea?.label }} · {{ creator.selectedDays.value }} 天
        <template v-if="selectedPlaceIds.length">· 已勾 {{ selectedPlaceIds.length }} 個景點</template>
        <template v-if="recommendedRoute">· 進城搭{{ recommendedRoute.name }}</template>
      </div>

      <button
        type="button"
        :disabled="creator.generating.value"
        class="btn-ink doodle-press h-12 w-full text-body"
        @click="buildTrip"
      >
        {{ creator.generating.value ? '排程中...' : '把選好的排成每天的行程 →' }}
      </button>
      <p class="text-center text-mini text-[#736862]">剛才選的住宿區與景點會帶進去，日期和成員進去再改</p>
    </div>
  </section>
</template>
