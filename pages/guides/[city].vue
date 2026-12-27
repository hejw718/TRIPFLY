<script setup lang="ts">
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import { CITY_GUIDES, getCityGuideBySlug } from '~/data/guides'
import { getPlaceById, getPlacesByCity } from '~/data/places'
import { estimateTravelMinutes, formatDurationZh } from '~/utils/routeMath'
import { directTicketLinksFor } from '~/config/affiliates'
import { activeCoupons, couponHref } from '~/data/koreaCoupons'
import { breadcrumbDestinationLabel } from '~/utils/breadcrumbLabel'
import { estimatorPlaces, mapsDirectionsUrl, suggestedRoute } from '~/utils/guideEstimator'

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

// 試算下拉只留景點與交通樞紐，餐廳小店拿掉（六城同一元件）
const cityPlaces = computed(() => (guide.value ? estimatorPlaces(getPlacesByCity(guide.value.cityId)) : []))
const fromId = ref(cityPlaces.value[0]?.id || '')
const toId = ref(cityPlaces.value[1]?.id || '')

watch(cityPlaces, (list) => {
  if (list.length >= 2) {
    fromId.value = list[0].id
    toId.value = list[1].id
  }
})

const routeCalcResult = computed(() => {
  const from = getPlaceById(fromId.value)
  const to = getPlaceById(toId.value)
  if (!from || !to || from.id === to.id) return null

  const preset = guide.value?.quickPairs.find(
    (p) =>
      (p.fromPlaceId === from.id && p.toPlaceId === to.id) ||
      (p.fromPlaceId === to.id && p.toPlaceId === from.id)
  )

  const transit = estimateTravelMinutes(from, to, 'transit')
  const car = estimateTravelMinutes(from, to, 'car')

  return { from, to, preset, transit, car, suggested: suggestedRoute(preset, transit), mapsUrl: mapsDirectionsUrl(from, to) }
})

// 即時路線 API：韓國大眾運輸 ODsay、計程車 Kakao，其他地區 Google Routes；
// 都沒設定/失敗時退回 OSRM 真實道路距離＋估算，並標示估算。結果快取在本頁。
interface LiveRoute { minutes: number; distanceKm: number; summaryLabel?: string; provider?: string }
const liveTransit = ref<LiveRoute | null>(null)
const liveCar = ref<LiveRoute | null>(null)
const liveLoading = ref(false)
const liveCache = new Map<string, { transit: LiveRoute | null; car: LiveRoute | null }>()

watch([fromId, toId], async ([f, t]) => {
  liveTransit.value = null
  liveCar.value = null
  const from = getPlaceById(f)
  const to = getPlaceById(t)
  if (!from || !to || from.id === to.id || !import.meta.client) return
  const cacheKey = `${from.id}->${to.id}`
  const cached = liveCache.get(cacheKey)
  if (cached) {
    liveTransit.value = cached.transit
    liveCar.value = cached.car
    return
  }
  liveLoading.value = true
  const segment = { key: 'calc', fromLat: from.lat, fromLng: from.lng, toLat: to.lat, toLng: to.lng }
  try {
    const [transitRes, carRes] = await Promise.all([
      $fetch<any>('/api/transit-route', { method: 'POST', body: { mode: 'transit', segments: [segment] } }).catch(() => null),
      $fetch<any>('/api/transit-route', { method: 'POST', body: { mode: 'car', segments: [segment] } }).catch(() => null),
    ])
    let transit: LiveRoute | null = transitRes?.results?.calc || null
    let car: LiveRoute | null = carRes?.results?.calc || null
    if (!car) {
      // OSRM 免金鑰真實道路：距離與車程（無即時路況）
      const osrm = await $fetch<any>('/api/route-geometry', {
        query: { points: `${from.lat},${from.lng}|${to.lat},${to.lng}` },
      }).catch(() => null)
      if (osrm?.ok && osrm.durationMinutes) {
        car = { minutes: osrm.durationMinutes, distanceKm: osrm.distanceKm, provider: 'osrm' }
      }
    }
    if (fromId.value === f && toId.value === t) {
      liveTransit.value = transit
      liveCar.value = car
      liveCache.set(cacheKey, { transit, car })
    }
  } finally {
    liveLoading.value = false
  }
}, { immediate: true })

