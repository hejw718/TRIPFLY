<script setup lang="ts">
// 全站共用外框：編輯部極簡導覽列（支援手機版常駐次導覽）、本機已存行程智慧直達與頁尾
const route = useRoute()

const savedTripsCount = ref(0)
const latestSavedTripId = ref('')

function scanLocalSavedTrips() {
  if (!import.meta.client) return
  const prefix = 'tripfly_planner_v2_'
  let count = 0
  let bestId = ''
  let bestStops = -1
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key || !key.startsWith(prefix)) continue
      const id = key.slice(prefix.length)
      const raw = localStorage.getItem(key)
      if (!raw) continue
      try {
        const parsed = JSON.parse(raw) as { days?: Array<{ placeIds?: string[] }> }
        if (!parsed || !Array.isArray(parsed.days)) continue
        const stops = parsed.days.reduce(
          (sum, d) => sum + (Array.isArray(d.placeIds) ? d.placeIds.length : 0),
          0
        )
        count += 1
        if (stops > bestStops || (stops === bestStops && id !== 'new')) {
          bestStops = stops
          bestId = id
        }
      } catch {
        // 略過異常資料
      }
    }
  } catch {
    // 忽略無痕模式錯誤
  }
  savedTripsCount.value = count
  latestSavedTripId.value = bestId
}

const myTripsLink = computed(() =>
  latestSavedTripId.value ? `/planner/${latestSavedTripId.value}` : '/planner/new'
)

const navItems = computed(() => [
  { label: '首頁', to: '/', matchPrefix: '' },
  { label: '行程攻略', to: '/itinerary/busan-1-day-express', matchPrefix: '/itinerary' },
  { label: '我的行程', to: myTripsLink.value, matchPrefix: '/planner', badge: savedTripsCount.value },
  { label: '機場與交通', to: '/guides/busan', matchPrefix: '/guides' }
])

function isNavActive(item: { to: string; matchPrefix: string }): boolean {
  if (!item.matchPrefix) return route.path === '/'
  return route.path.startsWith(item.matchPrefix)
}

const showBackToTop = ref(false)

