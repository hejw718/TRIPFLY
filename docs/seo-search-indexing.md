# 讓 Google／Bing 找得到走順路 SmoothWay（tripfly.pages.dev）

舊名 TripFly 與既有 iOS App 撞名、搜不到本站，現已改名「走順路 SmoothWay」。
程式面已處理：robots.txt 允許爬取、sitemap.xml 列出首頁／行程攻略／
懶人包、canonical 與「走順路 SmoothWay」品牌標題、IndexNow 主動通知（Bing）。
剩下的是帳號驗證，
只能由網站擁有者本人做：

## Google Search Console（最重要，Google 不支援 IndexNow）

1. 開 https://search.google.com/search-console ，用自己的 Google 帳號登入。
2. 新增資源 → 選「網址前置字元」→ 輸入 `https://tripfly.pages.dev/`。
   （pages.dev 子網域不能用「網域」資源，因為 DNS 不是你的。）
3. 驗證方式選「HTML 標記」或「HTML 檔案」：
   - HTML 檔案：把 Google 給的檔案放進 repo 的 `public/` 目錄後部署，
     再回 Search Console 按驗證。
   - 或把驗證碼給工程師加進 `nuxt.config.ts` 的 head meta
     （`google-site-verification`）後部署再驗證。
4. 驗證成功後，左側「Sitemap」→ 輸入 `sitemap.xml` → 提交。
5. 上方搜尋框貼 `https://tripfly.pages.dev/` → 「要求建立索引」。
   首頁、`/itinerary`、幾篇主要攻略各做一次即可，不要每篇都送。
6. 之後在「網頁」報表看收錄狀態，通常要等幾天到一兩週。

## Bing Webmaster Tools

1. 開 https://www.bing.com/webmasters ，登入後新增網站
   `https://tripfly.pages.dev/`。
2. 可直接從 Google Search Console 匯入（最快），或用 XML 檔案／meta 驗證。
3. 提交 sitemap：`https://tripfly.pages.dev/sitemap.xml`。
4. 本站已支援 IndexNow：新行程公開時會自動通知 Bing，不用手動送。

## 品牌搜尋的現實限制

- `tripfly.pages.dev` 是 Cloudflare 的子網域，權重與品牌辨識都弱於
  自有網域；綁一個自己的網域（例如 smoothway.tw 類）對「搜品牌名找得到」
  幫助最大，綁定後記得把環境變數 `NUXT_PUBLIC_SITE_URL` 改成新網域，
  並在 Search Console 重新驗證＋提交 sitemap。
- 舊名 TripFly 與既有 iOS App 撞名，已改名「走順路 SmoothWay」；
  對外宣傳請一律用新名，網站標題／H1／結構化資料都已這樣寫，
  搜「走順路」「走順路 SmoothWay」「走順路 免費旅遊行程規劃」會先找得到。
  網域暫時還是 tripfly.pages.dev（舊連結不失效），之後綁自有網域再換。
