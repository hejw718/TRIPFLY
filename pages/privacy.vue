<script setup lang="ts">
const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')

useSeoMeta({
  title: '隱私權政策 — 直直走 SmoothWay',
  description: '直直走 SmoothWay 隱私權政策：不用登入也能排，Google 登入只拿信箱、名字和頭像，以及你怎麼把資料刪掉。',
  ogTitle: '隱私權政策 — 直直走 SmoothWay',
  ogDescription: '不用登入也能排，Google 登入只拿信箱、名字和頭像，以及你怎麼把資料刪掉。',
  ogUrl: `${siteUrl}/privacy`,
  ogType: 'website'
})

useHead({
  link: [{ rel: 'canonical', href: `${siteUrl}/privacy` }]
})
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-3xl px-5 py-12 sm:px-8">
    <p class="text-xs font-medium text-[#4A6B5D]">直直走 SmoothWay</p>
    <h1 class="mt-1 break-words text-2xl font-bold text-[#1E3240] sm:text-3xl">隱私權政策</h1>
    <p class="mt-3 text-sm leading-relaxed text-[#5D7485]">
      最後更新：2026 年 12 月 18 日
    </p>

    <div class="mt-8 space-y-8 text-justify text-sm leading-[1.9] text-[#3C5464]">
      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">不登入，也能好好排</h2>
        <p>
          排行程不用登入，行程先存在你自己的手機或電腦裡。只有你想換裝置同步、邀旅伴一起編、或公開分享時，我們才會幫你存到伺服器上，免得換支手機就找不回來。
        </p>
        <p>
          想綁帳號的話可以用 Google 登入，我們只會拿到你的信箱、名字和頭像，密碼、信件、相簿都碰不到。登入後會留一個小記號，30 天內不用一直重新登入，登出就清掉了。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">分享出去，別人看得到什麼</h2>
        <p>
          公開發布的行程大家都看得到，頁面上只會出現你的暱稱，不會有信箱。共編連結拿到的人能跟你一起改，記得只傳給信任的旅伴；手冊連結只能看、不能改。行程裡也別填護照或卡號，沒必要，安心一點。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">小小的統計，陪我們把網站做好</h2>
        <p>
          我們用 Google Analytics 看加總統計，像多少人來、哪個城市最熱門，幫我們知道該先把哪裡做好。它會留一個 cookie 分辨是不是同一個瀏覽器回來逛，但不認人、也不會跟你的帳號或行程綁在一起。不想留的話，封鎖 cookie 或用私密瀏覽，網站照樣能排。
        </p>
        <p>
          住宿比價連結的合作夥伴 Travelpayouts 也會在網站放一個小工具，用來確認這個網站是我們的、統計訂房連結有沒有被點；我們只用它做這兩件事，不用它自動塞推薦。
        </p>
        <p>
          目前沒有放展示廣告，之後如果要放，會先更新這頁跟你說，不會偷偷來。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">想刪掉，隨時都可以</h2>
        <p>
          行程在「我的行程」刪掉就好，取消公開發布別人就看不到了。想把帳號資料一起清乾淨，寫信到
          <a href="mailto:smoothwaytw@gmail.com?subject=直直走%20刪除帳號資料" class="break-words text-[#4A6B5D] underline underline-offset-4 hover:text-[#1E3240]">smoothwaytw@gmail.com</a>
          跟我們說一聲，我們會幫你刪；也可以去 Google 設定把登入授權收回來。有任何疑問，一樣寫信給我們就好，我們會回你。
        </p>
      </section>
    </div>
  </div>
</template>
