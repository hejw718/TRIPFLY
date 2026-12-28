<script setup lang="ts">
import ArrowRightIcon from "~/components/ui/ArrowRightIcon.vue";
import CreateTripSheet from "~/components/planner/CreateTripSheet.vue";
import ItineraryCard from '~/components/itinerary/ItineraryCard.vue'
import HomeHandbookShowcase from '~/components/visual/HomeHandbookShowcase.vue'
import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import { CITY_GUIDE_LINKS } from '~/data/guideLinks'
import { CITY_ILLUSTRATIONS } from '~/data/cityIllustrations'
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
  <div class="home-doodle bg-[#FAF8F3] text-[#3D2C24]">
    <!-- ==================== 1. 首屏（構圖 A）：不對稱文創抬頭 ＋ 深墨青展示檯實拍 5 款華麗出門手冊 ==================== -->
    <section class="home-hero-paper border-b-[1.5px] border-[#3D2C24]">
      <div class="mx-auto max-w-6xl px-4 pb-8 pt-7 sm:px-8 sm:pb-12 sm:pt-11">
        <!-- 上半部：左巨標、右一句話＋1 顆主按鈕（極簡少字少框） -->
        <div class="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p class="mb-2 inline-flex items-center gap-2 text-mini font-bold tracking-wider text-[#4A6B5D]">
              <span class="h-2.5 w-2.5 rounded-full border border-[#3D2C24] bg-[#E26D5C]" aria-hidden="true" />
              免費旅遊行程規劃・免登入
            </p>
            <h1 class="text-balance text-[34px] font-black leading-[1.12] tracking-tight text-[#3D2C24] sm:text-[50px]">
              直直走，<span class="hero-mark-butter">不回頭</span>
            </h1>
          </div>

          <div class="sm:max-w-[350px] sm:text-right">
            <p class="text-body leading-relaxed text-[#736862]">
              把自由行排順，一鍵做成可以發限動、帶出門的旅行手冊。
            </p>
            <div class="mt-4 flex sm:justify-end">
              <button
                type="button"
                data-testid="home-create-trip"
                class="btn-ink doodle-press h-12 px-7 text-body font-bold"
                @click="showCreateTrip = true"
              >
                免費做我的手冊
                <ArrowRightIcon class="!h-3.5 !w-3.5 !opacity-100" />
              </button>
            </div>
          </div>
        </div>

        <!-- 下半部：深墨青文創展示檯，橫排 5 款原汁原味華麗出門手冊 -->
        <div class="mt-7 sm:mt-10">
          <HomeHandbookShowcase @create="showCreateTrip = true" />
        </div>
      </div>
    </section>

    <!-- 2. 我的行程帶（有行程才出現） -->
    <HomeTripBand v-if="mounted" />

    <!-- 2.5 次要工具入口（已有行程貼進來 ＋ 出國分帳，移出第一屏保持首屏聚焦） -->
    <section class="mx-auto max-w-5xl px-5 pt-7 sm:px-8 sm:pt-9">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <button
          type="button"
          class="flex flex-col rounded-[20px] border-2 border-dashed border-[#3D2C24] bg-white p-4 text-left transition-colors hover:bg-[#FAF8F3]"
          data-testid="home-paste-trip"
          @click="pasteEntry = true; showCreateTrip = true"
        >
          <span class="block text-card font-bold">已有行程？貼進來</span>
          <span class="mt-1 block text-desc leading-relaxed text-[#736862]">照你的時間建好，幫你看哪天太趕，也能直接換成手冊圖。</span>
          <span class="mt-auto flex flex-wrap gap-1.5 pt-3">
            <span class="rounded-full border border-[#3D2C24] bg-[#F5E6C4] px-2.5 py-0.5 text-mini">行程文字</span>
            <span class="rounded-full border border-[#3D2C24] bg-[#DCE7F2] px-2.5 py-0.5 text-mini">IG 連結</span>
            <span class="rounded-full border border-[#3D2C24] bg-[#DCEFE0] px-2.5 py-0.5 text-mini">訂房信</span>
          </span>
        </button>
        <NuxtLink
          to="/split"
          class="doodle-card doodle-press flex items-center gap-4 !bg-[#F6F1E7] p-4"
          data-testid="home-split"
        >
          <img src="/illustrations/home/split.webp" alt="" width="420" height="315" loading="lazy" decoding="async" class="h-16 w-20 shrink-0 object-contain" />
          <div class="min-w-0">
            <span class="block text-mini text-[#736862]">只要跟旅伴分帳</span>
            <span class="mt-0.5 block text-card font-bold">開一本帳本，拍收據自動分 <ArrowRightIcon class="!opacity-100" /></span>
          </div>
        </NuxtLink>
      </div>
    </section>

    <!-- ==================== 3. 精選行程（燕麥灰底，左標右連結） ==================== -->
    <section id="itineraries" class="mt-8 border-y-[1.5px] border-[#3D2C24] bg-[#F2EFE9]">
      <div class="mx-auto max-w-5xl px-5 pb-10 pt-7 sm:px-8 sm:pb-14 sm:pt-9">
        <div class="mb-5 flex items-end justify-between gap-4 sm:mb-6">
          <div class="space-y-1">
            <p class="text-mini font-medium text-[#736862]">一鍵就有真的行程，複製後隨你改</p>
            <h2 class="text-page font-bold">複製一篇現成的</h2>
          </div>
          <NuxtLink to="/itinerary" class="btn-line h-9 shrink-0 px-4 text-label">
            看全部行程 <ArrowRightIcon class="!opacity-100" />
          </NuxtLink>
        </div>

        <!-- 全部行程同一種卡：手機一欄、平板兩欄、桌機三欄；卡片依序淡入 -->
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
      </div>
    </section>

    <!-- ==================== 4. 探索區：深森林炭色大圓角容器（還沒決定去哪） ==================== -->
    <!-- 數字 2026-12-25 實數，補池後要更新 -->
    <section class="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
      <div class="grid gap-8 rounded-[28px] border-[1.5px] border-[#3D2C24] bg-[#233034] p-6 text-white shadow-[0_4px_0_#3D2C24] sm:p-8 md:grid-cols-2 md:gap-10">
        <div class="flex flex-col">
          <img src="/illustrations/home/explore.webp" alt="" width="420" height="315" loading="lazy" decoding="async" class="mb-3 block h-24 w-32 rounded-[20px] bg-[#F6F1E7] object-contain p-1.5" />
          <p class="text-mini font-medium text-[#F5E6C4]">還在想去哪</p>
          <p class="mt-1.5 text-page font-bold">522 個景點餐廳</p>
          <p class="mt-1 text-desc leading-relaxed text-[#D9D2C7]">21 個城市的景點與餐廳，410 個標了最後查證日期。看到喜歡的，直接加進你的行程。</p>
          <NuxtLink to="/pool" class="doodle-press mt-4 inline-flex h-11 w-fit items-center gap-1.5 rounded-full border-[1.5px] border-[#3D2C24] bg-[#FAF8F3] px-5 text-label font-bold text-[#233034] shadow-[0_3px_0_#3D2C24]">
            想去的先挑 <ArrowRightIcon class="!opacity-100" />
          </NuxtLink>
        </div>
        <div>
          <p class="text-mini font-medium text-[#F5E6C4]">出發前先搞懂</p>
          <NuxtLink to="/guides" class="group mt-1.5 inline-flex items-center gap-1.5 text-page font-bold underline-offset-4 hover:underline">
            機場與交通票券懶人包 <ArrowRightIcon class="!h-3.5 !w-3.5 !opacity-100" />
          </NuxtLink>
          <p class="mt-1 text-desc leading-relaxed text-[#D9D2C7]">進城方式、套票怎麼買才划算，點要去的城市直接看。</p>
          <!-- 城市小卡：Q 版地標圖（data/cityIllustrations.ts），還沒有圖的城市只放名字置中 -->
          <div class="mt-4 grid grid-cols-3 gap-2.5" data-testid="home-guide-cities">
            <NuxtLink
              v-for="g in CITY_GUIDE_LINKS"
              :key="g.citySlug"
              :to="`/guides/${g.citySlug}`"
              class="doodle-press flex flex-col overflow-hidden rounded-[20px] border-[1.5px] border-[#3D2C24] bg-[#F6F1E7] text-[#3D2C24] shadow-[0_3px_0_#3D2C24]"
            >
              <img v-if="CITY_ILLUSTRATIONS[g.cityId]" :src="CITY_ILLUSTRATIONS[g.cityId]" alt="" width="420" height="315" loading="lazy" decoding="async" class="block aspect-[4/3] w-full object-contain px-1.5 pt-1.5" />
              <span class="flex flex-1 items-center justify-center pb-1.5 text-center font-bold" :class="CITY_ILLUSTRATIONS[g.cityId] ? 'text-label' : 'text-card'">{{ g.label }}</span>
            </NuxtLink>
          </div>
        </div>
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
/* 文創手帳風：首頁字距 0.02em（卡片／按鈕樣式在 main.css 的 doodle-* / btn-ink / btn-line） */
.home-doodle { letter-spacing: 0.02em; }
.home-hero-paper {
  background-color: #FAF8F3;
  background-image: radial-gradient(rgba(61, 44, 36, 0.085) 1.1px, transparent 1.1px);
  background-size: 22px 22px;
}
.hero-mark-butter {
  position: relative;
  display: inline-block;
  z-index: 0;
}
.hero-mark-butter::after {
  content: '';
  position: absolute;
  left: -4px;
  right: -4px;
  bottom: 3px;
  height: 12px;
  background: #F5E6C4;
  border-radius: 999px;
  z-index: -1;
}
@media (prefers-reduced-motion: reduce) {
  .card-list-enter-active, .card-list-move { transition: none; }
}
</style>
