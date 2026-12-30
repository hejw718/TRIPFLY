<script setup lang="ts">
import ArrowRightIcon from "~/components/ui/ArrowRightIcon.vue";
import CreateTripSheet from "~/components/planner/CreateTripSheet.vue";
import ItineraryCard from '~/components/itinerary/ItineraryCard.vue'
import HomeHandbookShowcase from '~/components/visual/HomeHandbookShowcase.vue'
import LoadingSpinner from '~/components/ui/LoadingSpinner.vue'
import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import { CITY_GUIDE_LINKS } from '~/data/guideLinks'
import { CITY_ILLUSTRATIONS } from '~/data/cityIllustrations'
import { itinerarySortTime } from '~/utils/publishDate'
import { allPoolPlaces, poolCities } from '~/utils/poolBrowse'
import { getItineraryCover } from '~/utils/itineraryCover'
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

// 首頁放最新四篇、兩個一排，篩選留在 /itinerary（篩選器比內容重就拿掉）。
const filteredItineraries = computed(() => {
  const sorted = (allItineraries.value || PUBLIC_ITINERARIES)
    .map((item, index) => ({ item, index }))
    .sort((a, b) => itinerarySortTime(b.item) - itinerarySortTime(a.item) || a.index - b.index)
    .map(({ item }) => item)
  // 兩個一排並排時封面不可重複（同圖兩張像壞掉）：同封面只留最新一篇，往後補
  const seenCovers = new Set<string>()
  const picked: PublicItinerary[] = []
  for (const item of sorted) {
    const cover = getItineraryCover(item)
    if (seenCovers.has(cover)) continue
    seenCovers.add(cover)
    picked.push(item)
    if (picked.length >= 4) break
  }
  return picked
})

// 探索段數字從清單資料實際計算，不寫死（補池後自動跟上）
const poolPlaces = allPoolPlaces()
const poolTotal = poolPlaces.length
const poolCityCount = poolCities(poolPlaces).length
const poolChecked = poolPlaces.filter((place) => place.checkedAt).length

// 個人化帶 client-only 動態載入：規劃器運算不進首頁 SSR bundle
const HomeTripBand = defineAsyncComponent(() => import('~/components/home/HomeTripBand.vue'))
const mounted = ref(false)
onMounted(() => { mounted.value = true })
const pasteEntry = ref(false)
// 已有行程：直接開貼上檢查，不經建立 sheet（sheet 閃一下又跳 planner 會重疊錯位）
const pasteCreator = useTripCreator({ initialCity: 'busan', initialDays: 3, syncCityWithRecommendation: false })
// 兩個入口行為一致：點了先出走路薩摩耶 loading，再轉頁，不突然白閃跳走
const entryLoadingLabel = ref('')
function startPasteFromHome() {
  if (entryLoadingLabel.value) return
  entryLoadingLabel.value = '打開貼上行程…'
  trackEvent('trip_create_start', { entry: 'home_paste' })
  pasteCreator.startPasteCheck({ source: 'home_paste' })
}
function goSplitFromHome() {
  if (entryLoadingLabel.value) return
  entryLoadingLabel.value = '打開旅遊分帳…'
  router.push('/split')
}


</script>

