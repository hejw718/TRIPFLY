<script setup lang="ts">
import ArrowRightIcon from "~/components/ui/ArrowRightIcon.vue";
import CreateTripSheet from "~/components/planner/CreateTripSheet.vue";
import ItineraryCard from '~/components/itinerary/ItineraryCard.vue'
import HomeHandbookShowcase from '~/components/visual/HomeHandbookShowcase.vue'
import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import { itinerarySortTime } from '~/utils/publishDate'
import { listMyTrips, type MyTripSummary } from '~/utils/myTrips'
import type { PublicItinerary } from '~/types/travel'

const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')
const defaultOgImage = 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80'

useSeoMeta({
  title: '免費旅遊行程規劃，順路排不繞路',
  description:
    '直直走 SmoothWay 免費旅遊行程規劃：免登入，4 步驟排好順路自由行行程、交通套票與已購票券，精選釜山、首爾、京阪神、東京、沖繩、四國實戰攻略，一鍵輸出 Excel 或旅行手冊。',
  ogTitle: '直直走 SmoothWay — 免費旅遊行程規劃，順路排不繞路',
  ogDescription:
    '免登入，把想去的景點排成不繞路的動線。支援即時交通試算、延誤時後面站點自動往後排與 Excel／日系手冊輸出。',
  ogUrl: `${siteUrl}/`,
  ogImage: defaultOgImage,
  twitterImage: defaultOgImage
})

