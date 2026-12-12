<script setup lang="ts">
const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')

useSeoMeta({
  title: '隱私權政策 — 走順路 SmoothWay',
  description: '走順路 SmoothWay 隱私權政策：我們收集哪些資料、如何使用 Google 登入資料，以及你如何刪除自己的資料。',
  ogTitle: '隱私權政策 — 走順路 SmoothWay',
  ogDescription: '我們收集哪些資料、如何使用 Google 登入資料，以及你如何刪除自己的資料。',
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
      最後更新：2026 年 12 月 12 日。這一頁用白話說明走順路（https://tripfly.pages.dev）會收集哪些資料、拿來做什麼，以及你怎麼把資料刪掉。
    </p>

    <div class="mt-8 space-y-8 text-sm leading-[1.9] text-[#3C5464]">
      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">免登入也能用</h2>
        <p>
          排行程不用登入。你排的行程會先存在你自己瀏覽器的本機儲存空間（localStorage）；當你使用雲端同步、共編連結或公開分享時，行程內容會存到我們的伺服器（Cloudflare），讓你換裝置或分享給旅伴時還找得到。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">用 Google 登入時，我們取得什麼</h2>
        <p>
          如果你選擇用 Google 帳號登入，我們只會向 Google 取得你的基本資料：帳號識別碼、電子郵件地址、顯示名稱與大頭貼。我們不會取得你的 Google 密碼，也不會讀取你的 Gmail、雲端硬碟或其他 Google 服務內容。
        </p>
        <p>這些資料只用在以下用途：</p>
        <ul class="list-disc space-y-1 pl-5">
          <li>辨認你的帳號，讓你的行程跟著帳號走，換手機登入還能找回來。</li>
          <li>記住你自訂的暱稱，發布行程時自動帶入。</li>
          <li>確認你是行程的擁有者，才能更新或取消發布自己的行程。</li>
        </ul>
        <p>
          公開分享的行程頁只會顯示你自訂的暱稱，不會顯示你的電子郵件或 Google 帳號資料。我們不會販售你的個人資料，也不會把 Google 登入資料用在廣告投放。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">Cookie 與登入狀態</h2>
        <p>
          登入後，我們會在你的瀏覽器放一顆登入用的 cookie，讓你不用每次重新登入，有效期 30 天。登出後這顆 cookie 會被清除。使用私密瀏覽或清除瀏覽器資料，也會讓登入狀態消失。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">你主動公開或分享的內容</h2>
        <ul class="list-disc space-y-1 pl-5">
          <li>公開發布的行程：任何人都能看，頁面上只顯示你的暱稱。</li>
          <li>共編連結：拿到連結的人可以一起編輯該行程，請只分享給信任的旅伴。</li>
          <li>唯讀手冊連結：拿到連結的人可以看行程內容，但不能修改。</li>
        </ul>
        <p>請不要在行程名稱、備註等欄位填入護照號碼、信用卡號等敏感資料。</p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">流量分析與外部連結</h2>
        <p>
          我們使用 Google Analytics（透過 Google Tag Manager）了解有多少人使用本站、哪些頁面受歡迎，這些是彙總的流量統計。網站內部分連結是分潤連結（例如 Klook、KKday、Trip.com），點過去之後就適用該網站自己的隱私權政策；透過連結購買我們可能獲得一點分潤，不影響你的價格。
        </p>
        <p>
          搜尋景點、計算路線時，你輸入的地點名稱或座標會送到地圖與路線服務（例如 OpenStreetMap、Google Places／Routes、Kakao、ODsay）查詢，只用來回傳地點與交通時間。
        </p>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">資料保存與刪除</h2>
        <ul class="list-disc space-y-1 pl-5">
          <li>行程：在「我的行程」刪除，或取消公開發布後，公開頁就看不到。</li>
          <li>登入狀態：登出即可清除 cookie。</li>
          <li>帳號資料：想刪除我們保存的帳號資料（電子郵件、暱稱與綁定的行程），來信 <a href="mailto:smoothwaytw@gmail.com?subject=走順路%20刪除帳號資料" class="break-words text-[#4A6B5D] underline underline-offset-4 hover:text-[#1E3240]">smoothwaytw@gmail.com</a>，我們會協助刪除。</li>
          <li>你也可以隨時到 Google 帳號的「第三方存取權」設定，撤銷走順路的登入授權。</li>
        </ul>
      </section>

      <section class="space-y-2">
        <h2 class="text-base font-semibold text-[#1E3240]">政策變更與聯絡方式</h2>
        <p>
          這份政策如果有重要變更，我們會更新這一頁的日期。有任何隱私相關問題，歡迎來信
          <a href="mailto:smoothwaytw@gmail.com?subject=走順路%20隱私權問題" class="break-words text-[#4A6B5D] underline underline-offset-4 hover:text-[#1E3240]">smoothwaytw@gmail.com</a>。
        </p>
      </section>
    </div>
  </div>
</template>
