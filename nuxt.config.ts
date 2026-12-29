// Nuxt 核心設定檔：啟用伺服器端渲染、靜態路由預渲染與字體載入
export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: false },
  modules: ['@nuxtjs/tailwindcss'],
  css: ['~/assets/css/main.css'],
  // CSS 走外部雜湊檔（瀏覽器/SW 快取），不要每份 HTML 內嵌 330KB entry styles：
  // 動態 SSR 頁（planner/my-trips）曾因此在 Worker 資源上限邊緣回 500，
  // 公開頁靠 ISR 快取才沒事。外部 CSS 首次多一個請求，之後快取命中。
  features: { inlineStyles: false },

  runtimeConfig: {
    // 伺服器端專用密鑰（絕不暴露到前端）：供精準即時交通路線、地點搜尋與 Google OAuth 登入使用
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
    odsayApiKey: process.env.ODSAY_API_KEY || '',
    kakaoRestApiKey: process.env.KAKAO_REST_API_KEY || '',
    googleClientId: process.env.GOOGLE_CLIENT_ID || '',
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    authSessionSecret: process.env.AUTH_SESSION_SECRET || '',
    public: {
      // 正式網站網域（未來綁定獨立網域時只需於環境變數設定 NUXT_PUBLIC_SITE_URL）
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'https://tripfly.pages.dev',
      // CARTO Basemaps 正式 API Key（消除地圖圖磚浮水印，建議於 CARTO Dashboard 綁定網域限制）
      cartoApiKey: process.env.NUXT_PUBLIC_CARTO_API_KEY || 'cb1_5o3j_1_a3c4c446fb1ff91a29867bd7',
      // Google Tag Manager 容器 ID
      gtmId: process.env.NUXT_PUBLIC_GTM_ID || 'GTM-W66NHL7Z',
      // Google Analytics 4 評估 ID：自訂漏斗事件用 gtag 直送（GTM 容器沒有對應代碼，
      // 只推 dataLayer 事件不會進 GA，2026-12-28 查證），所以預設要填、不能留空
      gaMeasurementId: process.env.NUXT_PUBLIC_GA_MEASUREMENT_ID || 'G-PV0P6JNHB8',
      // Google AdSense 發布商 ID（例如 ca-pub-xxxxxxxxxxxxxxxx）與各版位 Slot ID
      adsenseClientId: process.env.NUXT_PUBLIC_ADSENSE_CLIENT_ID || '',
      adsenseSlotHero: process.env.NUXT_PUBLIC_ADSENSE_SLOT_HERO || '',
      adsenseSlotInArticle: process.env.NUXT_PUBLIC_ADSENSE_SLOT_IN_ARTICLE || '',
      adsenseSlotSidebar: process.env.NUXT_PUBLIC_ADSENSE_SLOT_SIDEBAR || '',
      adsenseSlotMobileAnchor: process.env.NUXT_PUBLIC_ADSENSE_SLOT_MOBILE_ANCHOR || ''
    }
  },

  app: {
    // 換頁淡入淡出（樣式在 main.css 的 .page-*）：舊頁先淡出、新頁稍微上滑淡入，不會硬切
    pageTransition: { name: 'page', mode: 'out-in' },
    head: {
      htmlAttrs: {
        lang: 'zh-Hant'
      },
      titleTemplate: '%s — 直直走 SmoothWay',
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/icons/favicon-32.png' },
        { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/icons/favicon-16.png' },
        { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/icons/icon-192.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/icons/apple-touch-icon.png' },
        // ZevHei 字體 CSS 231KB 不擋首屏渲染：preload 後 onload 轉 stylesheet，
        // font-display: swap 已在字體 CSS 內，先用系統字體顯示再換上
        {
          rel: 'preload',
          as: 'style',
          href: '/fonts/zev-hei-tc/css/zevheitc_n.css',
          onload: "this.onload=null;this.rel='stylesheet'"
        },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,400..600&display=swap'
        }
      ],
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#1E3240' },
        { name: 'referrer', content: 'strict-origin-when-cross-origin' },
        { property: 'og:site_name', content: '直直走 SmoothWay' },
        { property: 'og:type', content: 'website' },
        { name: 'twitter:card', content: 'summary_large_image' },
        ...(process.env.NUXT_PUBLIC_ADSENSE_CLIENT_ID
          ? [
              {
                name: 'google-adsense-account',
                content: process.env.NUXT_PUBLIC_ADSENSE_CLIENT_ID
              }
            ]
          : []),
        {
          name: 'description',
          content: '免登入快速排行程、順路動線試算與實戰旅遊攻略，打造最省時的自由行規劃體驗。'
        }
      ],
      script: [
        // Travelpayouts Drive：網站身分驗證與訂房連結點擊統計。
        // 自動換連結、推薦區塊等功能在 Travelpayouts 後台全部關閉，只留驗證用途，
        // 連結由 config/affiliates.ts 手動接，不要讓它改現有 Klook／KKday／Trip.com 連結。
        {
          innerHTML:
            '(function () { var script = document.createElement("script"); script.async = 1; script.setAttribute("data-cmp-ab", "2"); script.src = "https://tp-em.com/NjE5Nzgw.js?t=619780"; document.head.appendChild(script); })();',
          'data-cmp-ab': '2',
          'data-noptimize': '1',
          'data-cfasync': 'false',
          'data-wpfc-render': 'false',
          'data-no-defer': '1'
        },
        ...(process.env.NUXT_PUBLIC_ADSENSE_CLIENT_ID
          ? [
              {
                src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${process.env.NUXT_PUBLIC_ADSENSE_CLIENT_ID}`,
                async: true,
                crossorigin: 'anonymous' as const
              }
            ]
          : [])
      ],
      // 不放 GTM noscript iframe：它繞過 Consent Mode，且網站本來就需要 JS 才能用
      noscript: []
    }
  },

  // 針對公開行程頁與城市指南頁啟用預渲染或增量靜態策略
  routeRules: {
    // 首頁與行程攻略列表要即時反映旅人新投稿，不預渲染、不長快取
    '/': { ssr: true },
    '/itinerary': { ssr: true },
    '/itinerary/shikoku-5-days-family': { redirect: { to: '/itinerary/shikoku-3-days-family', statusCode: 301 } },
    '/itinerary/**': { isr: 60 },
    '/guides/**': { isr: 3600 },
    // 景點池只有 commit 才會變、沒有使用者資料，全站最該快取；
    // 沒快取時每次請求都在 Worker SSR 91 張卡＋整包地點資料，跟規劃器同一個 500 模式
    '/pool': { isr: 3600 },
    '/pool/**': { isr: 3600 },
    // 規劃器與我的行程的資料都在這台裝置／登入帳號（localStorage＋API），
    // SSR 只能先產一份空殼再等前端換成真資料，還要 Worker 每次跑完整個
    // 規劃器 bundle 渲染 340KB HTML，線上曾因此回 500（公開頁靠 ISR 快取沒事）。
    // 這兩頁不需要 SEO（我的行程 noindex、規劃器標題通用），改前端渲染避開。
    '/planner/**': { ssr: false },
    '/my-trips': { ssr: false },
    // 分帳本：資料要分帳金鑰（#key= 只在瀏覽器）才讀得到，伺服器先渲染沒有意義
    '/split': { ssr: false },
    '/split/**': { ssr: false },
    '/trip/**': { ssr: true }
  },

  nitro: {
    prerender: {
      routes: [
        '/itinerary/busan-1-day-express',
        '/itinerary/kansai-5-days-classic',
        '/itinerary/shikoku-3-days-family',
        '/guides/busan',
        '/guides/osaka-kyoto'
      ]
    }
  }
})
