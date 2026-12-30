<script setup lang="ts">
import CreateTripSheet from '~/components/planner/CreateTripSheet.vue'
import { listMyTrips, MY_TRIPS_CHANGED_EVENT } from '~/utils/myTrips'
import { pickDefaultLocaleText } from '~/config/adminLocales'

// 全站共用外框：編輯部極簡導覽列（支援手機版常駐次導覽）、本機已存行程智慧直達與頁尾
const route = useRoute()
const { data: siteSettingsRes } = await useAsyncData('public-site-settings', () =>
  $fetch<{ settings?: Record<string, unknown> }>('/api/site-settings').catch(() => ({ settings: undefined }))
)
const siteContactEmail = computed(() =>
  String(siteSettingsRes.value?.settings?.contactEmail || 'smoothwaytw@gmail.com')
)
const siteDisclosure = computed(() =>
  pickDefaultLocaleText(siteSettingsRes.value?.settings?.affiliateDisclosure) ||
  '喜歡這份行程的話，透過連結訂購就是支持直直走繼續免費做下去，價格跟自己去買一樣。'
)
const siteDefaultDescription = computed(() =>
  pickDefaultLocaleText(siteSettingsRes.value?.settings?.seoDescription) || ''
)
useSeoMeta({
  description: () => siteDefaultDescription.value || undefined
})

// 「＋ 新增行程」先選建立方式：依喜好自動排或空白開始
// 首頁本身就是建立表單、我的行程頁面內也有一顆，藏起全站這顆避免重複入口；
// 其他頁保留當捷徑
const showCreateTrip = ref(false)
const isHomePage = computed(() => route.path === '/')
const hideHeaderCreateTrip = computed(
  () => isHomePage.value || route.path === '/my-trips' || route.path.startsWith('/planner')
)

// 份數與規劃器切換下拉同一算法：本機行程 ∪ 登入帳號行程（以 id 去重），
// 登入後導覽徽章與下拉份數才會一致，不會一邊 1 份一邊 6 份
const { user: authUser, loaded: authLoaded, accountTrips, isAdmin, fetchMe, loginWithGoogle, logout: logoutAuth } = useAuth()
const localTripIds = ref<string[]>([])
const savedTripsCount = computed(() => {
  const ids = new Set(localTripIds.value)
  for (const trip of accountTrips.value) ids.add(trip.id)
  return ids.size
})

function scanLocalSavedTrips() {
  if (!import.meta.client) return
  // 與列表共用同一份掃描：0 站未編輯的空白草稿會被自動清理、不計份數
  localTripIds.value = listMyTrips().map((trip) => trip.id)
}

// 「我的行程」一律進列表頁，不要直跳某一篇，否則其他行程找不到入口；
// 點左上 Logo 回首頁，頂部導覽維持 5 格不擠爆，並統一全站用詞
const navItems = computed(() => [
  { label: '行程靈感', mobileLabel: '靈感', to: '/itinerary', matchPrefixes: ['/itinerary'] },
  { label: '交通票券', mobileLabel: '交通', to: '/guides', matchPrefixes: ['/guides'] },
  { label: '景點餐廳', mobileLabel: '景點', to: '/pool', matchPrefixes: ['/pool'] },
  {
    label: '我的行程',
    mobileLabel: '我的',
    to: '/my-trips',
    matchPrefixes: ['/my-trips', '/planner'],
    badge: savedTripsCount.value
  },
  // 分帳不用先有行程，獨立入口
  { label: '分帳', mobileLabel: '分帳', to: '/split', matchPrefixes: ['/split'] }
])

function isNavActive(item: { to: string; matchPrefixes: string[] }): boolean {
  if (item.matchPrefixes.length === 0) return route.path === '/'
  return item.matchPrefixes.some((prefix) => route.path.startsWith(prefix))
}

const showBackToTop = ref(false)
const isPlannerRoute = computed(() => route.path.startsWith('/planner'))

