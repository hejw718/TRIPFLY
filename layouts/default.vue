<script setup lang="ts">
import CreateTripSheet from '~/components/planner/CreateTripSheet.vue'
import { listMyTrips, MY_TRIPS_CHANGED_EVENT } from '~/utils/myTrips'

// 全站共用外框：編輯部極簡導覽列（支援手機版常駐次導覽）、本機已存行程智慧直達與頁尾
const route = useRoute()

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

// 「我的行程」一律進列表頁，不要直跳某一篇，否則其他行程找不到入口
const navItems = computed(() => [
  { label: '首頁', to: '/', matchPrefixes: [] as string[] },
  { label: '行程攻略', to: '/itinerary', matchPrefixes: ['/itinerary'] },
  { label: '景點餐廳', to: '/pool', matchPrefixes: ['/pool'] },
  {
    label: '我的行程',
    to: '/my-trips',
    matchPrefixes: ['/my-trips', '/planner'],
    badge: savedTripsCount.value
  },
  // 分帳不用先有行程，獨立入口
  { label: '分帳', to: '/split', matchPrefixes: ['/split'] }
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
  <div class="flex min-h-screen w-full min-w-0 max-w-full flex-col overflow-x-clip pb-14 md:pb-0">
    <!-- 北歐霧藍清爽導覽列 -->
    <header class="sticky top-0 z-30 w-full min-w-0 max-w-full border-b border-[#E6EEF3]/70 bg-white/85 backdrop-blur-md">
      <div class="mx-auto flex h-16 w-full min-w-0 max-w-5xl items-center justify-between gap-3 px-4 sm:h-[72px] sm:gap-4 sm:px-8">
        <NuxtLink :to="isPlannerRoute ? '/my-trips' : '/'" class="flex shrink-0 flex-col items-start justify-center gap-1 group whitespace-nowrap leading-none" aria-label="直直走 SmoothWay 首頁">
          <span class="text-[20px] sm:text-[21px] font-medium leading-none tracking-[0.08em] text-[#1E3240] whitespace-nowrap">
            直直走
          </span>
          <!-- logo 組字（品牌圖形，不套字級表） -->
          <span class="font-mono-num text-[9px] sm:text-[10px] leading-none uppercase tracking-[0.34em] text-[#566C7C] group-hover:text-[#4A6B5D] transition-colors whitespace-nowrap">
            SMOOTHWAY
          </span>
        </NuxtLink>

        <nav v-if="!isPlannerRoute" class="hidden md:flex items-center gap-7" aria-label="主導覽選單">
          <NuxtLink
            v-for="item in navItems"
            :key="item.label"
            :to="item.to"
            class="inline-flex items-center gap-1.5 text-label tracking-wide transition-colors py-1 border-b"
            :class="
              isNavActive(item)
                ? 'border-[#1E3240] text-[#1E3240] font-medium'
                : 'border-transparent text-[#566C7C] hover:text-[#1E3240]'
            "
          >
            <span>{{ item.label }}</span>
            <span
              v-if="item.badge && item.badge > 0"
              class="font-mono-num rounded-full bg-[#E3ECE6] text-[#4A6B5D] px-1.5 py-0.5 text-mini leading-none font-semibold"
            >
              {{ item.badge }}
            </span>
          </NuxtLink>
        </nav>

        <!-- 編輯中收起主導覽防誤觸：只留回我的行程＋自動儲存提示，靠右跟頭像成一組 -->
        <div v-if="isPlannerRoute" class="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
          <NuxtLink
            to="/my-trips"
            class="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#D7E1E8] bg-white px-3.5 text-label font-medium text-[#3C5464] transition-colors hover:border-[#4A6B5D] hover:text-[#1E3240]"
          >
            <span aria-hidden="true">‹</span>
            <span>我的行程</span>
          </NuxtLink>
          <span class="hidden whitespace-nowrap text-mini text-[#566C7C] min-[440px]:inline">編輯會自動儲存</span>
        </div>

        <!-- 新增行程／登入等寬等高（首頁／我的行程藏新增行程、登入後換頭像則維持自然寬） -->
        <div
          class="items-center gap-1.5 sm:gap-2 shrink-0"
          :class="authUser || hideHeaderCreateTrip ? 'flex' : 'grid grid-cols-2 w-[186px] sm:w-[212px]'"
        >
          <button
            v-if="!hideHeaderCreateTrip"
            type="button"
            class="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-full border border-[#C9DDD2] bg-[#EAF2EE] text-mini sm:text-sm font-medium text-[#2F5546] transition-colors hover:bg-[#DDEBE3]"
            :class="authUser ? 'px-4' : 'w-full px-2'"
            @click="showCreateTrip = true"
          >
            ＋ 新增行程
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
              class="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-[#D7E1E8] shadow-xl p-3 z-40 text-xs space-y-2.5"
            >
              <div class="pb-2 border-b border-[#E6EEF3] space-y-0.5">
                <p class="font-semibold text-[#1E3240] min-w-0 break-words">{{ authUser.name }}</p>
                <p class="text-mini text-[#566C7C] min-w-0 break-words">{{ authUser.email }}</p>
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
            class="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-transparent bg-transparent hover:bg-[#F4F7F9] px-2 text-label sm:text-sm text-[#566C7C] transition-colors"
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
        class="md:hidden border-t border-[#EEF3F6] bg-white/80 grid grid-cols-5 text-center"
        aria-label="行動版主導覽"
      >
        <NuxtLink
          v-for="item in navItems"
          :key="`mobile-${item.label}`"
          :to="item.to"
          class="py-2 text-xs transition-colors flex items-center justify-center gap-1 border-b"
          :class="
            isNavActive(item)
              ? 'border-[#4A6B5D] text-[#1E3240] font-medium'
              : 'border-transparent text-[#566C7C]'
          "
        >
          <span>{{ item.label === '我的行程' ? '行程' : item.label }}</span>
          <span
            v-if="item.badge && item.badge > 0"
            class="font-mono-num rounded-full bg-[#E3ECE6] text-[#4A6B5D] px-1.5 py-0.5 text-mini leading-none font-semibold"
          >
            {{ item.badge }}
          </span>
        </NuxtLink>
      </nav>
    </header>

    <!-- 主內容區 -->
    <main class="w-full min-w-0 max-w-full flex-1">
      <slot />
    </main>

    <!-- 北歐霧藍清爽頁尾 -->
    <footer class="mt-10 w-full min-w-0 max-w-full border-t border-[#D7E1E8] bg-white">
      <div class="mx-auto grid w-full min-w-0 max-w-5xl grid-cols-1 gap-8 px-4 text-sm sm:px-8 md:grid-cols-12" :class="isPlannerRoute ? 'py-8' : 'py-14'">
        <div class="md:col-span-5 space-y-3">
          <div class="flex items-baseline gap-2">
            <span class="text-lg tracking-[0.06em] text-[#1E3240]">直直走</span>
            <span class="font-mono-num text-mini tracking-[0.2em] text-[#566C7C]">SMOOTHWAY</span>
          </div>
          <p class="text-xs text-[#566C7C] leading-relaxed max-w-sm">
            直直走由熱愛自由行的小團隊維護，幫你順路排程、不走回頭路。行程攻略都在這裡，免登入就能排行程，還能邀旅伴共編、匯出 Excel。
          </p>
          <div class="pt-1 space-y-1 text-xs text-[#566C7C]">
            <p class="font-medium text-[#1E3240]">聯絡與問題回報</p>
            <p>
              發現景點停業、路線建議或使用問題？歡迎來信
              <a
                href="mailto:smoothwaytw@gmail.com?subject=直直走%20使用回饋"
                class="text-[#4A6B5D] hover:text-[#1E3240] underline underline-offset-4"
              >
                smoothwaytw@gmail.com
              </a>
            </p>
          </div>
        </div>

        <div class="md:col-span-4 space-y-2.5">
          <p class="text-xs font-semibold text-[#566C7C]">
            精選行程攻略
          </p>
          <ul class="space-y-2 text-xs text-[#3C5464]">
            <li>
              <NuxtLink to="/itinerary/busan-1-day-express" class="hover:text-[#4A6B5D] underline-offset-4 hover:underline">
                釜山一日快閃購物與海景路線
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/itinerary/kansai-5-days-classic" class="hover:text-[#4A6B5D] underline-offset-4 hover:underline">
                大阪＋京都 5 天 4 夜新手經典路線
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/itinerary/shikoku-3-days-family" class="hover:text-[#4A6B5D] underline-offset-4 hover:underline">
                四國 3 天 2 夜孝親溫泉慢旅
              </NuxtLink>
            </li>
          </ul>
        </div>

        <div class="md:col-span-3 space-y-2.5">
          <p class="text-xs font-semibold text-[#566C7C]">
            交通與工具
          </p>
          <ul class="space-y-2 text-xs text-[#3C5464]">
            <li>
              <NuxtLink to="/guides" class="hover:text-[#4A6B5D] underline-offset-4 hover:underline">
                機場與交通・城市攻略
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/guides/busan" class="hover:text-[#4A6B5D] underline-offset-4 hover:underline">
                釜山機場與交通票券比較
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/guides/osaka-kyoto" class="hover:text-[#4A6B5D] underline-offset-4 hover:underline">
                關西機場至大阪／京都交通比較
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/pool" class="hover:text-[#4A6B5D] underline-offset-4 hover:underline">
                景點餐廳清單
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/my-trips" class="hover:text-[#4A6B5D] underline-offset-4 hover:underline">
                我的行程（全部列表）
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/split" class="hover:text-[#4A6B5D] underline-offset-4 hover:underline">
                旅行分帳（不用排行程也能用）
              </NuxtLink>
            </li>
            <li>
              <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" class="hover:text-[#4A6B5D] underline-offset-4 hover:underline">
                Sitemap XML
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div class="mx-auto flex w-full min-w-0 max-w-5xl flex-wrap items-center gap-x-4 gap-y-1 px-4 pb-8 sm:px-8">
        <p class="text-mini text-[#9DB2C0]">
          喜歡這份行程的話，透過連結訂購就是支持直直走繼續免費做下去，價格跟自己去買一樣。
        </p>
        <NuxtLink to="/privacy" class="text-mini text-[#566C7C] underline-offset-4 hover:text-[#4A6B5D] hover:underline">
          隱私權政策
        </NuxtLink>
        <NuxtLink to="/terms" class="text-mini text-[#566C7C] underline-offset-4 hover:text-[#4A6B5D] hover:underline">
          服務條款
        </NuxtLink>
        <NuxtLink v-if="isAdmin" to="/admin" class="text-mini font-semibold text-[#4A6B5D] underline-offset-4 hover:underline">
          管理後台
        </NuxtLink>
      </div>
    </footer>

    <!-- 回到頂部：右下小圓，浮在複製鈕／規劃器底列上方堆疊，不重疊不擋字 -->
    <button
      v-show="showBackToTop"
      type="button"
      :class="isPlannerRoute ? 'hidden sm:inline-flex' : 'inline-flex'"
      class="fixed right-5 z-30 print:hidden h-10 w-10 items-center justify-center rounded-full border border-[#D7E1E8] bg-white/90 text-[#3C5464] shadow-sm backdrop-blur transition-colors hover:bg-white bottom-[calc(1.25rem+env(safe-area-inset-bottom)+var(--planner-bottom-bar-h,0px)+var(--floating-copy-h,0px))]"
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
