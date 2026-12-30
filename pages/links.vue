<script setup lang="ts">
import { buildAffiliateUrl } from '~/config/affiliates'

const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')

useSeoMeta({
  title: '連結 — 直直走 SmoothWay',
  description: '直直走 SmoothWay 所有連結都在這裡：開始排行程、Taiwan PASS 購買、IG 與 Threads。',
  ogTitle: '連結 — 直直走 SmoothWay',
  ogDescription: '把你的行程丟進來排順，不走回頭路。',
  ogUrl: `${siteUrl}/links`,
  ogType: 'website'
})

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/links` }]
})

const links = [
  {
    title: '開始排行程',
    desc: '把想去的地方丟進來，幫你排順',
    href: '/',
    external: false,
    primary: true
  },
  {
    title: 'Taiwan PASS 台鐵版 5 折',
    desc: '台鐵 3 日＋捷運＋景區接駁，只賣到 12 月底',
    href: buildAffiliateUrl('Klook', 'https://www.klook.com/zh-TW/activity/122041', 'links_taiwan_pass'),
    external: true,
    sponsored: true,
    primary: false
  },
  {
    title: 'Instagram',
    desc: '@smoothwaytw',
    href: 'https://www.instagram.com/smoothwaytw',
    external: true,
    primary: false
  },
  {
    title: 'Threads',
    desc: '@smoothwaytw',
    href: 'https://www.threads.net/@smoothwaytw',
    external: true,
    primary: false
  }
]
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-md px-5 py-12 sm:px-8">
    <div class="text-center">
      <p class="text-xs font-medium tracking-[0.2em] text-[#4A6B5D]">SmoothWay</p>
      <h1 class="mt-1 text-3xl font-bold text-[#3D2C24]">直直走</h1>
      <p class="mt-3 text-sm leading-relaxed text-[#736862]">
        把你的行程丟進來排順，不走回頭路
      </p>
    </div>

    <div class="mt-10 space-y-3">
      <component
        :is="link.external ? 'a' : 'NuxtLink'"
        v-for="link in links"
        :key="link.title"
        :href="link.external ? link.href : undefined"
        :to="link.external ? undefined : link.href"
        :target="link.external ? '_blank' : undefined"
        :rel="link.external ? (link.sponsored ? 'noopener noreferrer sponsored' : 'noopener noreferrer') : undefined"
        class="block rounded-2xl border px-5 py-4 text-center transition"
        :class="link.primary
          ? 'border-[#3D2C24] bg-[#233034] text-white hover:bg-[#2A4356]'
          : 'border-[#D8E2E8] bg-white text-[#3D2C24] hover:border-[#4A6B5D]'"
      >
        <span class="block text-base font-semibold">{{ link.title }}</span>
        <span
          class="mt-1 block text-xs"
          :class="link.primary ? 'text-white/70' : 'text-[#736862]'"
        >{{ link.desc }}</span>
      </component>
    </div>
  </div>
</template>
