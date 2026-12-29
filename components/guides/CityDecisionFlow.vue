<script setup lang="ts">
// 城市交通與票券主工作台（版本 A 極簡去框版）：
// 三個獨立平行功能分頁（Pass 試算｜機場到市區｜購物優惠），不強迫 1→2→3 順序，
// 頂部採無框底線頁籤，避免框中框；資料全部只出現一次，不再在下方重複折疊。
import BusanPassCalculator from '~/components/guides/BusanPassCalculator.vue'
import ExternalIcon from '~/components/ui/ExternalIcon.vue'
import AdsAffiliateCard from '~/components/ads/AffiliateCard.vue'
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

const route = useRoute()
const router = useRouter()
const { trackEvent } = useAnalytics()
const creator = useTripCreator({
  initialCity: props.config.cityId,
  initialDays: props.config.defaultDays,
  syncCityWithRecommendation: false,
})

type TabId = 'pass' | 'airport' | 'coupons'
const tabs = computed(() => [
  { id: 'pass' as const, label: '釜山 Pass 試算' },
  { id: 'airport' as const, label: '機場到市區' },
  ...(props.coupons.length > 0 ? [{ id: 'coupons' as const, label: '購物優惠', count: props.coupons.length }] : []),
])

function parseTab(raw: unknown): TabId {
  const v = Array.isArray(raw) ? raw[0] : raw
  if (typeof v === 'string' && tabs.value.some((t) => t.id === v)) return v as TabId
  return 'pass'
}

const activeTab = ref<TabId>(parseTab(route.query.tab))
const selectedAreaId = ref(props.config.stayAreas[0]?.id || '')
const selectedPlaceIds = ref<string[]>([])

watch(
  () => route.query.tab,
  (raw) => {
    activeTab.value = parseTab(raw)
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

function selectTab(tab: TabId) {
  activeTab.value = tab
  if (route.query.tab !== tab) {
    void router.replace({ query: { ...route.query, tab } })
  }
  trackEvent('city_decision_step', { city: props.config.citySlug, step: tab })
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
  <section class="space-y-6" aria-label="交通與票券查詢">
    <!-- 頁面唯一的主分頁列：極簡無框底線頁籤（零多餘方塊框，不同受眾直接切換） -->
    <div class="flex items-center gap-6 overflow-x-auto border-b border-[#DDD3C4] no-scrollbar" role="tablist" aria-label="查詢項目">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.id"
        class="relative inline-flex shrink-0 items-center gap-1.5 pb-3 pt-1 text-body transition-colors"
        :class="
          activeTab === tab.id
            ? 'font-black text-[#3D2C24]'
            : 'font-medium text-[#736862] hover:text-[#3D2C24]'
        "
        @click="selectTab(tab.id)"
      >
        <span>{{ tab.label }}</span>
        <span
          v-if="tab.count"
          class="font-mono-num rounded-full bg-[#F5E6C4] px-1.5 py-0.5 text-mini font-bold leading-none text-[#3D2C24]"
        >
          {{ tab.count }}
        </span>
        <span
          v-if="activeTab === tab.id"
          class="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-[#3D2C24]"
          aria-hidden="true"
        />
      </button>
    </div>

    <!-- 分頁 1：釜山 Pass 試算（一屏看完：左無框 A/B 分組勾選 × 右主角收據卡） -->
    <div v-if="activeTab === 'pass'">
      <BusanPassCalculator
        v-if="config.passCalculator === 'busan'"
        embedded
        :building="creator.generating.value"
        @update:selected="selectedPlaceIds = $event"
        @build-trip="buildTrip"
      />
    </div>

    <!-- 分頁 2：機場到市區（選住哪區 → 左推薦主卡 × 右全部替代方式直接比，不藏折疊） -->
    <div v-else-if="activeTab === 'airport'" class="space-y-4">
      <div class="flex flex-wrap items-center gap-2" role="group" aria-label="選擇住宿區域">
        <span class="text-label font-semibold text-[#5C4A3E]">你住哪一區</span>
        <button
          v-for="area in config.stayAreas"
          :key="area.id"
          type="button"
          class="h-9 rounded-full px-4 text-desc transition-colors"
          :class="
            selectedAreaId === area.id
              ? 'bg-[#233034] font-bold text-[#FAF8F3]'
              : 'bg-[#F2EFE9] font-medium text-[#54473F] hover:bg-[#E7E1D6]'
          "
          :aria-pressed="selectedAreaId === area.id"
          @click="selectedAreaId = area.id"
        >
          {{ area.label }}
        </button>
      </div>

      <div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <!-- 左 6 欄：最推薦的搭法（主角卡） -->
        <div
          v-if="recommendedRoute && selectedArea"
          class="doodle-card flex flex-col justify-between gap-4 !bg-[#F6F1E7] p-5 lg:col-span-6"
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
              :disabled="creator.generating.value"
              class="btn-line doodle-press h-9 shrink-0 px-4 text-label font-bold"
              @click="buildTrip"
            >
              {{ creator.generating.value ? '排程中...' : `住${selectedArea.label}開始排行程 →` }}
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
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 分頁 3：購物優惠券（雙欄乾淨列表） -->
    <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div
        v-for="coupon in coupons"
        :key="coupon.id"
        class="doodle-card flex flex-col justify-between gap-3 p-4 sm:p-5"
      >
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-card font-bold text-[#3D2C24]">{{ coupon.store }}</h3>
            <span class="rounded-full bg-[#F5E6C4] px-2.5 py-0.5 text-mini font-bold text-[#3D2C24]">
              {{ coupon.label || '優惠券' }}
            </span>
          </div>
          <p class="text-body font-semibold text-[#4A6B5D]">{{ coupon.benefit }}</p>
          <p class="text-desc text-[#54473F]">{{ coupon.howToUse }}</p>
          <p v-if="coupon.note" class="text-mini text-[#736862]">{{ coupon.note }}</p>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#D9CFC0] pt-3">
          <span class="font-mono-num text-mini text-[#736862]">
            <template v-if="coupon.expiresAt">至 {{ coupon.expiresAt.replaceAll('-', '/') }}</template>
            <template v-else>以官方頁面為準</template>
          </span>
          <a
            :href="couponHref(coupon, 'guide_decision')"
            target="_blank"
            rel="noopener noreferrer"
            class="btn-ink doodle-press inline-flex h-8 items-center gap-1 px-4 text-mini font-bold"
          >
            {{ coupon.ctaText || '領取優惠券' }} <ExternalIcon />
          </a>
        </div>
      </div>
    </div>
  </section>
</template>
