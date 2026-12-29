<script setup lang="ts">
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import BusanPassCalculator from '~/components/guides/BusanPassCalculator.vue'
import CityDecisionFlow from '~/components/guides/CityDecisionFlow.vue'
import { cityDecisionConfigFor } from '~/data/cityDecision'
import { CITY_GUIDES, getCityGuideBySlug } from '~/data/guides'
import { formatDurationZh } from '~/utils/routeMath'
import { directTicketLinksFor } from '~/config/affiliates'
import { activeCoupons, couponHref } from '~/data/koreaCoupons'
import { breadcrumbDestinationLabel } from '~/utils/breadcrumbLabel'
import { CITY_ILLUSTRATIONS } from '~/data/cityIllustrations'

const route = useRoute()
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

// 韓國購物優惠券（釜山／首爾指南共用資料，過期的自動隱藏）
const cityCoupons = computed(() =>
  activeCoupons().filter((coupon) => coupon.cities.includes(citySlug.value))
)

// 三步決策模組（有設定才顯示，釜山先上；其他城市加 data/cityDecision.ts 一筆即可）
const decisionConfig = computed(() => cityDecisionConfigFor(citySlug.value))

function handlePassClick(passName: string) {
  trackEvent('click_affiliate', {
    offer_id: passName,
    source_page: `guide:${citySlug.value}`
  })
}

// 釜山頁首用站內城市插畫當主視覺（使用者 2026-12-28 指定不要實體圖）；其他城市維持實景封面
const heroIllustration = computed(() =>
  citySlug.value === 'busan' ? CITY_ILLUSTRATIONS.busan : undefined
)

// 其他城市封面用站內清單同批柔和實景圖，跟輕手帳米白深綠協調（外連高飽和圖會打架）
const GUIDE_COVER_IMAGES: Record<string, string> = {
  busan: '/covers/pool-busan.webp',
  kansai: '/covers/pool-kansai.webp',
  tokyo: '/covers/pool-tokyo.webp',
  seoul: '/covers/pool-seoul.webp',
  okinawa: '/covers/pool-okinawa.webp',
  shikoku: '/covers/pool-shikoku.webp'
}

// 機場膠囊拆小顆：國家一顆、每個機場一顆，長名縮短
const airportPills = computed(() => {
  if (!guide.value) return []
  const airports = guide.value.airportName.split('・').map(name => name.replace('國際機場', '機場').trim())
  return [guide.value.country, ...airports]
})

const activeGuideTab = ref('airport')
const isGuideProgrammaticScroll = ref(false)
let guideScrollLockTimer: ReturnType<typeof setTimeout> | null = null

