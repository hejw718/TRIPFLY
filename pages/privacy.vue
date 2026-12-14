<script setup lang="ts">
const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')

useSeoMeta({
  title: '隱私權政策 — 直直走 SmoothWay',
  description: '直直走 SmoothWay 隱私權政策：我們會用到哪些資料、Google 登入拿了什麼，以及你怎麼把資料刪掉。',
  ogTitle: '隱私權政策 — 直直走 SmoothWay',
  ogDescription: '我們會用到哪些資料、Google 登入拿了什麼，以及你怎麼把資料刪掉。',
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
      最後更新：2026 年 12 月 14 日。我們是做直直走的小團隊，這一頁把話講清楚：你用這個網站時，我們會碰到哪些資料、拿來做什麼，還有你想刪掉的時候要怎麼做。沒有藏起來的條文，看完大概兩分鐘。
    </p>

    <div class="mt-8 space-y-8 text-sm leading-[1.9] text-[#3C5464]">
      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">不登入，也能排行程</h2>
        <p>
          排行程不用登入，也不用填任何個人資料。你排的行程會先存在你自己的手機或電腦裡；只有當你用了換裝置同步、邀旅伴共編、或公開分享，我們才會把行程存到我們的伺服器上，不然你換一支手機就找不回來了。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">用 Google 登入，我們只拿到這幾樣</h2>
        <p>
          如果你想把行程綁在帳號上，可以用 Google 登入。登入時 Google 只會給我們你的信箱、名字和大頭貼，我們拿不到你的密碼，也看不到你的信件、相簿或雲端硬碟，一樣都碰不到。
        </p>
        <p>這幾樣資料，我們只拿來做三件事：</p>
        <ul class="list-disc space-y-1 pl-5">
          <li>認得你，讓你的行程跟著帳號走，換手機登入還找得回來。</li>
          <li>記住你取的暱稱，發布行程時不用再打一次。</li>
          <li>確認行程是你的，你才能修改或取消發布自己的行程。</li>
        </ul>
        <p>
          你公開分享的行程，別人只會看到你取的暱稱，看不到你的信箱。你的資料我們不會賣給任何人，也不會拿來對你投個人化廣告，這點請放心。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">登入一次，30 天不用再登</h2>
        <p>
          登入後我們會在你的瀏覽器留一個小小的記號，讓你下次打開不用重新登入，30 天後自動失效。登出就會馬上清掉；用私密瀏覽或清掉瀏覽器資料，登入狀態也會跟著消失，這是正常的。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">你自己分享出去的東西</h2>
        <ul class="list-disc space-y-1 pl-5">
          <li>公開發布的行程：所有人都看得到，頁面上只會出現你的暱稱。</li>
          <li>共編連結：拿到連結的人可以跟你一起改行程，記得只傳給信任的旅伴。</li>
          <li>出門手冊連結：拿到連結的人看得到行程，但改不了。</li>
        </ul>
        <p>小提醒：行程名稱和備註裡不要填護照號碼、信用卡號這類東西，沒必要，也比較安全。</p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">統計、cookie 和地圖查詢</h2>
        <p>
          我們用 Google Analytics（透過 Google Tag Manager 載入）看網站的加總統計：多少人來、哪些城市和頁面最熱門、大家從哪裡點進來。它會在你的瀏覽器留一個 cookie，分辨是不是同一個瀏覽器又回來逛；我們看的是加總數字，不會拿來認你是誰，也不會跟你的帳號或行程綁在一起。歐洲地區的訪客，我們預設不存這個統計 cookie。
        </p>
        <p>
          網站會用到的 cookie 和瀏覽器儲存就這幾種：登入後記住你 30 天的那個記號、上面說的統計 cookie，還有你排到一半的行程（先存在你自己的瀏覽器裡，沒登入也不會不見）。如果你不想留統計 cookie，可以在瀏覽器設定裡封鎖 cookie，或用私密瀏覽，網站照樣能排行程。
        </p>
        <p>
          網站目前沒有放展示廣告。之後如果要放，我們會先更新這一頁講清楚，不會偷偷上。搜尋景點時，地點名稱會送去地圖服務查詢，只為了算出位置和車程。
        </p>
        <p>
          喜歡這份行程的話，透過連結訂購就是支持直直走繼續免費做下去，價格跟自己去買一樣；點過去之後，就適用那個網站自己的規矩。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">想刪掉資料，隨時可以</h2>
        <ul class="list-disc space-y-1 pl-5">
          <li>行程：在「我的行程」裡刪掉就好；取消公開發布，別人就看不到了。</li>
          <li>登入狀態：登出就清乾淨了。</li>
          <li>帳號資料：想把我們這邊存的信箱、暱稱和綁定的行程全部刪掉，寫信到 <a href="mailto:smoothwaytw@gmail.com?subject=直直走%20刪除帳號資料" class="break-words text-[#4A6B5D] underline underline-offset-4 hover:text-[#1E3240]">smoothwaytw@gmail.com</a> 跟我們說一聲，我們會幫你刪。</li>
          <li>你也可以去 Google 帳號設定裡，把直直走的登入授權收回來，之後我們就連不上了。</li>
        </ul>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">有問題，寫信給我們</h2>
        <p>
          這一頁如果之後有重要的改動，我們會更新上面的日期，不會偷偷改。任何跟隱私有關的疑問，或是覺得哪裡怪怪的，都歡迎寫信到
          <a href="mailto:smoothwaytw@gmail.com?subject=直直走%20隱私權問題" class="break-words text-[#4A6B5D] underline underline-offset-4 hover:text-[#1E3240]">smoothwaytw@gmail.com</a>，我們會回你。
        </p>
      </section>
    </div>
  </div>
</template>