function handleWindowScroll() {
  showBackToTop.value = window.scrollY > 420
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

watch(() => route.fullPath, () => {
  scanLocalSavedTrips()
})

// Service Worker 由 plugins/sw.client.ts 全站註冊（含手冊版型）
const showAccountMenu = ref(false)

async function handleLogout() {
  showAccountMenu.value = false
  await logoutAuth()
}

onMounted(() => {
  scanLocalSavedTrips()
  void fetchMe()
  window.addEventListener('scroll', handleWindowScroll, { passive: true })
  // 刪除／清理行程不換網址，要靠事件重算徽章；storage 事件涵蓋其他分頁的變動
  window.addEventListener(MY_TRIPS_CHANGED_EVENT, scanLocalSavedTrips)
  window.addEventListener('storage', scanLocalSavedTrips)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleWindowScroll)
  window.removeEventListener(MY_TRIPS_CHANGED_EVENT, scanLocalSavedTrips)
  window.removeEventListener('storage', scanLocalSavedTrips)
})
</script>

<template>
  <div class="flex min-h-screen w-full min-w-0 max-w-full flex-col overflow-x-clip bg-[#FAF8F3] pb-14 md:pb-0">
    <!-- 文創手帳風導覽列：白底＋底部 1.5px 炭褐線 -->
    <header class="sticky top-0 z-30 w-full min-w-0 max-w-full border-b-[1.5px] border-[#3D2C24] bg-white">
      <div class="mx-auto flex h-16 w-full min-w-0 max-w-5xl items-center justify-between gap-3 px-4 sm:h-[72px] sm:gap-4 sm:px-8">
        <NuxtLink :to="isPlannerRoute ? '/my-trips' : '/'" class="flex shrink-0 flex-col items-start justify-center gap-1 group whitespace-nowrap leading-none" aria-label="直直走 SmoothWay 首頁">
          <span class="text-[20px] sm:text-[21px] font-medium leading-none tracking-[0.08em] font-bold text-[#3D2C24] whitespace-nowrap">
            直直走
          </span>
          <!-- logo 組字（品牌圖形，不套字級表） -->
          <span class="font-mono-num text-[9px] sm:text-[10px] leading-none uppercase tracking-[0.34em] text-[#736862] group-hover:text-[#3D2C24] transition-colors whitespace-nowrap">
            SMOOTHWAY
          </span>
        </NuxtLink>

        <nav v-if="!isPlannerRoute" class="hidden md:flex items-center gap-1.5" aria-label="主導覽選單">
          <NuxtLink
            v-for="item in navItems"
            :key="item.label"
            :to="item.to"
            class="inline-flex h-9 items-center gap-1.5 rounded-full border-[1.5px] px-3.5 text-label tracking-wide transition-colors"
            :class="
              isNavActive(item)
                ? 'border-[#5E806C] bg-[#DCEFE0] text-[#3D2C24] font-bold'
                : 'border-transparent text-[#736862] hover:text-[#3D2C24]'
            "
          >
            <span>{{ item.label }}</span>
            <span
              v-if="item.badge && item.badge > 0"
              class="font-mono-num rounded-full bg-[#F5E6C4] text-[#3D2C24] px-1.5 py-0.5 text-mini leading-none font-semibold"
            >
              {{ item.badge }}
            </span>
          </NuxtLink>
        </nav>

        <!-- 編輯中收起主導覽防誤觸：只留回我的行程＋自動儲存提示，靠右跟頭像成一組 -->
        <div v-if="isPlannerRoute" class="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
          <NuxtLink
            to="/my-trips"
            class="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#DDD3C4] bg-white px-3.5 text-label font-medium text-[#54473F] transition-colors hover:border-[#4A6B5D] hover:text-[#3D2C24]"
          >
            <span aria-hidden="true">‹</span>
            <span>我的行程</span>
          </NuxtLink>
          <span class="hidden whitespace-nowrap text-mini text-[#736862] min-[440px]:inline">編輯會自動儲存</span>
        </div>

        <!-- 新增行程／登入等寬等高（首頁／我的行程藏新增行程、登入後換頭像則維持自然寬） -->
        <div
          class="items-center gap-1.5 sm:gap-2 shrink-0"
          :class="authUser || hideHeaderCreateTrip ? 'flex' : 'grid grid-cols-2 w-[186px] sm:w-[212px]'"
        >
          <button
            v-if="!hideHeaderCreateTrip"
            type="button"
            class="btn-line h-9 whitespace-nowrap text-mini sm:text-sm"
            :class="authUser ? 'px-4' : 'w-full px-2'"
            @click="showCreateTrip = true"
          >
            <svg aria-hidden="true" class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg>
            新增行程
          </button>
          <!-- Google 登入（選用，登入後跨裝置同步所有行程） -->
          <div v-if="authUser" class="relative">
            <button
              type="button"
              class="w-10 h-10 shrink-0 inline-flex items-center justify-center bg-transparent border-0 p-0"
              :aria-expanded="showAccountMenu"
              :aria-label="`${authUser.name} 的帳號選單`"
              @click="showAccountMenu = !showAccountMenu"
            >
              <img
                v-if="authUser.picture"
                :src="authUser.picture"
                :alt="authUser.name"
                referrerpolicy="no-referrer"
                class="w-9 h-9 aspect-square shrink-0 rounded-full object-cover"
              />
              <span
                v-else
                class="w-9 h-9 aspect-square shrink-0 rounded-full bg-[#4A6B5D] text-white text-sm font-semibold inline-flex items-center justify-center"
              >
                {{ authUser.name.slice(0, 1).toUpperCase() }}
              </span>
            </button>

            <div
              v-if="showAccountMenu"
              class="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-[#DDD3C4] shadow-xl p-3 z-40 text-xs space-y-2.5"
            >
              <div class="pb-2 border-b border-[#EDE6DA] space-y-0.5">
                <p class="font-semibold text-[#3D2C24] min-w-0 break-words">{{ authUser.name }}</p>
                <p class="text-mini text-[#736862] min-w-0 break-words">{{ authUser.email }}</p>
                <p class="text-mini text-[#4A6B5D] pt-0.5">
                  已登入 · 雲端同步 {{ accountTrips.length }} 份行程
                </p>
              </div>
              <button
                type="button"
                class="w-full text-left px-2 py-1.5 rounded-lg text-[#B84A27] hover:bg-[#FDF6F3] transition-colors"
                @click="handleLogout"
              >
                登出帳號
              </button>
            </div>
          </div>

          <!-- 登入狀態還沒確認前先留空位，不要閃「登入」讓已登入的人以為被登出 -->
          <span v-else-if="!authLoaded" aria-hidden="true" class="inline-flex h-9" :class="hideHeaderCreateTrip ? 'w-[76px] sm:w-[84px]' : 'w-full'" />
          <button
            v-else
            type="button"
            class="btn-line h-9 whitespace-nowrap px-2 text-label sm:text-sm"
            :class="isHomePage ? 'px-4' : 'w-full'"
            title="使用 Google 帳號登入，換手機也能同步所有行程"
            @click="loginWithGoogle()"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"/>
              <path fill="#FBBC05" d="M5.28 14.29A7.22 7.22 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z"/>
              <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z"/>
            </svg>
            <span>登入</span>
          </button>
        </div>
      </div>

      <!-- 手機版常駐清爽導覽列（不用找漢堡選單，一秒切換首頁 / 行程攻略 / 我的行程 / 分帳） -->
      <nav
        v-if="!isPlannerRoute"
        class="md:hidden border-t border-[#EDE6DA] bg-white grid grid-cols-5 gap-1 px-4 py-1.5 text-center"
        aria-label="行動版主導覽"
      >
        <NuxtLink
          v-for="item in navItems"
          :key="`mobile-${item.label}`"
          :to="item.to"
          class="flex h-8 items-center justify-center gap-1 rounded-full border-[1.5px] text-xs transition-colors"
          :class="
            isNavActive(item)
              ? 'border-[#5E806C] bg-[#DCEFE0] text-[#3D2C24] font-bold'
              : 'border-transparent text-[#736862]'
          "
        >
          <span>{{ item.mobileLabel }}</span>
          <span
            v-if="item.badge && item.badge > 0"
            class="font-mono-num rounded-full bg-[#F5E6C4] text-[#3D2C24] px-1.5 py-0.5 text-mini leading-none font-semibold"
          >
            {{ item.badge }}
          </span>
        </NuxtLink>
      </nav>
    </header>

    <!-- 主內容區：其他頁還是原本的霧藍灰底（還沒換文創風）；外層米白只露在頁尾下方廣告留白，跟頁尾同色 -->
    <main class="w-full min-w-0 max-w-full flex-1 bg-[#FAF8F3]">
      <slot />
    </main>

    <!-- 文創手帳風頁尾：暖米白底＋頂部 1.5px 炭褐線，只列主要入口與條款 -->
    <footer class="w-full min-w-0 max-w-full border-t-[1.5px] border-[#3D2C24] bg-[#FAF8F3]" :class="isHomePage ? '' : 'mt-10'">
      <div class="mx-auto flex w-full min-w-0 max-w-5xl flex-col gap-5 px-4 sm:px-8" :class="isPlannerRoute ? 'pb-28 pt-6' : 'pb-20 pt-10 sm:py-10'">
        <div class="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div class="space-y-1.5">
            <div class="flex items-baseline gap-2">
              <span class="text-lg font-bold tracking-[0.06em] text-[#3D2C24]">直直走</span>
              <span class="font-mono-num text-mini tracking-[0.2em] text-[#736862]">SMOOTHWAY</span>
            </div>
            <p class="max-w-sm text-mini leading-relaxed text-[#736862]">
              幫你順路排程、不走回頭路。發現景點停業或使用問題，來信
              <a :href="`mailto:${siteContactEmail}?subject=直直走%20使用回饋`" class="text-[#3D2C24] underline underline-offset-4">{{ siteContactEmail }}</a>
            </p>
          </div>
          <nav aria-label="頁尾連結" class="flex flex-wrap gap-x-5 gap-y-2 text-label font-medium text-[#3D2C24]">
            <NuxtLink to="/itinerary" class="underline-offset-4 hover:underline">行程靈感</NuxtLink>
            <NuxtLink to="/guides" class="underline-offset-4 hover:underline">交通票券</NuxtLink>
            <NuxtLink to="/pool" class="underline-offset-4 hover:underline">景點餐廳</NuxtLink>
            <NuxtLink to="/split" class="underline-offset-4 hover:underline">分帳</NuxtLink>
          </nav>
        </div>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#E5DDD0] pt-4">
          <p class="text-mini text-[#736862]">
            {{ siteDisclosure }}
          </p>
          <NuxtLink to="/privacy" class="text-mini text-[#736862] underline-offset-4 hover:text-[#3D2C24] hover:underline">隱私權政策</NuxtLink>
          <NuxtLink to="/terms" class="text-mini text-[#736862] underline-offset-4 hover:text-[#3D2C24] hover:underline">服務條款</NuxtLink>
          <NuxtLink v-if="isAdmin" to="/admin" class="text-mini font-semibold text-[#3D2C24] underline-offset-4 hover:underline">管理後台</NuxtLink>
        </div>
      </div>
    </footer>

    <!-- 回到頂部：右下小圓，浮在複製鈕／規劃器底列上方堆疊，不重疊不擋字 -->
    <button
      v-show="showBackToTop"
      type="button"
      :class="isPlannerRoute ? 'hidden sm:inline-flex' : 'inline-flex'"
      class="fixed right-5 z-30 print:hidden h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[#3D2C24] bg-white font-bold text-[#3D2C24] shadow-[0_2px_0_#3D2C24] transition-colors hover:bg-[#FAF8F3] bottom-[calc(1.25rem+env(safe-area-inset-bottom)+var(--planner-bottom-bar-h,0px)+var(--floating-copy-h,0px))]"
      aria-label="回到頁面頂部"
      title="回到頂部"
      @click="scrollToTop"
    >
      ↑
    </button>

    <!-- 建立新行程：依喜好自動排或空白開始 -->
    <CreateTripSheet :open="showCreateTrip" entry="header_nav" @close="showCreateTrip = false" />

    <!-- 手機版底部固定錨點廣告 -->
    <AdsMobileAnchorAd />
  </div>
</template>
