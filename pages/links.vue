<script setup lang="ts">
import { buildAffiliateUrl } from '~/config/affiliates'

const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')

/** 台北時區今日 YYYY-MM-DD，用於自動隱藏過期活動連結 */
function taipeiTodayYmd(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date())
  const get = (t: string) => parts.find((p) => p.type === t)?.value || ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

useSeoMeta({
  title: '連結 — 直直走 SmoothWay',
  description: '直直走 SmoothWay 所有連結都在這裡：開始排行程、景點餐廳清單、Taiwan PASS 與社群帳號。',
  ogTitle: '連結 — 直直走 SmoothWay',
  ogDescription: '把你的行程丟進來排順，不走回頭路。',
  ogUrl: `${siteUrl}/links`,
  ogType: 'website'
})

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/links` }]
})

interface BioLinkItem {
  title: string
  desc: string
  href: string
  external: boolean
  sponsored: boolean
  primary: boolean
  /** 選填 YYYY-MM-DD；過期隔天自動從頁面隱藏，不留過期活動 */
  expiresAt?: string
}

const ALL_LINKS: BioLinkItem[] = [
  {
    title: '開始排行程',
    desc: '把想去的地方丟進來，幫你排順不繞路',
    href: '/',
    external: false,
    sponsored: false,
    primary: true
  },
  {
    title: '日韓景點餐廳清單',
    desc: '正餐、甜點咖啡、一人友善一次找齊',
    href: '/pool',
    external: false,
    sponsored: false,
    primary: false
  },
  {
    title: 'Taiwan PASS 台鐵版',
    desc: '台鐵 3 日＋都會捷運＋景區接駁套票',
    href: buildAffiliateUrl('Klook', 'https://www.klook.com/zh-TW/activity/122041', 'links_taiwan_pass'),
    external: true,
    sponsored: true,
    primary: false,
    expiresAt: '2026-12-31'
  },
  {
    title: 'Instagram',
    desc: '@smoothwaytw',
    href: 'https://www.instagram.com/smoothwaytw',
    external: true,
    sponsored: false,
    primary: false
  },
  {
    title: 'Threads',
    desc: '@smoothwaytw',
    href: 'https://www.threads.net/@smoothwaytw',
    external: true,
    sponsored: false,
    primary: false
  }
]

const links = computed(() => {
  const today = taipeiTodayYmd()
  return ALL_LINKS.filter((item) => !item.expiresAt || item.expiresAt >= today)
})
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-md px-5 py-10 sm:px-8 sm:py-12">
    <div class="text-center">
      <img
        src="/illustrations/home/suitcase.webp"
        alt=""
        aria-hidden="true"
        width="128"
        height="128"
        class="mx-auto mb-3 h-24 w-24 object-contain sm:h-28 sm:w-28"
      >
      <p class="font-mono-num text-mini font-semibold tracking-[0.22em] text-[#4A6B5D]">
        SMOOTHWAY
      </p>
      <h1 class="mt-1 text-page font-bold text-[#3D2C24]">直直走</h1>
      <p class="mt-2 text-desc leading-relaxed text-[#736862]">
        把你的行程丟進來排順，不走回頭路
      </p>
    </div>

    <div class="mt-8 space-y-3">
      <component
        :is="link.external ? 'a' : 'NuxtLink'"
        v-for="link in links"
        :key="link.title"
        :href="link.external ? link.href : undefined"
        :to="link.external ? undefined : link.href"
        :target="link.external ? '_blank' : undefined"
        :rel="link.external ? (link.sponsored ? 'noopener noreferrer sponsored' : 'noopener noreferrer') : undefined"
        class="block px-5 py-4 text-center transition"
        :class="link.primary
          ? 'btn-ink doodle-press !block !rounded-[20px] !py-4'
          : 'doodle-card-sm doodle-press !rounded-[20px] text-[#3D2C24] hover:border-[#4A6B5D]'"
      >
        <span class="block text-body font-bold">{{ link.title }}</span>
        <span
          class="mt-1 block text-mini"
          :class="link.primary ? 'text-white/80' : 'text-[#736862]'"
        >{{ link.desc }}</span>
      </component>
    </div>
  </div>
</template>
