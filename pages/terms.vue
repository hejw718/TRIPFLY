<script setup lang="ts">
const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')

useSeoMeta({
  title: '服務條款 — 直直走 SmoothWay',
  description: '直直走 SmoothWay 服務條款：用這個網站排行程、公開分享和共編之前，先看一下這幾件事。',
  ogTitle: '服務條款 — 直直走 SmoothWay',
  ogDescription: '用這個網站排行程、公開分享和共編之前，先看一下這幾件事。',
  ogUrl: `${siteUrl}/terms`,
  ogType: 'website'
})

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/terms` }]
})
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-3xl px-5 py-12 sm:px-8">
    <p class="text-xs font-medium text-[#4A6B5D]">直直走 SmoothWay</p>
    <h1 class="mt-1 break-words text-2xl font-bold text-[#1E3240] sm:text-3xl">服務條款</h1>
    <p class="mt-3 text-sm leading-relaxed text-[#5D7485]">
      最後更新：2026 年 12 月 14 日
    </p>
    <p class="mt-2 text-sm leading-relaxed text-[#5D7485]">
      使用直直走，就表示你同意下面這幾件事。
    </p>

    <div class="mt-8 space-y-8 text-justify text-sm leading-[1.9] text-[#3C5464]">
      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">直直走是做什麼的</h2>
        <p>
          直直走是一個免費排行程的工具，幫你把景點排順路、算交通時間，最後做成一本出門帶著走的手冊。不登入就能用；用 Google 登入的話，行程會綁在你的帳號上，換手機也找得回來。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">時間和價格，先當參考</h2>
        <p>
          行程裡的交通時間、票價、營業時間和預算，都是我們盡力算出來的參考值，實際情況可能會不一樣。出發前，航班、車班、票券能不能用、景點有沒有開，麻煩你再去官方確認一次，這樣最保險。如果因為資訊有落差造成損失，我們沒辦法賠償，先跟你說清楚。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">你發布的行程</h2>
        <ul class="list-disc space-y-1 pl-5">
          <li>你公開發布的行程，其他人可以看、可以複製回去改成自己的，這正是分享好玩的地方。</li>
          <li>請不要發違法的、抄別人的、或亂寫的內容；看到不合適的行程，我們會把它下架。</li>
          <li>共編連結只傳給信任的旅伴，拿到連結的人是真的可以改你的行程。</li>
        </ul>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">買票的連結</h2>
        <p>
          網站裡有些買票、買網卡的連結，點過去之後就適用那個平台的規矩。買了之後要退票、改期，是你跟那個平台之間的事，要照他們的規矩處理，我們幫不上忙，先說聲不好意思。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">網站會一直改</h2>
        <p>
          我們還在把直直走做得更好，功能可能會調整，偶爾也可能暫停一下。重要的行程，建議你順手匯出或截圖留一份，不要只存在我們這裡，這樣最安心。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">你的資料，和怎麼找到我們</h2>
        <p>
          我們會用到哪些資料、怎麼刪掉，都寫在
          <NuxtLink to="/privacy" class="text-[#4A6B5D] underline underline-offset-4 hover:text-[#1E3240]">隱私權政策</NuxtLink>裡，一樣是白話。有任何問題，寫信到
          <a href="mailto:smoothwaytw@gmail.com?subject=直直走%20服務條款問題" class="break-words text-[#4A6B5D] underline underline-offset-4 hover:text-[#1E3240]">smoothwaytw@gmail.com</a>，我們會回你。
        </p>
      </section>
    </div>
  </div>
</template>