// 韓國購物優惠券（釜山／首爾指南共用資料，過期的自動隱藏）
const cityCoupons = computed(() =>
  activeCoupons().filter((coupon) => coupon.cities.includes(citySlug.value))
)

function handlePassClick(passName: string) {
  trackEvent('click_affiliate', {
    offer_id: passName,
    source_page: `guide:${citySlug.value}`
  })
}

function swapCalcPoints() {
  const prevFrom = fromId.value
  fromId.value = toId.value
  toId.value = prevFrom
}

const GUIDE_COVER_IMAGES: Record<string, string> = {
  busan: 'https://commons.wikimedia.org/wiki/Special:FilePath/Gamcheon_Culture_Village.jpg?width=1200',
  kansai: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80',
  tokyo: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=1200&q=80',
  seoul: 'https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=1200&q=80',
  okinawa: 'https://commons.wikimedia.org/wiki/Special:FilePath/Naha_Okinawa_Japan_Shuri-Castle-01.jpg?width=1200',
  shikoku: 'https://commons.wikimedia.org/wiki/Special:FilePath/Dogo-onsen_Honkan.jpg?width=1200'
}

const activeGuideTab = ref('estimator')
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
  const sectionIds = ['estimator', 'airport', 'areas', 'passes', 'coupons', 'guide-faq']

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
  <article v-if="guide" class="max-w-6xl mx-auto px-5 sm:px-8 pt-8 pb-12">
    <!-- 頂部麵包屑與城市切換 -->
    <div class="flex flex-wrap items-center justify-between gap-4 mb-6">
      <nav aria-label="麵包屑" class="font-mono-num text-mini tracking-[0.08em] text-[#566C7C] flex min-w-0 max-w-full flex-nowrap items-center gap-2 overflow-hidden whitespace-nowrap">
        <NuxtLink to="/" class="shrink-0 hover:text-[#1E3240]">首頁</NuxtLink>
        <span class="shrink-0" aria-hidden="true">/</span>
        <NuxtLink to="/guides" class="shrink-0 hover:text-[#1E3240] transition-colors">城市攻略</NuxtLink>
        <span class="shrink-0" aria-hidden="true">/</span>
        <span class="min-w-0 truncate text-[#1E3240]" :title="guide.cityName">{{ breadcrumbDestinationLabel(guide.cityName) }}</span>
      </nav>

      <div class="flex gap-2">
        <NuxtLink
          v-for="item in CITY_GUIDES"
          :key="item.citySlug"
          :to="`/guides/${item.citySlug}`"
          class="px-3 border transition-colors btn-h-sm"
          :class="
            item.citySlug === guide.citySlug
              ? 'bg-[#1E3240] text-[#F4F7F9] border-[#1E3240]'
              : 'bg-white text-[#566C7C] border-[#D7E1E8] hover:border-[#1E3240]'
          "
        >
          {{ item.cityName }}
        </NuxtLink>
      </div>
    </div>

    <!-- 標題區塊 ＋ 實景封面大圖 -->
    <header class="border-b border-[#D7E1E8] pb-7 space-y-5">
      <div class="space-y-3">
        <p class="font-mono-num text-label font-semibold text-[#4A6B5D] tracking-wider">
          {{ guide.country }} · {{ guide.airportName }}
        </p>
        <h1 class="font-editorial text-page font-bold text-[#1E3240] max-w-4xl">
          {{ guide.seoTitle }}
        </h1>
        <p class="text-body text-[#566C7C] max-w-3xl">
          {{ guide.intro }}
        </p>
      </div>
      <figure class="rounded-2xl overflow-hidden border border-[#D7E1E8] bg-[#E6EEF3]">
        <div class="aspect-[21/9] w-full overflow-hidden">
          <img
            :src="GUIDE_COVER_IMAGES[guide.cityId] || GUIDE_COVER_IMAGES.kansai"
            :alt="`${guide.cityName}機場交通與票券比較封面`"
            class="h-full w-full object-cover"
          />
        </div>
      </figure>
    </header>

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
      class="sticky top-[97px] sm:top-[105px] md:top-[72px] z-20 -mx-5 sm:-mx-8 px-5 sm:px-8 mb-8 bg-[#F4F7F9]/95 backdrop-blur border-y border-[#D7E1E8]"
    >
      <div class="flex items-center gap-5 overflow-x-auto py-3 text-label">
        <span class="text-mini tracking-wider text-[#8FA4B3] shrink-0">
          快速跳轉
        </span>
        <button
          v-for="tab in [
            { id: 'estimator', label: '路線時間試算' },
            { id: 'airport', label: '機場到市區' },
            ...(guide.areas?.length ? [{ id: 'areas', label: '住哪一區' }] : []),
            { id: 'passes', label: '交通票券比較' },
            ...(cityCoupons.length ? [{ id: 'coupons', label: '購物優惠券' }] : []),
            { id: 'guide-faq', label: '常見問題' }
          ]"
          :key="tab.id"
          type="button"
          class="whitespace-nowrap pb-0.5 border-b-2 transition-colors"
          :class="
            activeGuideTab === tab.id
              ? 'border-[#4A6B5D] text-[#1E3240] font-semibold'
              : 'border-transparent text-[#566C7C] hover:text-[#1E3240]'
          "
          @click="jumpToGuideSection(tab.id)"
        >
          {{ tab.label }}
        </button>
      </div>
    </nav>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
      <div class="lg:col-span-8 space-y-10">
        <!-- 路線計算小工具 -->
        <section id="estimator" class="paper-panel p-4 sm:p-7 space-y-5 scroll-mt-32">
          <div class="border-b border-[#D7E1E8] pb-3.5 flex items-center justify-between gap-3">
            <div class="min-w-0 flex-1">
              <h2 class="font-editorial text-section font-bold text-[#1E3240] mt-1 leading-snug break-words">
                {{ guide.cityName }}移動時間試算
              </h2>
            </div>
            <button
              type="button"
              class="shrink-0 whitespace-nowrap rounded-full border border-[#D7E1E8] bg-[#F4F7F9] hover:border-[#1E3240] text-[#1E3240] px-3 transition-colors btn-h-sm"
              @click="swapCalcPoints"
            >
              ⇄ 互換起訖
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="calc-from" class="block text-label text-[#566C7C] mb-1.5">
                出發點
              </label>
              <span class="relative block">
                <select
                  id="calc-from"
                  v-model="fromId"
                  class="text-body input w-full appearance-none pr-8"
                >
                  <option v-for="place in cityPlaces" :key="`from-${place.id}`" :value="place.id">
                    {{ place.name }}
                  </option>
                </select>
                <ChevronIcon class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#566C7C]" />
              </span>
            </div>
            <div>
              <label for="calc-to" class="block text-label text-[#566C7C] mb-1.5">
                目的地
              </label>
              <span class="relative block">
                <select
                  id="calc-to"
                  v-model="toId"
                  class="text-body input w-full appearance-none pr-8"
                >
                  <option v-for="place in cityPlaces" :key="`to-${place.id}`" :value="place.id">
                    {{ place.name }}
                  </option>
                </select>
                <ChevronIcon class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#566C7C]" />
              </span>
            </div>
          </div>

          <div
            v-if="routeCalcResult"
            class="rounded-xl border border-[#D7E1E8] bg-[#F4F7F9] p-4 sm:p-5 space-y-4"
          >
            <!-- 手機三欄放不下「約 17.4 公里」會疊字：手機一列一項（標籤左、數字右），平板以上三欄 -->
            <dl class="divide-y divide-[#D7E1E8] sm:grid sm:grid-cols-3 sm:divide-y-0 sm:divide-x sm:text-center">
              <div class="flex items-baseline justify-between gap-3 py-2 first:pt-0 sm:block sm:px-2 sm:py-0">
                <dt class="text-label text-[#566C7C]">路程</dt>
                <dd class="font-mono-num text-card font-semibold text-[#1E3240] sm:mt-1 whitespace-nowrap">
                  約 {{ (liveCar?.distanceKm || routeCalcResult.transit.distanceKm).toFixed(1) }} 公里
                </dd>
              </div>
              <div class="flex items-baseline justify-between gap-3 py-2 sm:block sm:px-2 sm:py-0">
                <dt class="text-label text-[#4A6B5D]">大眾運輸</dt>
                <dd class="font-mono-num text-card font-semibold text-[#4A6B5D] sm:mt-1 whitespace-nowrap">
                  約 {{ formatDurationZh(liveTransit?.minutes || routeCalcResult.preset?.minutes || routeCalcResult.transit.minutes) }}
                </dd>
              </div>
              <div class="flex items-baseline justify-between gap-3 py-2 last:pb-0 sm:block sm:px-2 sm:py-0">
                <dt class="text-label text-[#566C7C]">開車</dt>
                <dd class="font-mono-num text-card font-semibold text-[#1E3240] sm:mt-1 whitespace-nowrap">
                  約 {{ formatDurationZh(liveCar?.minutes || routeCalcResult.car.minutes) }}
                </dd>
              </div>
            </dl>

            <p class="text-mini text-[#566C7C]">
              <template v-if="liveLoading">查詢即時路線中…</template>
              <template v-else-if="liveTransit || liveCar">時間為即時路線查詢結果，實際依路況與班次。</template>
              <template v-else>路程以直線距離 × 1.35 估算，時間含等車與轉乘，實際依路況與班次。</template>
            </p>
            <div
              v-if="routeCalcResult.suggested"
              class="border-t border-[#D7E1E8] pt-3.5 text-desc text-[#3C5464] flex flex-wrap items-center justify-between gap-2"
            >
              <span><strong>建議路線：</strong>{{ routeCalcResult.suggested.label }}</span>
              <span v-if="routeCalcResult.suggested.fareText" class="font-mono-num font-semibold text-[#B84A27]">
                {{ routeCalcResult.suggested.fareText }}
              </span>
            </div>
            <div
              v-else
              class="border-t border-[#D7E1E8] pt-3.5 text-desc text-[#3C5464] flex flex-wrap items-center justify-between gap-2"
            >
              <span>這段還沒有整理好的建議路線，上面的時間是估算。</span>
              <a
                :href="routeCalcResult.mapsUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="font-semibold text-[#4A6B5D] underline underline-offset-2"
              >用地圖查班次 ↗</a>
            </div>
          </div>

          <p v-else class="text-desc text-[#566C7C]">請選擇兩個不同的地點以試算移動時間。</p>
        </section>

        <!-- 機場進城方式 ＋ 路線示意圖 -->
        <section id="airport" class="space-y-5 scroll-mt-32">
          <h2 class="font-editorial text-section font-bold text-[#1E3240]">
            {{ guide.airportName }} 至市區交通方式
          </h2>

          <!-- 每種方式一張卡；之前上面還有一份「方式一覽」列表，跟下面卡片內容重複，拿掉 -->
          <div class="space-y-4">
            <div
              v-for="opt in guide.airportRoutes"
              :key="opt.name"
              class="paper-panel p-4 sm:p-6 space-y-3"
            >
              <div class="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E6EEF3] pb-3">
                <h3 class="text-card font-bold text-[#1E3240]">{{ opt.name }}</h3>
                <span class="font-mono-num text-desc font-semibold text-[#4A6B5D]">
                  約 {{ formatDurationZh(opt.durationMinutes) }} · {{ opt.costText }}
                </span>
              </div>
              <p class="text-desc text-[#566C7C]">發車頻率：{{ opt.frequency }}</p>
              <p class="text-body text-[#3C5464]">
                <strong class="text-[#1E3240]">適合對象：</strong>{{ opt.bestFor }}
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
          class="paper-panel p-4 sm:p-7 space-y-4 scroll-mt-32"
        >
          <h2 class="font-editorial text-section font-bold text-[#1E3240]">住哪一區比較順路</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              v-for="area in guide.areas"
              :key="area.name"
              class="rounded-xl border border-[#D7E1E8] bg-[#F4F7F9]/60 p-4 space-y-1.5"
            >
              <h3 class="text-card font-semibold text-[#1E3240]">{{ area.name }}</h3>
              <p class="text-desc text-[#566C7C]">{{ area.note }}</p>
            </div>
          </div>
        </section>

        <!-- 交通卡比較（手機版圓角卡片零橫向捲動；電腦版完整比較表） -->
        <section id="passes" class="paper-panel p-4 sm:p-7 space-y-4 scroll-mt-32">
          <h2 class="font-editorial text-section font-bold text-[#1E3240]">交通卡與周遊券比較</h2>

          <!-- 手機版卡片視圖 -->
          <div class="space-y-3 md:hidden">
            <div
              v-for="pass in guide.passes"
              :key="`m-pass-${pass.name}`"
              class="rounded-xl border border-[#D7E1E8] bg-[#F4F7F9]/60 p-4 space-y-2 text-desc"
            >
              <div class="space-y-0.5">
                <h3 class="text-card font-semibold text-[#1E3240]">{{ pass.name }}</h3>
                <p class="font-mono-num text-[#4A6B5D] font-semibold">{{ pass.priceText }}</p>
              </div>
              <p class="text-[#3C5464]"><strong>涵蓋：</strong>{{ pass.coverage }}</p>
              <p class="text-[#566C7C]"><strong>適合：</strong>{{ pass.recommendedIf }}</p>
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
                <tr class="border-b border-[#1E3240] text-mini uppercase tracking-wider text-[#566C7C]">
                  <th class="py-3 pr-4 font-semibold">票券</th>
                  <th class="py-3 pr-4 font-semibold">參考售價</th>
                  <th class="py-3 pr-4 font-semibold">涵蓋範圍</th>
                  <th class="py-3 pr-4 font-semibold">適合對象</th>
                  <th class="py-3 font-semibold text-right">連結</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#D7E1E8]">
                <tr v-for="pass in guide.passes" :key="pass.name">
                  <td class="py-4 pr-4 font-semibold text-[#1E3240] whitespace-nowrap">{{ pass.name }}</td>
                  <td class="py-4 pr-4 font-mono-num text-[#B84A27] font-semibold whitespace-nowrap">{{ pass.priceText }}</td>
                  <td class="py-4 pr-4 text-[#3C5464]">{{ pass.coverage }}</td>
                  <td class="py-4 pr-4 text-[#566C7C]">{{ pass.recommendedIf }}</td>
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
                    <span v-else class="text-[#566C7C]">—</span>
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
          class="paper-panel p-4 sm:p-7 space-y-4 scroll-mt-32"
        >
          <h2 class="font-editorial text-section font-bold text-[#1E3240]">購物優惠券與退稅</h2>
          <div class="space-y-3">
            <div
              v-for="coupon in cityCoupons"
              :key="coupon.id"
              class="rounded-xl border border-[#D7E1E8] bg-[#F4F7F9]/60 p-4 space-y-2 text-desc"
            >
              <h3 class="flex flex-wrap items-center gap-2 text-card font-semibold text-[#1E3240]">
                {{ coupon.store }}
                <span class="rounded-full bg-[#E6EEF3] px-2 py-0.5 text-mini font-medium text-[#3C5464]">
                  {{ coupon.label || '優惠券' }}
                </span>
              </h3>
              <p class="text-body text-[#3C5464]">{{ coupon.benefit }}</p>
              <p class="text-[#566C7C]"><strong>怎麼用：</strong>{{ coupon.howToUse }}</p>
              <p v-if="coupon.note" class="text-[#566C7C]">{{ coupon.note }}</p>
              <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span class="font-mono-num text-mini text-[#566C7C]">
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
        <section id="guide-faq" class="paper-panel px-4 sm:px-5 scroll-mt-32">
          <h2 class="pt-4 pb-1 font-editorial text-section font-bold text-[#1E3240]">
            交通常見問題
          </h2>
          <div class="divide-y divide-[#D7E1E8]">
            <details
              v-for="faq in guide.faqs"
              :key="faq.question"
              class="group"
            >
              <summary
                class="cursor-pointer min-h-[44px] py-2 font-semibold text-card text-[#1E3240] flex items-center justify-between gap-3 list-none"
              >
                <span>{{ faq.question }}</span>
                <ChevronIcon class="shrink-0 text-[#566C7C] group-open:rotate-180" />
              </summary>
              <p class="pb-3 text-body text-[#566C7C]">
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

        <div class="paper-panel p-5 space-y-3">
          <h3 class="font-editorial text-card font-bold text-[#1E3240]">
            把查好的景點排進每日動線
          </h3>
          <p class="text-desc text-[#566C7C]">
            免登入直接開啟我的行程，自由拖曳調整順序並檢視是否繞路。
          </p>
          <NuxtLink
            to="/my-trips"
            class="btn btn-brand btn-pill block text-center font-medium btn-h-md"
          >
            前往我的行程 →
          </NuxtLink>
        </div>
      </aside>
    </div>
  </article>
</template>