useHead(() => ({
  link: [{ rel: 'canonical', href: `${siteUrl}/` }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: '直直走',
        alternateName: 'SmoothWay',
        url: `${siteUrl}/`,
        inLanguage: 'zh-Hant',
        description: '直直走 SmoothWay 免費旅遊行程規劃：免登入自由行順路排程工具與日本、韓國實戰行程攻略。',
        publisher: {
          '@type': 'Organization',
          name: '直直走',
          alternateName: 'SmoothWay',
          url: `${siteUrl}/`,
          logo: `${siteUrl}/icons/icon-512.png`
        }
      })
    },
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: '直直走 SmoothWay',
        url: `${siteUrl}/`,
        inLanguage: 'zh-Hant',
        applicationCategory: 'TravelApplication',
        operatingSystem: 'Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'TWD' },
        featureList: [
          '免登入 4 步驟自動生成順路行程',
          '內建城市與自訂目的地',
          '每日自動安排午餐晚餐並檢查營業時間',
          '站間交通段與時間估算，交通方式由使用者選',
          '交通套票試算與已購票券憑證管理',
          '旅伴共編、出門手冊與公開分享',
          '輸出 Excel 與旅行手冊'
        ]
      })
    },
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: '行程攻略',
        itemListElement: PUBLIC_ITINERARIES.map((item, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${siteUrl}/itinerary/${item.slug}`,
          name: item.title
        }))
      })
    }
  ]
}))

const router = useRouter()
const { trackEvent } = useAnalytics()

// 這台裝置存過的行程：首頁直接給入口，不用自己找
const myTrips = ref<MyTripSummary[]>([])
onMounted(() => {
  myTrips.value = listMyTrips()
})
// 回到首頁時刷新份數（刪掉行程後數字要跟著變）
onActivated(() => {
  myTrips.value = listMyTrips()
})

// 建立行程跟「我的行程」同一個入口：點了拉起新增彈窗（依喜好自動排／貼上檢查／空白開始）
const showCreateTrip = ref(false)

// 下半部公開行程誌清單（站方精選 ＋ 旅人公開分享）
const { data: allItineraries } = await useFetch<PublicItinerary[]>('/api/itineraries', {
  default: () => PUBLIC_ITINERARIES
})

// 首頁只放最新三篇現成的，篩選留在 /itinerary（篩選器比內容重就拿掉）。
const filteredItineraries = computed(() =>
  (allItineraries.value || PUBLIC_ITINERARIES)
    .map((item, index) => ({ item, index }))
    .sort((a, b) => itinerarySortTime(b.item) - itinerarySortTime(a.item) || a.index - b.index)
    .slice(0, 3)
    .map(({ item }) => item)
)

// 個人化帶 client-only 動態載入：規劃器運算不進首頁 SSR bundle
const HomeTripBand = defineAsyncComponent(() => import('~/components/home/HomeTripBand.vue'))
const mounted = ref(false)
onMounted(() => { mounted.value = true })
const pasteEntry = ref(false)


</script>

<template>
  <div class="bg-[#F4F7F9] text-[#1E3240]">
    <!-- ==================== 1. 首屏：手機上下排（標題→迷你手冊→按鈕），桌機左右兩欄 ==================== -->
    <section class="bg-white border-b border-[#D7E1E8]">
      <div class="max-w-5xl mx-auto px-5 sm:px-8 pt-6 pb-6 sm:pt-10 sm:pb-10 md:grid md:grid-cols-2 md:items-center md:gap-12 md:pt-8 md:pb-8">
        <div class="text-center md:text-left">
          <h1 class="text-[#1E3240]">
            <span class="block text-[30px] sm:text-5xl font-semibold leading-[1.25] tracking-[0.01em] text-balance">直直走，不回頭</span>
            <span class="mt-2.5 block text-label sm:text-body font-normal leading-relaxed text-[#566C7C]">不用再重查地圖、自己美編。路線自動排順，一鍵變身專屬出門手冊。</span>
          </h1>

          <!-- 手機：迷你手冊夾在標題和按鈕中間；桌機移到右欄 -->
          <div class="mt-5 md:hidden">
            <HomeHandbookShowcase />
          </div>

          <div class="mt-5 flex flex-col items-center gap-2 sm:mt-8 md:items-start">
            <button
              type="button"
              data-testid="home-create-trip"
              class="hero-cta btn btn-brand btn-pill btn-lg btn-h-lg w-full max-w-[280px] gap-2"
              @click="showCreateTrip = true"
            >
              開始排行程
              <ArrowRightIcon />
            </button>
            <p class="text-mini text-[#566C7C]">7 款手冊風格＋季節裝飾・免登入</p>
          </div>

          <button
            type="button"
            class="mx-auto mt-4 block w-full max-w-[360px] rounded-[20px] border border-dashed border-[#9FB4A8] bg-[#F7FAF8] px-4 py-3 text-left transition-colors hover:border-[#4A6B5D] md:mx-0"
            data-testid="home-paste-trip"
            @click="pasteEntry = true; showCreateTrip = true"
          >
            <span class="block text-desc font-bold text-[#1E3240]">已經有行程了？貼進來</span>
            <span class="mt-0.5 block text-mini leading-relaxed text-[#566C7C]">貼上自己排好的行程，照你的時間、住宿和巴士建好，幫你看哪天太趕、哪段接不上。</span>
            <span class="mt-2 flex flex-wrap gap-1.5">
              <span class="rounded-full bg-white px-2.5 py-0.5 text-mini text-[#4A6B5D]">網路行程文字</span>
              <span class="rounded-full bg-white px-2.5 py-0.5 text-mini text-[#4A6B5D]">IG 連結</span>
              <span class="rounded-full bg-white px-2.5 py-0.5 text-mini text-[#4A6B5D]">訂房確認信</span>
            </span>
          </button>

          <!-- 次要入口：同一張卡、同一種樣式（我的行程在上方導覽列已有，不重複） -->
          <div class="mx-auto mt-5 max-w-[360px] overflow-hidden rounded-[20px] border border-[#E6EEF3] bg-[#F7FAFB] text-left md:mx-0">
            <NuxtLink
              to="/split"
              class="flex items-center gap-3 px-4 py-3 hover:bg-[#EEF3F6]"
              
              data-testid="home-split"
            >
              <span class="min-w-0 flex-1">
                <span class="block text-mini text-[#566C7C]">只要跟旅伴分帳</span>
                <span class="block truncate text-desc font-bold text-[#1E3240]">開一本帳本，拍收據自動分</span>
              </span>
              <ArrowRightIcon class="shrink-0 text-[#566C7C]" />
            </NuxtLink>
          </div>
        </div>

        <div class="hidden md:block">
          <HomeHandbookShowcase />
        </div>
      </div>
    </section>

    <HomeTripBand v-if="mounted" />

    <!-- ==================== 2. 精選行程誌（手機一欄、桌機兩兩一排） ==================== -->
    <section id="itineraries" class="max-w-5xl mx-auto px-5 sm:px-8 pt-6 pb-10 sm:pt-8 sm:pb-16">
      <div class="mb-5 space-y-4 sm:mb-6 sm:space-y-4">
        <div class="space-y-1">
          <p class="text-xs text-[#4A6B5D] font-medium">
            一鍵就有真的行程，複製後隨你改
          </p>
          <h2 class="text-page text-[#1E3240]">
            複製一篇現成的
          </h2>
        </div>
      </div>

      <!-- 全部行程同一種卡：手機一欄、平板兩欄、桌機三欄；篩選更新時卡片依序淡入（TransitionGroup，離場直接移除不閃跳） -->
      <TransitionGroup tag="div" name="card-list" class="grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <ItineraryCard
          v-for="(trip, idx) in filteredItineraries"
          :key="trip.slug"
          :trip="trip"
          :index="idx"
          compact
          class="min-w-0"
          :style="{ '--enter-delay': `${Math.min(idx, 5) * 70}ms` }"
        />
      </TransitionGroup>
      <div class="mt-8 text-center">
        <NuxtLink
          to="/itinerary"
          class="inline-flex items-center rounded-full border border-[#1E3240] px-6 font-medium text-[#1E3240] transition-colors hover:bg-[#1E3240] hover:text-white btn-h-md"
        >
          看全部行程 →
        </NuxtLink>
      </div>

    </section>

    <!-- 深色＝探索（還沒決定去哪）；數字 2026-12-25 實數，補池後要更新 -->
    <section class="bg-[#1A2D34] text-white">
      <div class="mx-auto grid max-w-5xl gap-8 px-5 py-10 sm:px-8 md:grid-cols-2">
        <NuxtLink to="/pool" class="group block">
          <p class="text-mini font-medium text-[#9FB4A8]">還在想去哪</p>
          <p class="mt-2 text-page font-bold">522 個景點餐廳</p>
          <p class="mt-1 text-desc leading-relaxed text-[#C7D3DB]">21 個城市的景點與餐廳，410 個標了最後查證日期。看到喜歡的，直接加進你的行程。</p>
          <span class="mt-3 inline-block text-label font-medium text-white underline-offset-4 group-hover:underline">想去的先挑 →</span>
        </NuxtLink>
        <NuxtLink to="/guides" class="group block">
          <p class="text-mini font-medium text-[#9FB4A8]">出發前先搞懂</p>
          <p class="mt-2 text-page font-bold">機場與交通票券懶人包</p>
          <p class="mt-1 text-desc leading-relaxed text-[#C7D3DB]">進城方式、套票怎麼買才划算，一次看完不用再查十篇。</p>
          <span class="mt-3 inline-block text-label font-medium text-white underline-offset-4 group-hover:underline">看懶人包 →</span>
        </NuxtLink>
      </div>
    </section>
    <CreateTripSheet :open="showCreateTrip" :entry="pasteEntry ? 'home_paste' : 'home_hero'" :initial-action="pasteEntry ? 'paste' : undefined" @close="showCreateTrip = false; pasteEntry = false" />
  </div>
</template>

<style scoped>
/* 攻略卡進場：淡入＋上移 8px，依序錯開（--enter-delay）；離場直接移除 */
.card-list-enter-active { transition: opacity 240ms ease-out, transform 240ms ease-out; transition-delay: var(--enter-delay, 0ms); }
.card-list-enter-from { opacity: 0; transform: translateY(8px); }
.card-list-leave-active { display: none; }
.card-list-move { transition: transform 240ms ease-out; }
.hero-cta { transition: transform 160ms ease-out; }
.hero-cta:hover { transform: translateY(-1px); }
.hero-cta:active { transform: scale(0.98); }
@media (prefers-reduced-motion: reduce) {
  .card-list-enter-active, .card-list-move, .hero-cta { transition: none; }
  .hero-cta:hover, .hero-cta:active { transform: none; }
}
</style>
