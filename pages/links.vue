<script setup lang="ts">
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
    href: 'https://affiliate.klook.com/redirect?aid=147447&aff_adid=1652531&k_site=https%3A%2F%2Fs.klook.com%2Fc%2FV3MOEOnPy0',
    external: true,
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
      <h1 class="mt-1 text-3xl font-bold text-[#1E3240]">直直走</h1>
      <p class="mt-3 text-sm leading-relaxed text-[#5D7485]">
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
        :rel="link.external ? 'noopener' : undefined"
        class="block rounded-2xl border px-5 py-4 text-center transition"
        :class="link.primary
          ? 'border-[#1E3240] bg-[#1E3240] text-white hover:bg-[#2A4356]'
          : 'border-[#D8E2E8] bg-white text-[#1E3240] hover:border-[#4A6B5D]'"
      >
        <span class="block text-base font-semibold">{{ link.title }}</span>
        <span
          class="mt-1 block text-xs"
          :class="link.primary ? 'text-white/70' : 'text-[#5D7485]'"
        >{{ link.desc }}</span>
      </component>
    </div>
  </div>
</template>
