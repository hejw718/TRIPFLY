<script setup lang="ts">
import ExternalIcon from '~/components/ui/ExternalIcon.vue'
import ChevronIcon from '~/components/ui/ChevronIcon.vue'
import CityDecisionFlow from '~/components/guides/CityDecisionFlow.vue'
import CityAirportDecision from '~/components/guides/CityAirportDecision.vue'
import { cityDecisionConfigFor } from '~/data/cityDecision'
import { CITY_GUIDES, getCityGuideBySlug } from '~/data/guides'
import { formatDurationZh } from '~/utils/routeMath'
import { directTicketLinksFor } from '~/config/affiliates'
import { activeCoupons, couponHref } from '~/data/koreaCoupons'
import { breadcrumbDestinationLabel } from '~/utils/breadcrumbLabel'
import { CITY_ILLUSTRATIONS } from '~/data/cityIllustrations'

const route = useRoute()
const router = useRouter()
const { trackEvent } = useAnalytics()

const citySlug = computed(() => String(route.params.city || ''))
const guide = computed(() => getCityGuideBySlug(citySlug.value))

if (!guide.value) {
  throw createError({ statusCode: 404, statusMessage: '找不到對應的城市交通指南' })
}

const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')

useSeoMeta({
  title: () => guide.value?.seoTitle || '城市交通與票券懶人包',
  description: () => guide.value?.seoDescription || '',
  ogTitle: () => `${guide.value?.seoTitle || '城市交通與票券懶人包'} — 直直走 SmoothWay`,
  ogDescription: () => guide.value?.seoDescription || '',
  ogUrl: () => `${siteUrl}/guides/${citySlug.value}`,
  ogType: 'article'
})

useHead(() => {
  if (!guide.value) return {}
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: guide.value.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer
      }
    }))
  }

  return {
    link: [{ rel: 'canonical', href: `${siteUrl}/guides/${guide.value.citySlug}` }],
    script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(faqSchema) }]
  }
})

// 購物優惠券（過期的自動隱藏）
const cityCoupons = computed(() =>
  activeCoupons().filter((coupon) => coupon.cities.includes(citySlug.value))
)

// 互動決策設定（全 6 城都有住宿區對照；含 Pass 試算的釜山走 CityDecisionFlow）
const decisionConfig = computed(() => cityDecisionConfigFor(citySlug.value))
const hasPassCalculator = computed(() => Boolean(decisionConfig.value?.passCalculator))

// 全部 6 個城市統一使用去背 Q 版城市插畫（不包外框）
const heroIllustration = computed(() =>
  guide.value ? CITY_ILLUSTRATIONS[guide.value.cityId] : undefined
)

type GuideTabId = 'airport' | 'passes' | 'areas' | 'coupons'
const guideTabs = computed(() => {
  if (!guide.value) return []
  return [
    { id: 'airport' as const, label: '機場到市區', count: guide.value.airportRoutes.length },
    { id: 'passes' as const, label: '交通票券', count: guide.value.passes.length },
    ...(guide.value.areas?.length ? [{ id: 'areas' as const, label: '住哪一區' }] : []),
    ...(cityCoupons.value.length > 0 ? [{ id: 'coupons' as const, label: '購物優惠', count: cityCoupons.value.length }] : []),
  ]
})

function parseGuideTab(raw: unknown): GuideTabId {
  const v = Array.isArray(raw) ? raw[0] : raw
  if (typeof v === 'string' && guideTabs.value.some((t) => t.id === v)) return v as GuideTabId
  return 'airport'
}

const activeTab = ref<GuideTabId>(parseGuideTab(route.query.tab))

function selectGuideTab(tab: GuideTabId) {
  activeTab.value = tab
  if (route.query.tab !== tab) {
    void router.replace({ query: { ...route.query, tab } })
  }
}

watch(
  () => [citySlug.value, route.query.tab],
  () => {
    activeTab.value = parseGuideTab(route.query.tab)
  },
)

function handlePassClick(passName: string) {
  trackEvent('click_affiliate', {
    offer_id: passName,
    source_page: `guide:${citySlug.value}`
  })
}
</script>

