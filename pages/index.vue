<script setup lang="ts">
import ArrowRightIcon from "~/components/ui/ArrowRightIcon.vue";
import TripCreatorForm from "~/components/planner/TripCreatorForm.vue";
import { TRIP_CREATOR_KEY } from "~/composables/useTripCreator";
import ItineraryCard from '~/components/itinerary/ItineraryCard.vue'
import ItineraryFilters from '~/components/itinerary/ItineraryFilters.vue'
import {
  DEFAULT_ITINERARY_FILTERS,
  filterItineraries,
  hasActiveItineraryFilters,
  type ItineraryFilters as ItineraryFilterState
} from '~/utils/itineraryFilters'
import RouteLineAnimation from '~/components/visual/RouteLineAnimation.vue'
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

// 建立行程的狀態與表單跟「我的行程」新增彈窗共用（useTripCreator ＋ TripCreatorForm）
const creator = useTripCreator({
  initialCity: 'shikoku',
  initialDays: 5,
  syncCityWithRecommendation: true
})
provide(TRIP_CREATOR_KEY, creator)
const { selectedCity, isCustomDestination, familyMembers, selectedCityMeta, generating: generatingTrip } = creator

async function handleWizardGenerate() {
  await creator.generateTrip({ analyticsMode: 'wizard' })
}

// 下半部公開行程誌清單（站方精選 ＋ 旅人公開分享）
const { data: allItineraries } = await useFetch<PublicItinerary[]>('/api/itineraries', {
  default: () => PUBLIC_ITINERARIES
})

const filters = ref<ItineraryFilterState>({ ...DEFAULT_ITINERARY_FILTERS })

// 首頁推薦只出現最新六個：先依篩選過濾，再依公開日期（無公開日的用更新日）
// 新到舊排序取前 6，完整清單在 /itinerary 行程攻略列表頁。
const filteredItineraries = computed(() => {
  const list = filterItineraries(
    allItineraries.value || PUBLIC_ITINERARIES,
    filters.value
  )
  return list
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        itinerarySortTime(b.item) - itinerarySortTime(a.item) || a.index - b.index
    )
    .slice(0, 6)
    .map(({ item }) => item)
})

function clearFilters() {
  filters.value = { ...DEFAULT_ITINERARY_FILTERS }
}


</script>

