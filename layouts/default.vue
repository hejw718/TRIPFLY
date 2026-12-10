<script setup lang="ts">
// 全站共用外框：編輯部極簡導覽列、紙感主內容區、頁尾與行動版底部錨點廣告
const route = useRoute()

const navItems = [
  { label: '路線工具', to: '/' },
  { label: '行程誌', to: '/itinerary/busan-1-day-express' },
  { label: '排程工作台', to: '/planner/new' },
  { label: '交通票券', to: '/guides/busan' }
]

// 上線部署後自動註冊 Service Worker，開發環境跳過以免快取干擾熱重載
onMounted(() => {
  if (!import.meta.dev && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  }
})
</script>

<template>
  <div class="min-h-screen flex flex-col pb-14 md:pb-0">
    <!-- 現代清爽頂部導覽列 -->
    <header class="sticky top-0 z-30 border-b border-zinc-200/75 bg-white/90 backdrop-blur-md">
      <div class="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
        <NuxtLink to="/" class="flex items-center gap-2.5 group">
          <img
            src="/icons/icon-192.png"
            alt="旅跡 TripFly"
            class="h-8 w-8 rounded-xl border border-zinc-200 object-cover shadow-xs"
          />
          <div class="flex items-baseline gap-2">
            <span class="text-lg tracking-tight text-zinc-900">
              旅跡
            </span>
            <span class="font-mono-num text-[11px] uppercase tracking-[0.16em] text-zinc-400 group-hover:text-[#E85D4A] transition-colors">
              TRIPFLY
            </span>
          </div>
        </NuxtLink>

        <nav class="hidden md:flex items-center gap-1.5" aria-label="主導覽選單">
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="rounded-full px-3.5 py-1.5 text-[13px] transition-colors"
            :class="
              route.path === item.to ||
              (item.to !== '/' && route.path.startsWith(item.to.split('/').slice(0, 2).join('/')))
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
            "
          >
            {{ item.label }}
          </NuxtLink>
        </nav>

        <NuxtLink
          to="/planner/new"
          class="inline-flex items-center rounded-full bg-[#E85D4A] hover:bg-[#D64B38] text-white text-xs tracking-wide px-4 py-2 transition-colors shadow-xs"
        >
          開始排行程
        </NuxtLink>
      </div>
    </header>

    <!-- 主內容區 -->
    <main class="flex-1">
      <slot />
    </main>

    <!-- 編輯部風格頁尾 -->
    <footer class="mt-20 border-t border-[#E7E2D9] bg-[#F4F0E8]">
      <div class="max-w-6xl mx-auto px-5 sm:px-8 py-12 grid grid-cols-1 md:grid-cols-12 gap-8 text-sm">
        <div class="md:col-span-5 space-y-2.5">
          <div class="flex items-baseline gap-2">
            <span class="font-editorial text-lg font-bold text-[#1C1917]">旅跡</span>
            <span class="font-mono-num text-[11px] tracking-[0.18em] text-[#78716C]">TRIPFLY</span>
          </div>
          <p class="text-xs text-[#57534E] leading-relaxed max-w-sm">
            專為亞洲自由行設計的順路排程與實戰路線索引。無需註冊帳號，從攻略閱讀到拖曳微調一次完成。
          </p>
        </div>

        <div class="md:col-span-4 space-y-2.5">
          <p class="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#78716C]">
            公開行程索引
          </p>
          <ul class="space-y-2 text-xs text-[#44403C]">
            <li>
              <NuxtLink to="/itinerary/busan-1-day-express" class="hover:text-[#1E4D40] underline-offset-4 hover:underline">
                釜山一日快閃購物與海景路線
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/itinerary/kansai-5-days-classic" class="hover:text-[#1E4D40] underline-offset-4 hover:underline">
                京阪神 5 天 4 夜新手經典路線
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/itinerary/shikoku-5-days-family" class="hover:text-[#1E4D40] underline-offset-4 hover:underline">
                四國 5 天 4 夜孝親溫泉慢旅
              </NuxtLink>
            </li>
          </ul>
        </div>

        <div class="md:col-span-3 space-y-2.5">
          <p class="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#78716C]">
            交通指南與工具
          </p>
          <ul class="space-y-2 text-xs text-[#44403C]">
            <li>
              <NuxtLink to="/guides/busan" class="hover:text-[#1E4D40] underline-offset-4 hover:underline">
                釜山機場與交通票券比較
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/guides/osaka-kyoto" class="hover:text-[#1E4D40] underline-offset-4 hover:underline">
                關西機場至大阪／京都交通比較
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/planner/new" class="hover:text-[#1E4D40] underline-offset-4 hover:underline">
                互動式排程工作台
              </NuxtLink>
            </li>
            <li>
              <a href="/sitemap.xml" class="hover:text-[#1E4D40] underline-offset-4 hover:underline">
                Sitemap XML
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>

    <!-- 手機版底部固定錨點廣告 -->
    <AdsMobileAnchorAd />
  </div>
</template>
