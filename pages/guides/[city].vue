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

const GUIDE_COVER_IMAGES: Record<string, string> = {
  busan: 'https://commons.wikimedia.org/wiki/Special:FilePath/Gamcheon_Culture_Village.jpg?width=1200',
  kansai: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80',
  tokyo: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=1200&q=80',
  seoul: 'https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=1200&q=80',
  okinawa: 'https://commons.wikimedia.org/wiki/Special:FilePath/Naha_Okinawa_Japan_Shuri-Castle-01.jpg?width=1200',
  shikoku: 'https://commons.wikimedia.org/wiki/Special:FilePath/Dogo-onsen_Honkan.jpg?width=1200'
}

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
        <NuxtLink to="/guides" class="shrink-0 hover:text-[#3D2C24] transition-colors">城市攻略</NuxtLink>
        <span class="shrink-0" aria-hidden="true">/</span>
        <span class="min-w-0 truncate text-[#3D2C24]" :title="guide.cityName">{{ breadcrumbDestinationLabel(guide.cityName) }}</span>
      </nav>

      <div class="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:px-0">
        <NuxtLink
          v-for="item in CITY_GUIDES"
          :key="item.citySlug"
          :to="`/guides/${item.citySlug}`"
          class="inline-flex h-9 shrink-0 items-center rounded-full border-[1.5px] px-3.5 text-label transition-colors"
          :class="
            item.citySlug === guide.citySlug
              ? 'border-[#3D2C24] bg-[#233034] font-bold text-[#FAF8F3] shadow-[0_2px_0_#3D2C24]'
              : 'border-[#3D2C24] bg-white font-medium text-[#54473F] hover:bg-[#FAF8F3]'
          "
        >
          {{ item.cityName }}
        </NuxtLink>
      </div>
    </div>

    <!-- 標題區塊 ＋ 實景封面大圖 -->
    <header class="guide-hero -mx-5 space-y-6 px-5 pb-8 pt-2 sm:-mx-8 sm:px-8">
      <div class="space-y-3">
        <p class="inline-flex rounded-full bg-[#DCEFE0] px-3 py-1 font-mono-num text-label font-bold text-[#2E5244]">
          {{ guide.country }} · {{ guide.airportName }}
        </p>
        <h1 class="max-w-4xl text-[32px] font-black leading-[1.2] tracking-tight text-[#3D2C24] sm:text-[44px]">
          {{ guide.seoTitle }}
        </h1>
        <p class="max-w-3xl text-body leading-relaxed text-[#5C4A3E]">
          {{ guide.intro }}
        </p>
      </div>
      <figure class="overflow-hidden rounded-[24px] border-[1.5px] border-[#3D2C24] bg-[#EDE6DA] shadow-[0_3px_0_#3D2C24]">
        <div class="aspect-[16/10] w-full overflow-hidden sm:aspect-[21/9]">
          <img
            :src="GUIDE_COVER_IMAGES[guide.cityId] || GUIDE_COVER_IMAGES.kansai"
            :alt="`${guide.cityName}機場交通與票券比較封面`"
            class="h-full w-full object-cover"
          />
        </div>
      </figure>
    </header>

    <!-- 三步決策：住哪區→Pass 試算→優惠 FAQ→排進行程 -->
    <div v-if="decisionConfig" class="my-8">
      <CityDecisionFlow :guide="guide" :config="decisionConfig" :coupons="cityCoupons" />
    </div>

    <!-- 首屏下方廣告 -->
    <div class="my-8">
      <AdsAdSlot
        variant="hero-below"
        slot-label="指南頁首屏下方橫幅廣告"
      />
    </div>

    <!-- 吸頂式快速跳轉頁籤列 -->
    <nav
      aria-label="交通指南快速跳轉"
      class="sticky top-[108px] z-20 -mx-5 mb-9 border-y-[1.5px] border-[#3D2C24] bg-[#FAF8F3] px-5 sm:-mx-8 sm:px-8 md:top-[72px]"
    >
      <div class="-mx-5 flex items-center gap-2 overflow-x-auto px-5 py-2.5 text-label no-scrollbar sm:-mx-8 sm:px-8">
        <span class="text-mini tracking-wider text-[#A89C90] shrink-0">
          快速跳轉
        </span>
        <button
          v-for="tab in [
            { id: 'airport', label: '機場到市區' },
            ...(guide.areas?.length ? [{ id: 'areas', label: '住哪一區' }] : []),
            { id: 'passes', label: '交通票券比較' },
            ...(cityCoupons.length ? [{ id: 'coupons', label: '購物優惠券' }] : []),
            { id: 'guide-faq', label: '常見問題' }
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

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
      <div class="lg:col-span-8 space-y-10">
        <!-- 機場進城方式 ＋ 路線示意圖 -->
        <section id="airport" class="space-y-5 scroll-mt-40 md:scroll-mt-28">
          <h2 class="text-section font-black tracking-tight text-[#3D2C24]">
            {{ guide.airportName }} 至市區交通方式
          </h2>

          <!-- 每種方式一張卡；之前上面還有一份「方式一覽」列表，跟下面卡片內容重複，拿掉 -->
          <div class="space-y-4">
            <div
              v-for="opt in guide.airportRoutes"
              :key="opt.name"
              class="space-y-3 rounded-[20px] bg-white p-4 shadow-[0_1px_4px_rgba(61,44,36,0.08)] sm:p-6"
            >
              <div class="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EDE6DA] pb-3">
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
        </section>

        <!-- 住哪一區：區域簡介（有資料才顯示） -->
        <section
          v-if="guide.areas?.length"
          id="areas"
          class="space-y-4 scroll-mt-40 md:scroll-mt-28"
        >
          <h2 class="text-section font-black tracking-tight text-[#3D2C24]">住哪一區比較順路</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              v-for="area in guide.areas"
              :key="area.name"
              class="space-y-1.5 rounded-[20px] bg-[#F6F1E7] p-4"
            >
              <h3 class="text-card font-semibold text-[#3D2C24]">{{ area.name }}</h3>
              <p class="text-desc text-[#736862]">{{ area.note }}</p>
            </div>
          </div>
        </section>

        <!-- 交通卡比較（手機版圓角卡片零橫向捲動；電腦版完整比較表） -->
        <section id="passes" class="space-y-4 scroll-mt-40 md:scroll-mt-28">
          <h2 class="text-section font-black tracking-tight text-[#3D2C24]">交通卡與周遊券比較</h2>

          <!-- 已有三步決策模組的城市，試算在模組 STEP 2，這裡不重複放 -->
          <BusanPassCalculator v-if="citySlug === 'busan' && !decisionConfig" />

          <!-- 手機版卡片視圖 -->
          <div class="space-y-3 md:hidden">
            <div
              v-for="pass in guide.passes"
              :key="`m-pass-${pass.name}`"
              class="space-y-2 rounded-[20px] bg-white p-4 text-desc shadow-[0_1px_4px_rgba(61,44,36,0.08)]"
            >
              <div class="space-y-0.5">
                <h3 class="text-card font-semibold text-[#3D2C24]">{{ pass.name }}</h3>
                <p class="font-mono-num text-[#4A6B5D] font-semibold">{{ pass.priceText }}</p>
              </div>
              <p class="text-[#54473F]"><strong>涵蓋：</strong>{{ pass.coverage }}</p>
              <p class="text-[#736862]"><strong>適合：</strong>{{ pass.recommendedIf }}</p>
              <div
                v-if="directTicketLinksFor(pass.name, `guide_${citySlug}`).length > 0"
                class="flex flex-wrap items-center gap-2 pt-1"
              >
                <a
                  v-for="link in directTicketLinksFor(pass.name, `guide_${citySlug}`)"
                  :key="link.provider"
                  :href="link.url"
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  class="btn btn-pill inline-flex items-center gap-1 btn-sm btn-h-sm"
                  @click="handlePassClick(`${pass.name}_${link.provider}`)"
                >
                  {{ link.provider }} <ExternalIcon />
                </a>
              </div>
            </div>
          </div>

          <!-- 桌面版表格視圖 -->
          <div class="hidden md:block overflow-x-auto">
            <table class="w-full text-left border-collapse text-desc">
              <thead>
                <tr class="border-b border-[#3D2C24] text-mini uppercase tracking-wider text-[#736862]">
                  <th class="py-3 pr-4 font-semibold">票券</th>
                  <th class="py-3 pr-4 font-semibold">參考售價</th>
                  <th class="py-3 pr-4 font-semibold">涵蓋範圍</th>
                  <th class="py-3 pr-4 font-semibold">適合對象</th>
                  <th class="py-3 font-semibold text-right">連結</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#DDD3C4]">
                <tr v-for="pass in guide.passes" :key="pass.name">
                  <td class="py-4 pr-4 font-semibold text-[#3D2C24] whitespace-nowrap">{{ pass.name }}</td>
                  <td class="py-4 pr-4 font-mono-num text-[#B84A27] font-semibold whitespace-nowrap">{{ pass.priceText }}</td>
                  <td class="py-4 pr-4 text-[#54473F]">{{ pass.coverage }}</td>
                  <td class="py-4 pr-4 text-[#736862]">{{ pass.recommendedIf }}</td>
                  <td class="py-4 text-right whitespace-nowrap">
                    <div
                      v-if="directTicketLinksFor(pass.name, `guide_${citySlug}`).length > 0"
                      class="inline-flex items-center gap-1.5"
                    >
                      <a
                        v-for="link in directTicketLinksFor(pass.name, `guide_${citySlug}`)"
                        :key="link.provider"
                        :href="link.url"
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        class="btn btn-pill inline-flex font-medium btn-sm btn-h-sm"
                        @click="handlePassClick(`${pass.name}_${link.provider}`)"
                      >
                        {{ link.provider }} <ExternalIcon />
                      </a>
                    </div>
                    <span v-else class="text-[#736862]">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- 購物優惠券：韓國觀光客優惠，過期自動隱藏 -->
        <section
          v-if="cityCoupons.length > 0"
          id="coupons"
          class="space-y-4 scroll-mt-40 md:scroll-mt-28"
        >
          <h2 class="text-section font-black tracking-tight text-[#3D2C24]">購物優惠券與退稅</h2>
          <div class="space-y-3">
            <div
              v-for="coupon in cityCoupons"
              :key="coupon.id"
              class="space-y-2 rounded-[20px] bg-white p-4 text-desc shadow-[0_1px_4px_rgba(61,44,36,0.08)]"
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
                  class="btn btn-brand btn-pill inline-flex items-center gap-1 btn-sm btn-h-sm"
                >
                  {{ coupon.ctaText || '看優惠券' }} <ExternalIcon />
                </a>
              </div>
            </div>
          </div>
        </section>

        <!-- 常見問題：預設收合，只佔一行，點了才展開答案 -->
        <section id="guide-faq" class="scroll-mt-40 md:scroll-mt-28">
          <h2 class="pb-1 text-section font-black tracking-tight text-[#3D2C24]">
            交通常見問題
          </h2>
          <div class="divide-y divide-[#DDD3C4]">
            <details
              v-for="faq in guide.faqs"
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

        <div class="space-y-3 rounded-[28px] bg-[#1E4238] p-6 text-white">
          <h3 class="text-card font-black">
            把查好的景點排進每日動線
          </h3>
          <p class="text-desc leading-relaxed text-[#D9E2DA]">
            免登入直接開啟我的行程，自由拖曳調整順序並檢視是否繞路。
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