<template>
  <div class="home-doodle bg-[#FAF7F0] text-[#3D2C24]">
    <!-- 1. Hero：左標題副標主按鈕，右既有插畫＋路線虛線（設計圖排版） -->
    <section class="home-hero-paper">
      <div class="mx-auto max-w-6xl px-5 pb-6 pt-6 sm:px-8 sm:pb-10 sm:pt-7">
        <div class="relative flex items-start justify-between gap-2 md:mx-auto md:max-w-4xl md:items-center md:gap-10">
          <div class="relative z-10 min-w-0">
            <h1 class="text-[40px] font-black leading-[1.15] tracking-tight sm:text-[52px]">
              直直走，<br>
              <span class="hero-mark-butter">不回頭。</span>
            </h1>
            <p class="mt-3.5 text-body leading-relaxed text-[#5C4A3E]">
              不用再重查地圖、自己美編。<br>
              把想去的地方交給我們，路線自動排好。
            </p>
            <button
              type="button"
              data-testid="home-create-trip"
              class="btn-ink doodle-press mt-5 h-12 px-7 text-body font-bold"
              @click="showCreateTrip = true"
            >
              開始排行程
              <ArrowRightIcon class="!h-3.5 !w-3.5 !opacity-100" />
            </button>
            <p class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-mini font-medium text-[#736862]">
              <span>免登入</span>
              <span aria-hidden="true" class="text-[#D9CFC0]">|</span>
              <span>免費使用</span>
              <span aria-hidden="true" class="text-[#D9CFC0]">|</span>
              <span>5 款手冊風格</span>
            </p>
          </div>
          <!-- 右側 IP：湯圓化薩摩耶舉手迎接，路線虛線＋圖釘串氛圍 -->
          <div class="relative w-[34%] max-w-[150px] shrink-0 self-center sm:w-[32%] sm:max-w-[232px]" aria-hidden="true">
            <svg class="absolute -top-5 left-0 w-full text-[#B9A88F] sm:-top-6" viewBox="0 0 320 60" fill="none">
              <path d="M6 52 C 90 6, 210 58, 306 12" stroke="currentColor" stroke-width="2" stroke-dasharray="5 7" stroke-linecap="round" />
              <circle cx="52" cy="30" r="5" fill="#E26D5C" />
            </svg>
            <img src="/illustrations/ip-samoyed-wave.webp" alt="" width="532" height="828" decoding="async" class="hero-samoyed-float mx-auto block w-full pt-4 object-contain sm:pt-5" />
          </div>
        </div>

        <!-- 成品手冊深綠舞台（真實風格預覽，橫滑） -->
        <div class="mt-6 sm:mt-5">
          <HomeHandbookShowcase @create="showCreateTrip = true" />
        </div>
      </div>
    </section>

    <!-- 2. 兩個小入口：左右並排、高度克制 -->
    <section class="mx-auto max-w-6xl px-5 pt-5 sm:px-8">
      <div class="grid grid-cols-2 gap-3 sm:gap-4">
        <button
          type="button"
          class="flex items-center gap-2.5 rounded-[20px] border-[1.5px] border-[#3D2C24] bg-[#F1E4C8] px-3 py-3 text-left shadow-[3px_3px_0_#3D2C24] transition-colors hover:bg-[#EAD9B8] sm:gap-3 sm:px-4 sm:py-3.5"
          data-testid="home-paste-trip"
          @click="startPasteFromHome"
        >
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#3D2C24] bg-[#E26D5C] text-white sm:h-11 sm:w-11" aria-hidden="true">
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"/></svg>
          </span>
          <span class="min-w-0">
            <span class="block text-[15px] font-black leading-snug text-[#3D2C24] sm:text-card">我已經有行程</span>
            <span class="block text-mini font-semibold leading-snug text-[#5C4A3F]">貼上連結，幫你整理</span>
          </span>
        </button>
        <button
          type="button"
          class="flex items-center gap-2.5 rounded-[20px] border-[1.5px] border-[#3D2C24] bg-[#DCEFE0] px-3 py-3 shadow-[3px_3px_0_#3D2C24] transition-colors hover:bg-[#CBE3D2] sm:gap-3 sm:px-4 sm:py-3.5"
          data-testid="home-split"
          @click="goSplitFromHome"
        >
          <img src="/illustrations/home/split.webp" alt="" width="420" height="315" loading="lazy" decoding="async" class="h-10 w-11 shrink-0 object-contain sm:h-11 sm:w-12" />
          <span class="min-w-0">
            <span class="block text-[15px] font-black leading-snug text-[#3D2C24] sm:text-card">旅遊分帳</span>
            <span class="block text-mini font-semibold leading-snug text-[#5C4A3F]">拍收據、輕鬆分帳</span>
          </span>
        </button>
      </div>
    </section>

    <!-- 3. 我的旅遊計畫（個人化帶，有行程才出現，不放假資料） -->
    <HomeTripBand v-if="mounted" />

    <!-- 4. 大家都在排這些：攻略兩個一排 -->
    <section id="itineraries" class="mx-auto max-w-6xl px-5 pb-4 pt-9 sm:px-8 sm:pt-12">
      <div class="mb-5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 class="text-page font-black">大家都在排這些</h2>
        <p class="text-desc text-[#736862]">不知道去哪裡？先看看別人怎麼玩。</p>
        <NuxtLink to="/itinerary" class="ml-auto shrink-0 text-label font-bold text-[#2E5244] underline-offset-4 hover:underline">
          看全部行程 <ArrowRightIcon class="!opacity-100" />
        </NuxtLink>
      </div>
      <TransitionGroup tag="div" name="card-list" class="grid min-w-0 grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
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
    </section>

    <!-- 5. 探索想去的地方（深綠段，數字實際計算） -->
    <section class="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
      <div class="relative overflow-hidden rounded-[28px] border-[1.5px] border-[#3D2C24] bg-[#1E4238] p-6 text-white shadow-[0_4px_0_#3D2C24] sm:p-9">
        <div class="relative z-10 max-w-[560px]">
          <p class="text-label font-bold text-[#C9D8CE]">探索想去的地方</p>
          <p class="mt-2 text-[34px] font-black leading-tight sm:text-[44px]">{{ poolTotal }} 個景點餐廳</p>
          <p class="mt-2 text-desc leading-relaxed text-[#D9E2DA]">
            {{ poolCityCount }} 個城市，{{ poolChecked }} 個標了查證日期。找到喜歡的地方，直接加入行程。
          </p>
          <NuxtLink to="/pool" class="doodle-press mt-5 inline-flex h-11 items-center gap-1.5 rounded-full border-[1.5px] border-[#3D2C24] bg-[#FAF7F0] px-5 text-label font-bold text-[#1E4238] shadow-[0_3px_0_#3D2C24]">
            探索景點餐廳 <ArrowRightIcon class="!opacity-100" />
          </NuxtLink>
        </div>
        <img src="/illustrations/home/explore.webp" alt="" width="420" height="315" loading="lazy" decoding="async" aria-hidden="true" class="pointer-events-none absolute right-3 top-1/2 hidden w-48 -translate-y-1/2 object-contain opacity-95 min-[560px]:block sm:right-8 sm:w-60" />
      </div>
    </section>

    <!-- 6. 出發前先搞懂：城市交通橫滑小卡 -->
    <section class="mx-auto max-w-6xl px-5 pb-20 sm:px-8 sm:pb-12">
      <div class="mb-4 flex items-baseline gap-4">
        <h2 class="text-page font-black">出發前先搞懂</h2>
        <NuxtLink to="/guides" class="ml-auto shrink-0 text-label font-bold text-[#2E5244] underline-offset-4 hover:underline">
          全部城市 <ArrowRightIcon class="!opacity-100" />
        </NuxtLink>
      </div>
      <div class="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-6 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-1" data-testid="home-guide-cities">
        <NuxtLink
          v-for="g in CITY_GUIDE_LINKS"
          :key="g.citySlug"
          :to="`/guides/${g.citySlug}`"
          class="doodle-press w-[104px] shrink-0 snap-start overflow-hidden rounded-[20px] border-[1.5px] border-[#3D2C24] bg-white text-center shadow-[0_3px_0_#3D2C24] sm:w-auto"
        >
          <img v-if="CITY_ILLUSTRATIONS[g.cityId]" :src="CITY_ILLUSTRATIONS[g.cityId]" alt="" width="420" height="315" loading="lazy" decoding="async" class="block aspect-[4/3] w-full bg-[#F6F1E7] object-contain px-2 pt-2" />
          <span class="block py-2.5 text-label font-bold">{{ g.label }}交通</span>
        </NuxtLink>
      </div>
    </section>

    <LoadingSpinner v-if="entryLoadingLabel" overlay opaque size="lg" :label="entryLoadingLabel" />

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
/* Hero 薩摩耶：輕輕上下浮＋微微傾，像站在原地打招呼，不搶主按鈕 */
.hero-samoyed-float {
  transform-origin: 50% 88%;
  animation: hero-samoyed-float 3.2s ease-in-out infinite;
  will-change: transform;
}
@keyframes hero-samoyed-float {
  0%, 100% { transform: translateY(0) rotate(-1deg); }
  50% { transform: translateY(-6px) rotate(1deg); }
}
@media (prefers-reduced-motion: reduce) {
  .card-list-enter-active, .card-list-move { transition: none; }
  .hero-samoyed-float { animation: none; }
}
</style>
