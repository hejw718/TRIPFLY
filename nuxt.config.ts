// Nuxt 核心設定檔：啟用伺服器端渲染、靜態路由預渲染與字體載入
export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: false },
  modules: ['@nuxtjs/tailwindcss'],
  css: ['~/assets/css/main.css'],

  runtimeConfig: {
    public: {
      // Google Analytics 4 評估 ID（例如 G-XXXXXXXXXX，可於 Cloudflare Pages 環境變數設定）
      gaMeasurementId: process.env.NUXT_PUBLIC_GA_MEASUREMENT_ID || '',
      // Google AdSense 發布商 ID（例如 ca-pub-xxxxxxxxxxxxxxxx）與各版位 Slot ID
      adsenseClientId: process.env.NUXT_PUBLIC_ADSENSE_CLIENT_ID || '',
      adsenseSlotHero: process.env.NUXT_PUBLIC_ADSENSE_SLOT_HERO || '',
      adsenseSlotInArticle: process.env.NUXT_PUBLIC_ADSENSE_SLOT_IN_ARTICLE || '',
      adsenseSlotSidebar: process.env.NUXT_PUBLIC_ADSENSE_SLOT_SIDEBAR || '',
      adsenseSlotMobileAnchor: process.env.NUXT_PUBLIC_ADSENSE_SLOT_MOBILE_ANCHOR || ''
    }
  },

  app: {
    head: {
      htmlAttrs: {
        lang: 'zh-Hant'
      },
      titleTemplate: '%s — 旅跡 TripFly',
      link: [
        { rel: 'icon', type: 'image/png', href: '/icons/icon-192.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/icons/apple-touch-icon.png' },
        { rel: 'manifest', href: '/manifest.json' },
        { rel: 'stylesheet', href: '/fonts/zev-hei-tc/css/zevheitc_n.css' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,400..700&family=Huninn&family=Noto+Sans+TC:wght@400;500;600;700&display=swap'
        }
      ],
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#F2A497' },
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
        ...(process.env.NUXT_PUBLIC_ADSENSE_CLIENT_ID
          ? [
              {
                src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${process.env.NUXT_PUBLIC_ADSENSE_CLIENT_ID}`,
                async: true,
                crossorigin: 'anonymous'
              }
            ]
          : [])
      ]
    }
  },

  // 針對公開行程頁與城市指南頁啟用預渲染或增量靜態策略
  routeRules: {
    '/': { prerender: true },
    '/itinerary/**': { isr: 3600 },
    '/guides/**': { isr: 3600 },
    '/planner/**': { ssr: true }
  },

  nitro: {
    prerender: {
      routes: [
        '/',
        '/sitemap.xml',
        '/itinerary/busan-1-day-express',
        '/itinerary/kansai-5-days-classic',
        '/itinerary/shikoku-5-days-family',
        '/guides/busan',
        '/guides/osaka-kyoto'
      ]
    }
  }
})