function handleWindowScroll() {
  showBackToTop.value = window.scrollY > 420
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

watch(() => route.fullPath, () => {
  scanLocalSavedTrips()
})

// 上線部署後自動註冊 Service Worker，開發環境跳過以免快取干擾熱重載
onMounted(() => {
  scanLocalSavedTrips()
  if (!import.meta.dev && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  }
  window.addEventListener('scroll', handleWindowScroll, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleWindowScroll)
})
</script>

<template>
  <div class="min-h-screen flex flex-col pb-14 md:pb-0">
    <!-- 北歐霧藍清爽導覽列 -->
    <header class="sticky top-0 z-30 border-b border-[#D7E1E8]/90 bg-white/92 backdrop-blur-md">
      <div class="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <NuxtLink to="/" class="flex items-baseline gap-2.5 group">
          <span class="text-lg tracking-[0.06em] text-[#1E3240]">
            旅跡
          </span>
          <span class="font-mono-num text-[11px] uppercase tracking-[0.2em] text-[#7B91A1] group-hover:text-[#4A6B5D] transition-colors">
            TRIPFLY
          </span>
        </NuxtLink>

        <nav class="hidden md:flex items-center gap-7" aria-label="主導覽選單">
          <NuxtLink
            v-for="item in navItems"
            :key="item.label"
            :to="item.to"
            class="inline-flex items-center gap-1.5 text-[13px] tracking-wide transition-colors py-1 border-b"
            :class="
              isNavActive(item)
                ? 'border-[#1E3240] text-[#1E3240] font-medium'
                : 'border-transparent text-[#5D7485] hover:text-[#1E3240]'
            "
          >
            <span>{{ item.label }}</span>
            <span
              v-if="item.badge && item.badge > 0"
              class="font-mono-num rounded-full bg-[#E3ECE6] text-[#4A6B5D] px-1.5 py-0.5 text-[10px] leading-none font-semibold"
            >
              {{ item.badge }}
            </span>
          </NuxtLink>
        </nav>

        <NuxtLink
          to="/planner/new"
          class="btn btn-brand btn-pill btn-sm shrink-0"
        >
          ＋ 新增行程
        </NuxtLink>
      </div>

      <!-- 手機版常駐清爽導覽列（不用找漢堡選單，一秒切換首頁 / 範本 / 我的行程 / 交通） -->
      <nav
        class="md:hidden border-t border-[#E6EEF3] bg-white/95 grid grid-cols-4 text-center"
        aria-label="行動版主導覽"
      >
        <NuxtLink
          v-for="item in navItems"
          :key="`mobile-${item.label}`"
          :to="item.to"
          class="py-2.5 text-xs transition-colors flex items-center justify-center gap-1 border-b-2"
          :class="
            isNavActive(item)
              ? 'border-[#1E3240] text-[#1E3240] font-semibold bg-[#F4F7F9]/60'
              : 'border-transparent text-[#5D7485]'
          "
        >
          <span>{{ item.label }}</span>
          <span
            v-if="item.badge && item.badge > 0"
            class="font-mono-num rounded-full bg-[#E3ECE6] text-[#4A6B5D] px-1.5 py-0.5 text-[9.5px] leading-none font-semibold"
          >
            {{ item.badge }}
          </span>
        </NuxtLink>
      </nav>
    </header>

    <!-- 主內容區 -->
    <main class="flex-1">
      <slot />
    </main>

    <!-- 北歐霧藍清爽頁尾 -->
    <footer class="mt-24 border-t border-[#D7E1E8] bg-white">
      <div class="max-w-5xl mx-auto px-5 sm:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-8 text-sm">
        <div class="md:col-span-5 space-y-3">
          <div class="flex items-baseline gap-2">
            <span class="text-lg tracking-[0.06em] text-[#1E3240]">旅跡</span>
            <span class="font-mono-num text-[11px] tracking-[0.2em] text-[#7B91A1]">TRIPFLY</span>
          </div>
          <p class="text-xs text-[#5D7485] leading-relaxed max-w-sm">
            由熱愛日韓自由行的獨立團隊持續維護，專注順路排程與實訪動線整理。免登入即可排行程，資料自動存在本機，並支援雲端共編與 Excel 匯出。
          </p>
          <div class="pt-1 space-y-1 text-xs text-[#5D7485]">
            <p class="font-medium text-[#1E3240]">聯絡與問題回報</p>
            <p>
              發現景點停業、路線建議或使用問題？歡迎來信
              <a
                href="mailto:hello@tripfly.app?subject=TripFly%20使用回饋"
                class="text-[#4A6B5D] hover:text-[#1E3240] underline underline-offset-4"
              >
                hello@tripfly.app
              </a>
            </p>
          </div>
        </div>

        <div class="md:col-span-4 space-y-2.5">
          <p class="text-xs font-semibold text-[#7B91A1]">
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
                京阪神 5 天 4 夜新手經典路線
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
          <p class="text-xs font-semibold text-[#7B91A1]">
            交通與工具
          </p>
          <ul class="space-y-2 text-xs text-[#3C5464]">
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
              <NuxtLink to="/planner/new" class="hover:text-[#4A6B5D] underline-offset-4 hover:underline">
                我的行程（從空白開始）
              </NuxtLink>
            </li>
            <li>
              <a href="/sitemap.xml" class="hover:text-[#4A6B5D] underline-offset-4 hover:underline">
                Sitemap XML
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>

    <!-- 回到頂部懸浮按鈕（手機移至左下角避開站點卡片右側按鈕，桌機維持右下角） -->
    <button
      v-show="showBackToTop"
      type="button"
      class="btn btn-brand btn-pill btn-square fixed bottom-6 left-4 md:bottom-8 md:left-auto md:right-8 z-30 min-w-[44px] min-h-[44px] print:hidden"
      aria-label="回到頁面頂部"
      title="回到頂部"
      @click="scrollToTop"
    >
      ↑
    </button>

    <!-- 手機版底部固定錨點廣告 -->
    <AdsMobileAnchorAd />
  </div>
</template>
