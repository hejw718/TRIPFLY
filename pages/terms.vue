<script setup lang="ts">
const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')

useSeoMeta({
  title: '服務條款 — 走順路 SmoothWay',
  description: '走順路 SmoothWay 服務條款：使用本服務排行程、公開分享與共編時的約定。',
  ogTitle: '服務條款 — 走順路 SmoothWay',
  ogDescription: '使用本服務排行程、公開分享與共編時的約定。',
  ogUrl: `${siteUrl}/terms`,
  ogType: 'website'
})

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/terms` }]
})
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-3xl px-5 py-12 sm:px-8">
    <p class="text-xs font-medium text-[#4A6B5D]">走順路 SmoothWay</p>
    <h1 class="mt-1 break-words text-2xl font-bold text-[#1E3240] sm:text-3xl">服務條款</h1>
    <p class="mt-3 text-sm leading-relaxed text-[#5D7485]">
      最後更新：2026 年 12 月 12 日。使用走順路（https://tripfly.pages.dev）排行程，就代表你同意以下約定。
    </p>

    <div class="mt-8 space-y-8 text-sm leading-[1.9] text-[#3C5464]">
      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">這是什麼服務</h2>
        <p>
          走順路是免費的旅遊行程規劃工具，幫你把景點排順路、估算交通時間，並產生可以分享的出門手冊。免登入就能使用；用 Google 登入可以把行程綁在帳號上，換裝置找回來。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">資訊僅供參考</h2>
        <p>
          行程裡的交通時間、票券價格、營業時間、預算估算都是參考值，可能與實際情況不同。出發前請自行向官方確認航班、車班、票券涵蓋範圍與景點營業時間。因資訊誤差造成的損失，我們不負賠償責任。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">你發布的內容</h2>
        <ul class="list-disc space-y-1 pl-5">
          <li>你公開發布的行程，代表你同意其他人瀏覽、複製並改成自己的行程。</li>
          <li>請不要發布侵犯他人權利、違法或不實的內容；我們可以下架違反規定的行程。</li>
          <li>共編連結請只分享給信任的人，拿到連結的人可以修改該行程。</li>
        </ul>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">外部連結與分潤</h2>
        <p>
          本站部分連結為分潤連結（例如 Klook、KKday、Trip.com），透過連結購買我們可能獲得一點分潤，不影響你的價格。購買、退票、改期等交易關係存在於你與該平台之間，請依該平台的條款處理。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">服務變更</h2>
        <p>
          我們可能隨時調整或停止部分功能。重要行程建議同時匯出 Excel 或截圖備份，不要只存在本站。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">隱私與聯絡</h2>
        <p>
          資料如何收集與使用，請看
          <NuxtLink to="/privacy" class="text-[#4A6B5D] underline underline-offset-4 hover:text-[#1E3240]">隱私權政策</NuxtLink>。
          有問題歡迎來信
          <a href="mailto:smoothwaytw@gmail.com?subject=走順路%20服務條款問題" class="break-words text-[#4A6B5D] underline underline-offset-4 hover:text-[#1E3240]">smoothwaytw@gmail.com</a>。
        </p>
      </section>
    </div>
  </div>
</template>