function jumpToGuideSection(id: string) {
  activeGuideTab.value = id
  if (import.meta.client) {
    isGuideProgrammaticScroll.value = true
    if (guideScrollLockTimer) clearTimeout(guideScrollLockTimer)
    guideScrollLockTimer = setTimeout(() => {
      isGuideProgrammaticScroll.value = false
    }, 650)

    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
}

function updateActiveGuideTabOnScroll() {
  if (!import.meta.client || isGuideProgrammaticScroll.value) return
  const sectionIds = ['airport', 'areas', 'passes', 'coupons', 'guide-faq']

  const nearBottom =
    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 80
  if (nearBottom) {
    activeGuideTab.value = sectionIds[sectionIds.length - 1]
    return
  }

  const offset = 170
  let currentId = sectionIds[0]
  for (const id of sectionIds) {
    const el = document.getElementById(id)
    if (!el) continue
    if (el.getBoundingClientRect().top <= offset) {
      currentId = id
    }
  }
  activeGuideTab.value = currentId
}

onMounted(() => {
  if (!import.meta.client) return
  trackEvent('guide_view', { guide_type: 'city_guide', city: String(route.params.city || '') })
  updateActiveGuideTabOnScroll()
  window.addEventListener('scroll', updateActiveGuideTabOnScroll, { passive: true })
})

onBeforeUnmount(() => {
  if (!import.meta.client) return
  window.removeEventListener('scroll', updateActiveGuideTabOnScroll)
  if (guideScrollLockTimer) clearTimeout(guideScrollLockTimer)
})
</script>

<template>
  <article v-if="guide" class="guide-doodle mx-auto max-w-6xl px-5 pb-24 pt-6 sm:px-8 sm:pt-9">
    <!-- 頂部麵包屑與城市切換 -->
    <div class="flex flex-wrap items-center justify-between gap-4 mb-6">
      <nav aria-label="麵包屑" class="font-mono-num text-mini tracking-[0.08em] text-[#736862] flex min-w-0 max-w-full flex-nowrap items-center gap-2 overflow-hidden whitespace-nowrap">
        <NuxtLink to="/" class="shrink-0 hover:text-[#3D2C24]">首頁</NuxtLink>
        <span class="shrink-0" aria-hidden="true">/</span>
        <NuxtLink to="/guides" class="shrink-0 hover:text-[#3D2C24] transition-colors">交通票券</NuxtLink>
        <span class="shrink-0" aria-hidden="true">/</span>
        <span class="min-w-0 truncate text-[#3D2C24]" :title="guide.cityName">{{ breadcrumbDestinationLabel(guide.cityName) }}</span>
      </nav>

    </div>

    <!-- 標題區塊：釜山用城市插畫主視覺（左文右圖），其他城市實景封面 -->
    <header
      class="guide-hero -mx-5 px-5 pt-2 sm:-mx-8 sm:px-8"
      :class="heroIllustration ? 'grid grid-cols-[1fr_auto] items-center gap-4 pb-5 sm:grid-cols-[1.3fr_0.7fr] sm:gap-6 sm:pb-8' : 'space-y-6 pb-8'"
    >
      <div class="space-y-3">
        <p v-if="!heroIllustration" class="flex flex-wrap gap-1.5">
          <span
            v-for="pill in airportPills"
            :key="pill"
            class="inline-flex rounded-full bg-[#DCEFE0] px-2.5 py-1 font-mono-num text-label font-bold text-[#2E5244]"
          >{{ pill }}</span>
        </p>
        <h1 class="max-w-4xl text-[26px] font-black leading-[1.3] tracking-tight text-[#3D2C24] sm:text-[36px]">
          {{ guide.displayTitle || guide.seoTitle }}
        </h1>
        <p class="max-w-3xl text-body leading-relaxed text-[#5C4A3E]">
          {{ guide.intro }}
        </p>
      </div>
      <!-- 去背 Q 版城市插畫直接呈現，不包外框 -->
      <figure
        v-if="heroIllustration"
        class="flex items-center justify-center"
      >
        <img
          :src="heroIllustration"
          :alt="`${guide.cityName}城市插畫`"
          width="420"
          height="315"
          class="w-[96px] sm:w-[148px] object-contain select-none"
        />
      </figure>
      <figure v-else class="overflow-hidden rounded-[24px] border-[1.5px] border-[#3D2C24] bg-[#EDE6DA] shadow-[0_3px_0_#3D2C24]">
        <div class="aspect-[16/10] w-full overflow-hidden sm:aspect-[21/9]">
          <img
            :src="GUIDE_COVER_IMAGES[guide.cityId] || GUIDE_COVER_IMAGES.kansai"
            :alt="`${guide.cityName}機場交通與票券比較封面`"
            class="h-full w-full object-cover saturate-[0.82] sepia-[0.12]"
          />
        </div>
      </figure>
    </header>

    <!-- 主工作台（如釜山）：單欄滿寬、三個平行獨立分頁，不再重複列下方備查與孤單側邊欄 -->
    <template v-if="decisionConfig">
      <div class="mt-2">
        <CityDecisionFlow :guide="guide" :config="decisionConfig" :coupons="cityCoupons" />
      </div>

      <!-- 頁尾精簡收尾：常見問題 ＋ 一行式深墨綠排行程導流條 -->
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
    </template>

    <!-- 首屏下方廣告（無獨立工作台的城市維持原完整閱讀版） -->
    <template v-else>
      <div class="my-8">
        <AdsAdSlot
          variant="hero-below"
          slot-label="指南頁首屏下方橫幅廣告"
        />
      </div>

    <!-- 吸頂式快速跳轉頁籤列：已有上方三步決策卡的城市不重複放第二條頁籤列，避免上下動線打架 -->
    <nav
      v-if="!decisionConfig"
      aria-label="交通指南快速跳轉"
      class="sticky top-[108px] z-20 -mx-5 mb-9 border-y-[1.5px] border-[#3D2C24] bg-[#FAF8F3] px-5 sm:-mx-8 sm:px-8 md:top-[72px]"
    >
      <div class="-mx-5 flex items-center gap-2 overflow-x-auto px-5 py-2.5 text-label no-scrollbar sm:-mx-8 sm:px-8">
        <button
          v-for="tab in [
            { id: 'airport', label: '機場交通' },
            ...(guide.areas?.length ? [{ id: 'areas', label: '住哪一區' }] : []),
            { id: 'passes', label: '票券' },
            ...(cityCoupons.length ? [{ id: 'coupons', label: '優惠' }] : []),
            { id: 'guide-faq', label: 'FAQ' }
          ]"
          :key="tab.id"
          type="button"
          class="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full border-[1.5px] px-3.5 transition-colors"
          :class="
            activeGuideTab === tab.id
              ? 'border-[#5E806C] bg-[#DCEFE0] font-bold text-[#3D2C24]'
              : 'border-transparent font-medium text-[#736862] hover:text-[#3D2C24]'
          "
          @click="jumpToGuideSection(tab.id)"
        >
          {{ tab.label }}
        </button>
      </div>
    </nav>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div class="lg:col-span-8" :class="decisionConfig ? 'space-y-8' : 'space-y-12'">
        <div :class="decisionConfig ? 'space-y-3' : 'space-y-12'">
          <div v-if="decisionConfig" class="space-y-0.5">
            <h2 class="text-section font-bold text-[#3D2C24]">完整交通與票券備查</h2>
            <p class="text-desc text-[#736862]">想看全部路線、票券價格或優惠券明細，點下面任一項展開。</p>
          </div>

          <div :class="decisionConfig ? 'divide-y divide-[#EDE6DA] overflow-hidden rounded-[20px] border-[1.5px] border-[#3D2C24] bg-white shadow-[0_3px_0_#3D2C24]' : 'space-y-12'">
            <!-- 機場進城方式 -->
            <component
              :is="decisionConfig ? 'details' : 'section'"
              id="airport"
              class="group scroll-mt-40 md:scroll-mt-28"
              :class="decisionConfig ? '' : 'space-y-5'"
            >
              <summary
                :class="decisionConfig ? 'flex min-h-[54px] cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAF8F3]' : ''"
              >
                <h2 :class="decisionConfig ? 'text-card font-bold text-[#3D2C24]' : 'text-section font-black tracking-tight text-[#3D2C24]'">機場到市區</h2>
                <span v-if="decisionConfig" class="inline-flex shrink-0 items-center gap-1.5 text-label font-semibold text-[#4A6B5D]">
                  共 {{ guide.airportRoutes.length }} 種方式
                  <ChevronIcon class="text-[#736862] transition-transform group-open:rotate-180" />
                </span>
              </summary>

              <div class="space-y-3" :class="decisionConfig ? 'border-t border-[#EDE6DA] bg-[#FAF8F3]/70 p-4 sm:p-5' : ''">
                <div
                  v-for="opt in guide.airportRoutes"
                  :key="opt.name"
                  class="space-y-2.5 rounded-[16px] border border-[#E5DDD0] bg-white p-4 sm:p-5"
                >
                  <div class="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EDE6DA] pb-2.5">
                    <h3 class="text-card font-bold text-[#3D2C24]">{{ opt.name }}</h3>
                    <span class="font-mono-num text-desc font-semibold text-[#4A6B5D]">
                      約 {{ formatDurationZh(opt.durationMinutes) }} · {{ opt.costText }}
                    </span>
                  </div>
                  <p class="text-desc text-[#736862]">發車頻率：{{ opt.frequency }}</p>
                  <p class="text-body text-[#54473F]">
                    <strong class="text-[#3D2C24]">適合對象：</strong>{{ opt.bestFor }}
                  </p>

                  <AdsAffiliateCard
                    v-if="opt.affiliate"
                    :offer="opt.affiliate"
                    :source-page="`guide:${guide.citySlug}`"
                  />
                </div>
              </div>
            </component>

            <!-- 住哪一區：區域簡介（有資料才顯示） -->
            <component
              :is="decisionConfig ? 'details' : 'section'"
              v-if="guide.areas?.length"
              id="areas"
              class="group scroll-mt-40 md:scroll-mt-28"
              :class="decisionConfig ? '' : 'space-y-4'"
            >
              <summary
                :class="decisionConfig ? 'flex min-h-[54px] cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAF8F3]' : ''"
              >
                <h2 :class="decisionConfig ? 'text-card font-bold text-[#3D2C24]' : 'text-section font-black tracking-tight text-[#3D2C24]'">住哪一區</h2>
                <span v-if="decisionConfig" class="inline-flex shrink-0 items-center gap-1.5 text-label font-semibold text-[#4A6B5D]">
                  共 {{ guide.areas.length }} 區
                  <ChevronIcon class="text-[#736862] transition-transform group-open:rotate-180" />
                </span>
              </summary>
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2" :class="decisionConfig ? 'border-t border-[#EDE6DA] bg-[#FAF8F3]/70 p-4 sm:p-5' : ''">
                <div
                  v-for="area in guide.areas"
                  :key="area.name"
                  class="space-y-1.5 rounded-[16px] border border-[#E5DDD0] bg-[#F6F1E7] p-4"
                >
                  <h3 class="text-card font-semibold text-[#3D2C24]">{{ area.name }}</h3>
                  <p class="text-desc text-[#736862]">{{ area.note }}</p>
                </div>
              </div>
            </component>

            <!-- 交通卡比較（全裝置統一乾淨卡片，避免窄欄硬塞 5 欄表格把文字壓成直排破版） -->
            <component
              :is="decisionConfig ? 'details' : 'section'"
              id="passes"
              class="group scroll-mt-40 md:scroll-mt-28"
              :class="decisionConfig ? '' : 'space-y-4'"
            >
              <summary
                :class="decisionConfig ? 'flex min-h-[54px] cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAF8F3]' : ''"
              >
                <h2 :class="decisionConfig ? 'text-card font-bold text-[#3D2C24]' : 'text-section font-black tracking-tight text-[#3D2C24]'">票券比一比</h2>
                <span v-if="decisionConfig" class="inline-flex shrink-0 items-center gap-1.5 text-label font-semibold text-[#4A6B5D]">
                  共 {{ guide.passes.length }} 張票券
                  <ChevronIcon class="text-[#736862] transition-transform group-open:rotate-180" />
                </span>
              </summary>

              <div class="space-y-3" :class="decisionConfig ? 'border-t border-[#EDE6DA] bg-[#FAF8F3]/70 p-4 sm:p-5' : ''">
                <!-- 已有三步決策模組的城市，試算在模組 STEP 2，這裡不重複放 -->
                <BusanPassCalculator v-if="citySlug === 'busan' && !decisionConfig" />

                <div
                  v-for="pass in guide.passes"
                  :key="pass.name"
                  class="space-y-2 rounded-[16px] border border-[#E5DDD0] bg-white p-4 text-desc"
                >
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <div class="min-w-0 space-y-0.5">
                      <h3 class="text-card font-bold text-[#3D2C24]">{{ pass.name }}</h3>
                      <p class="font-mono-num font-semibold text-[#B84A27]">{{ pass.priceText }}</p>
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
            </component>

            <!-- 購物優惠券：韓國觀光客優惠，過期自動隱藏 -->
            <component
              :is="decisionConfig ? 'details' : 'section'"
              v-if="cityCoupons.length > 0"
              id="coupons"
              class="group scroll-mt-40 md:scroll-mt-28"
              :class="decisionConfig ? '' : 'space-y-4'"
            >
              <summary
                :class="decisionConfig ? 'flex min-h-[54px] cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAF8F3]' : ''"
              >
                <h2 :class="decisionConfig ? 'text-card font-bold text-[#3D2C24]' : 'text-section font-black tracking-tight text-[#3D2C24]'">優惠券</h2>
                <span v-if="decisionConfig" class="inline-flex shrink-0 items-center gap-1.5 text-label font-semibold text-[#4A6B5D]">
                  共 {{ cityCoupons.length }} 張
                  <ChevronIcon class="text-[#736862] transition-transform group-open:rotate-180" />
                </span>
              </summary>
              <div class="space-y-3" :class="decisionConfig ? 'border-t border-[#EDE6DA] bg-[#FAF8F3]/70 p-4 sm:p-5' : ''">
                <div
                  v-for="coupon in cityCoupons"
                  :key="coupon.id"
                  class="space-y-2 rounded-[16px] border border-[#E5DDD0] bg-white p-4 text-desc"
                >
                  <h3 class="flex flex-wrap items-center gap-2 text-card font-semibold text-[#3D2C24]">
                    {{ coupon.store }}
                    <span class="rounded-full bg-[#F5E6C4] px-2 py-0.5 text-mini font-bold text-[#54473F]">
                      {{ coupon.label || '優惠券' }}
                    </span>
                  </h3>
                  <p class="text-body text-[#54473F]">{{ coupon.benefit }}</p>
                  <p class="text-[#736862]"><strong>怎麼用：</strong>{{ coupon.howToUse }}</p>
                  <p v-if="coupon.note" class="text-[#736862]">{{ coupon.note }}</p>
                  <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span class="font-mono-num text-mini text-[#736862]">
                      <template v-if="coupon.expiresAt">
                        有效期限至 {{ coupon.expiresAt.replaceAll('-', '/') }}
                      </template>
                      <template v-else>長期制度，以官方頁面為準</template>
                    </span>
                    <a
                      :href="couponHref(coupon, 'guide_coupon')"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="btn-ink doodle-press inline-flex h-8 items-center gap-1 px-3.5 text-mini font-bold"
                    >
                      {{ coupon.ctaText || '看優惠券' }} <ExternalIcon />
                    </a>
                  </div>
                </div>
              </div>
            </component>
          </div>
        </div>

        <!-- 常見問題：預設收合，只佔一行，點了才展開答案 -->
        <section id="guide-faq" class="scroll-mt-40 md:scroll-mt-28">
          <h2 class="pb-1 text-section font-black tracking-tight text-[#3D2C24]">
            常見問題
          </h2>
          <div class="divide-y divide-[#DDD3C4]">
            <details
              v-for="faq in (decisionConfig ? guide.faqs.slice(3) : guide.faqs)"
              :key="faq.question"
              class="group"
            >
              <summary
                class="cursor-pointer min-h-[44px] py-2 font-semibold text-card text-[#3D2C24] flex items-center justify-between gap-3 list-none"
              >
                <span>{{ faq.question }}</span>
                <ChevronIcon class="shrink-0 text-[#736862] group-open:rotate-180" />
              </summary>
              <p class="pb-3 text-body text-[#736862]">
                {{ faq.answer }}
              </p>
            </details>
          </div>
        </section>
      </div>

      <!-- 右側固定邊欄 -->
      <aside class="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
        <AdsAdSlot
          variant="sticky-sidebar"
          slot-label="指南頁固定側邊欄 300×250"
        />

        <div class="space-y-3 rounded-[24px] border-[1.5px] border-[#3D2C24] bg-[#1E4238] p-6 text-white shadow-[0_4px_0_#3D2C24]">
          <h3 class="text-card font-black">
            排成你的行程
          </h3>
          <p class="text-desc leading-relaxed text-[#D9E2DA]">
            免登入，順路排好每天動線。
          </p>
          <NuxtLink
            to="/my-trips"
            class="doodle-press flex h-11 items-center justify-center rounded-full bg-[#FAF7F0] px-5 text-label font-bold text-[#1E4238]"
          >
            前往我的行程 →
          </NuxtLink>
        </div>
      </aside>
    </div>
    </template>

    <!-- 看其他城市：切換放頁底，不在標題上方搶戲 -->
    <section class="mt-14 space-y-3">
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