<template>
  <article v-if="guide" class="guide-doodle mx-auto max-w-5xl px-5 pb-24 pt-6 sm:px-8 sm:pt-8">
    <!-- 頂部麵包屑 -->
    <nav
      aria-label="麵包屑"
      class="mb-4 flex min-w-0 max-w-full flex-nowrap items-center gap-2 overflow-hidden whitespace-nowrap font-mono-num text-mini tracking-[0.08em] text-[#736862]"
    >
      <NuxtLink to="/" class="shrink-0 hover:text-[#3D2C24]">首頁</NuxtLink>
      <span class="shrink-0" aria-hidden="true">/</span>
      <NuxtLink to="/guides" class="shrink-0 transition-colors hover:text-[#3D2C24]">交通票券</NuxtLink>
      <span class="shrink-0" aria-hidden="true">/</span>
      <span class="min-w-0 truncate text-[#3D2C24]" :title="guide.cityName">{{ breadcrumbDestinationLabel(guide.cityName) }}</span>
    </nav>

    <!-- 統一頁首：左標與一句話介紹，右無框去背 Q 版城市插畫（6 個城市 100% 同骨架） -->
    <header class="guide-hero -mx-5 grid grid-cols-[1fr_auto] items-center gap-4 px-5 pb-6 pt-2 sm:-mx-8 sm:gap-6 sm:px-8 sm:pb-7">
      <div class="min-w-0 space-y-2">
        <h1 class="text-[26px] font-black leading-[1.25] tracking-tight text-[#3D2C24] sm:text-[34px]">
          {{ guide.displayTitle || guide.seoTitle }}
        </h1>
        <p class="max-w-2xl text-body leading-relaxed text-[#5C4A3E]">
          {{ guide.intro }}
        </p>
      </div>
      <figure v-if="heroIllustration" class="flex shrink-0 items-center justify-center">
        <img
          :src="heroIllustration"
          :alt="`${guide.cityName}城市插畫`"
          width="420"
          height="315"
          class="w-[92px] select-none object-contain sm:w-[140px]"
        />
      </figure>
    </header>

    <!-- 主工作台 A：含互動 Pass 試算的城市（如釜山） -->
    <div v-if="decisionConfig && hasPassCalculator" class="mt-2">
      <CityDecisionFlow :guide="guide" :config="decisionConfig" :coupons="cityCoupons" />
    </div>

    <!-- 主工作台 B：其他城市（首爾／京阪神／東京／沖繩／四國）共用完全同一套無框底線分頁＋單欄滿寬 -->
    <section v-else class="mt-2 space-y-6" aria-label="交通與票券查詢">
      <div
        class="sticky top-[110px] sm:top-[118px] md:top-[73px] z-20 -mx-5 sm:-mx-8 px-5 sm:px-8 bg-[#FAF8F3]/95 backdrop-blur border-b border-[#DDD3C4]"
      >
        <div class="flex items-center gap-6 overflow-x-auto pt-2 no-scrollbar" role="tablist" aria-label="查詢項目">
          <button
            v-for="tab in guideTabs"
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
            @click="selectGuideTab(tab.id)"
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
      </div>

      <!-- 分頁 1：機場到市區（全 6 城統一共用「選住哪一區 → 左推薦主卡 × 右其他方式比較」） -->
      <div v-if="activeTab === 'airport'">
        <CityAirportDecision
          v-if="decisionConfig"
          :guide="guide"
          :config="decisionConfig"
        />
        <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div
            v-for="opt in guide.airportRoutes"
            :key="opt.name"
            class="doodle-card flex flex-col justify-between gap-3 p-5"
          >
            <div class="space-y-2">
              <div class="flex flex-wrap items-baseline justify-between gap-2 border-b border-dashed border-[#D9CFC0] pb-2.5">
                <h2 class="text-card font-bold text-[#3D2C24]">{{ opt.name }}</h2>
                <span class="font-mono-num text-desc font-bold text-[#4A6B5D]">
                  約 {{ formatDurationZh(opt.durationMinutes) }} · {{ opt.costText }}
                </span>
              </div>
              <p class="text-mini text-[#736862]">發車頻率：{{ opt.frequency }}</p>
              <p class="text-desc leading-relaxed text-[#54473F]">
                <strong class="text-[#3D2C24]">適合對象：</strong>{{ opt.bestFor }}
              </p>
            </div>
            <AdsAffiliateCard
              v-if="opt.affiliate"
              :offer="opt.affiliate"
              :source-page="`guide:${guide.citySlug}`"
            />
          </div>
        </div>
      </div>

      <!-- 分頁 2：交通票券比較 -->
      <div v-else-if="activeTab === 'passes'" class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div
          v-for="pass in guide.passes"
          :key="pass.name"
          class="doodle-card flex flex-col justify-between gap-3 p-5 text-desc"
        >
          <div class="space-y-2">
            <div class="flex flex-wrap items-start justify-between gap-2 border-b border-dashed border-[#D9CFC0] pb-2.5">
              <div class="min-w-0 space-y-0.5">
                <h2 class="text-card font-bold text-[#3D2C24]">{{ pass.name }}</h2>
                <p class="font-mono-num font-bold text-[#B84A27]">{{ pass.priceText }}</p>
              </div>
              <div
                v-if="directTicketLinksFor(pass.name, `guide_${citySlug}`).length > 0"
                class="flex flex-wrap items-center gap-1.5"
              >
                <a
                  v-for="link in directTicketLinksFor(pass.name, `guide_${citySlug}`)"
                  :key="link.provider"
                  :href="link.url"
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  class="btn-line inline-flex h-8 items-center gap-1 px-3 text-mini font-semibold"
                  @click="handlePassClick(`${pass.name}_${link.provider}`)"
                >
                  {{ link.provider }} <ExternalIcon />
                </a>
              </div>
            </div>
            <p class="text-[#54473F]"><strong class="text-[#3D2C24]">涵蓋：</strong>{{ pass.coverage }}</p>
            <p class="text-[#736862]"><strong class="text-[#3D2C24]">適合：</strong>{{ pass.recommendedIf }}</p>
          </div>
        </div>
      </div>

      <!-- 分頁 3：住哪一區 -->
      <div v-else-if="activeTab === 'areas' && guide.areas?.length" class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div
          v-for="area in guide.areas"
          :key="area.name"
          class="doodle-card space-y-1.5 !bg-[#F6F1E7] p-4 sm:p-5"
        >
          <h2 class="text-card font-bold text-[#3D2C24]">{{ area.name }}</h2>
          <p class="text-desc leading-relaxed text-[#5C4A3E]">{{ area.note }}</p>
        </div>
      </div>

      <!-- 分頁 4：購物優惠券 -->
      <div v-else-if="activeTab === 'coupons'" class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div
          v-for="coupon in cityCoupons"
          :key="coupon.id"
          class="doodle-card flex flex-col justify-between gap-3 p-4 sm:p-5"
        >
          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="text-card font-bold text-[#3D2C24]">{{ coupon.store }}</h2>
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
              :href="couponHref(coupon, 'guide_coupon')"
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

    <!-- 全城市共用收尾：常見問題 ＋ 一行式深墨綠導流條 ＋ 看其他城市 -->
    <section id="guide-faq" class="mt-10 border-t border-dashed border-[#D9CFC0] pt-6">
      <h2 class="pb-1 text-section font-black tracking-tight text-[#3D2C24]">
        常見問題
      </h2>
      <div class="divide-y divide-[#DDD3C4]">
        <details
          v-for="faq in guide.faqs"
          :key="faq.question"
          class="group"
        >
          <summary
            class="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 py-2.5 text-card font-semibold text-[#3D2C24]"
          >
            <span>{{ faq.question }}</span>
            <ChevronIcon class="shrink-0 text-[#736862] transition-transform group-open:rotate-180" />
          </summary>
          <p class="pb-3 text-body text-[#736862]">
            {{ faq.answer }}
          </p>
        </details>
      </div>
    </section>

    <div class="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[20px] border-[1.5px] border-[#3D2C24] bg-[#1E4238] px-5 py-4 text-white shadow-[0_3px_0_#3D2C24]">
      <div>
        <p class="text-card font-black">查完交通和票券了？直接把{{ guide.cityName }}排順</p>
        <p class="mt-0.5 text-desc text-[#D9E2DA]">免登入，幫你把順路路線跟每日交通一次算好。</p>
      </div>
      <NuxtLink
        to="/my-trips"
        class="doodle-press inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[#3D2C24] bg-[#FAF7F0] px-5 text-label font-bold text-[#1E4238] shadow-[0_2px_0_#3D2C24]"
      >
        前往我的行程 →
      </NuxtLink>
    </div>

    <!-- 看其他城市 -->
    <section class="mt-10 space-y-3">
      <h2 class="text-section font-black tracking-tight text-[#3D2C24]">看其他城市</h2>
      <div class="flex flex-wrap gap-2">
        <NuxtLink
          v-for="item in CITY_GUIDES.filter(c => c.citySlug !== guide.citySlug)"
          :key="item.citySlug"
          :to="`/guides/${item.citySlug}`"
          class="inline-flex h-10 items-center rounded-full border-[1.5px] border-[#3D2C24] bg-white px-4 text-label font-medium text-[#54473F] transition-colors hover:bg-[#FAF8F3]"
        >
          {{ item.cityName }}交通
        </NuxtLink>
      </div>
    </section>
  </article>
</template>

<style scoped>
/* 跟首頁同一套輕手帳語言：字距、Hero 點點紙底 */
.guide-doodle { letter-spacing: 0.02em; }
.guide-hero {
  background-color: #FAF8F3;
  background-image: radial-gradient(rgba(61, 44, 36, 0.085) 1.1px, transparent 1.1px);
  background-size: 22px 22px;
}
</style>
