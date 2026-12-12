<script setup lang="ts">
const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')

useSeoMeta({
  title: '隱私權政策 — 走順路 SmoothWay',
  description: '走順路 SmoothWay 隱私權政策：我們會用到哪些資料、Google 登入拿了什麼，以及你怎麼把資料刪掉。',
  ogTitle: '隱私權政策 — 走順路 SmoothWay',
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
    <p class="text-xs font-medium text-[#4A6B5D]">走順路 SmoothWay</p>
    <h1 class="mt-1 break-words text-2xl font-bold text-[#1E3240] sm:text-3xl">隱私權政策</h1>
    <p class="mt-3 text-sm leading-relaxed text-[#5D7485]">
      最後更新：2026 年 12 月 12 日。我們是做走順路的小團隊，這一頁把話講清楚：你用這個網站時，我們會碰到哪些資料、拿來做什麼，還有你想刪掉的時候要怎麼做。沒有藏起來的條文，看完大概兩分鐘。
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
          你公開分享的行程，別人只會看到你取的暱稱，看不到你的信箱。你的資料我們不會賣給任何人，也不會拿去投廣告，這點請放心。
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
        <h2 class="text-base font-semibold text-[#1E3240]">我們會看的數字，和你點出去的連結</h2>
        <p>
          我們會看一些整體數字，像今天有多少人來、哪個城市的行程最受歡迎，幫我們知道該先把什麼做好。這些是加總起來的統計，不會去追蹤你個人。
        </p>
        <p>
          網站裡有些買票、買網卡的連結，你點過去買，我們會拿到一點點分潤，價格跟你自己去買一樣，不會比較貴。點過去之後，就是那個網站自己的規矩了。
        </p>
        <p>
          你搜尋景點、算交通時間的時候，你打的地點名稱會送去地圖服務查一下，只為了把地點和車程算出來給你，不會拿去做別的事。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">想刪掉資料，隨時可以</h2>
        <ul class="list-disc space-y-1 pl-5">
          <li>行程：在「我的行程」裡刪掉就好；取消公開發布，別人就看不到了。</li>
          <li>登入狀態：登出就清乾淨了。</li>
          <li>帳號資料：想把我們這邊存的信箱、暱稱和綁定的行程全部刪掉，寫信到 <a href="mailto:smoothwaytw@gmail.com?subject=走順路%20刪除帳號資料" class="break-words text-[#4A6B5D] underline underline-offset-4 hover:text-[#1E3240]">smoothwaytw@gmail.com</a> 跟我們說一聲，我們會幫你刪。</li>
          <li>你也可以去 Google 帳號設定裡，把走順路的登入授權收回來，之後我們就連不上了。</li>
        </ul>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">有問題，寫信給我們</h2>
        <p>
          這一頁如果之後有重要的改動，我們會更新上面的日期，不會偷偷改。任何跟隱私有關的疑問，或是覺得哪裡怪怪的，都歡迎寫信到
          <a href="mailto:smoothwaytw@gmail.com?subject=走順路%20隱私權問題" class="break-words text-[#4A6B5D] underline underline-offset-4 hover:text-[#1E3240]">smoothwaytw@gmail.com</a>，我們會回你。
        </p>
      </section>
    </div>
  </div>
</template>