<template>
  <div class="bg-[#F4F7F9] text-[#1E3240]">
    <!-- ==================== 1. 居中大氣首屏 ＋ 單行膠囊規劃列（徹底告別左文右表單） ==================== -->
    <section class="bg-white border-b border-[#D7E1E8]">
      <div class="max-w-5xl mx-auto px-5 sm:px-8 pt-7 pb-8 sm:pt-14 sm:pb-12 md:pt-20 md:pb-16">
        <!-- 居中大器標題區 -->
        <div class="max-w-2xl mx-auto text-center space-y-2.5 sm:space-y-4">
          <h1 class="text-[#1E3240]">
            <span class="block text-[30px] sm:text-5xl font-semibold leading-[1.25] tracking-[0.01em] text-balance">直直走，不回頭</span>
            <span class="mt-2.5 block text-[13px] sm:text-sm font-normal leading-relaxed text-[#5D7485]">直直走 SmoothWay・免費旅遊行程規劃，免登入幾秒排好</span>
          </h1>
        </div>

        <!-- 路線線條動畫：每個目的地專屬場景；切換不捲動、不加框線 -->
        <div class="mx-auto mt-3 aspect-[640/204] w-full max-w-[400px] sm:mt-5 sm:max-w-lg">
          <RouteLineAnimation :city-id="isCustomDestination ? 'other' : selectedCity" :members="familyMembers" class="w-full" />
        </div>

        <!-- 建立行程表單（跟新增彈窗同一份）：點城市就選好，上方動畫跟著換 -->
        <div class="mx-auto mt-4 max-w-4xl sm:mt-6">
          <TripCreatorForm id-prefix="home" illustrated @submit="handleWizardGenerate" />
        </div>

          <!-- 主行動：選完目的地、日期、喜好，一路往下按產生 -->
          <div class="mx-auto mt-3 max-w-4xl">
            <button
              type="button"
              :disabled="generatingTrip"
              class="btn btn-brand btn-pill btn-lg w-full btn-h-lg"
              @click="handleWizardGenerate"
            >
              {{ generatingTrip ? '規劃中...' : isCustomDestination ? `開始建立${selectedCityMeta.shortName}行程` : `依喜好排${selectedCityMeta.shortName}行程` }}
            </button>
            <button
              type="button"
              class="text-desc mt-0.5 flex h-8 w-full items-center justify-center gap-1 text-[#5D7485] transition-colors hover:text-[#1E3240]"
              @click="creator.startBlank()"
            >
              或從空白開始排
              <ArrowRightIcon />
            </button>
          </div>

      </div>
    </section>

    <!-- 我的行程入口：有存過行程才出現，一眼看到全部 -->
    <section v-if="myTrips.length > 0" class="max-w-5xl mx-auto px-5 sm:px-8 pt-5 sm:pt-8">
      <div
        class="flex items-center justify-between gap-x-3 rounded-2xl border border-[#C5D8CC] bg-[#E3ECE6]/55 px-4 py-2.5 sm:flex-wrap sm:gap-y-2 sm:px-5 sm:py-3"
      >
        <p class="flex min-w-0 items-baseline gap-1 text-sm text-[#1E3240]">
          <span class="shrink-0 font-bold">我的行程（{{ myTrips.length }} 份）</span>
          <span class="min-w-0 break-words text-[#5D7485]">
            <span class="hidden sm:inline">· 最近編輯：</span><span class="sm:hidden">· </span>{{ myTrips[0].title }}
          </span>
        </p>
        <NuxtLink
          to="/my-trips"
          class="inline-flex h-9 shrink-0 items-center gap-1 text-sm font-medium text-[#4A6B5D] transition-colors hover:text-[#1E3240]"
        >
          <span class="sm:hidden">查看全部</span><span class="hidden sm:inline">查看全部我的行程</span>
          <ArrowRightIcon />
        </NuxtLink>
      </div>
    </section>

    <!-- ==================== 2. 精選行程誌（手機一欄、桌機兩兩一排） ==================== -->
    <section id="itineraries" class="max-w-5xl mx-auto px-5 sm:px-8 py-10 sm:py-16">
      <div class="mb-5 space-y-4 sm:mb-8 sm:space-y-5">
        <div class="space-y-1">
          <p class="text-xs text-[#4A6B5D] font-medium">
            可直接複製的行程攻略
          </p>
          <h2 class="text-2xl sm:text-[28px] text-[#1E3240]">
            沒想法？直接複製別人的
          </h2>
        </div>

        <ItineraryFilters
          :itineraries="allItineraries || PUBLIC_ITINERARIES"
          :filters="filters"
          @update:filters="filters = $event"
        />
      </div>

      <div v-if="!filteredItineraries.length" class="py-14 text-center">
        <p class="text-sm text-[#5D7485]">
          目前沒有符合這個篩選組合的行程，換個地區或天數看看。
        </p>
        <button
          v-if="hasActiveItineraryFilters(filters)"
          type="button"
          class="mt-4 inline-flex items-center rounded-full border border-[#1E3240] px-6 font-medium text-[#1E3240] transition-colors hover:bg-[#1E3240] hover:text-white btn-h-md"
          @click="clearFilters"
        >
          清除全部篩選
        </button>
      </div>

      <!-- 全部行程同一種卡：手機一欄、桌機兩兩一排（不要寬幅主打、不要三欄） -->
      <div class="grid min-w-0 grid-cols-1 md:grid-cols-2 gap-6">
        <ItineraryCard
          v-for="(trip, idx) in filteredItineraries"
          :key="trip.slug"
          :trip="trip"
          :index="idx"
          compact
          class="min-w-0"
        />
      </div>
      <div class="mt-8 text-center">
        <NuxtLink
          to="/itinerary"
          class="inline-flex items-center rounded-full border border-[#1E3240] px-6 font-medium text-[#1E3240] transition-colors hover:bg-[#1E3240] hover:text-white btn-h-md"
        >
          看全部行程 →
        </NuxtLink>
      </div>

    </section>
  </div>
</template>
