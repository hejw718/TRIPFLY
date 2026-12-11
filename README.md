# 走順路 SmoothWay — SEO 內容飛輪 ＋ 輕量互動排程器 MVP

本專案以 **Nuxt 3 + Tailwind CSS + TypeScript** 建置，對應「搜尋引擎內容飛輪 ＋ 免登入輕量互動排程器」架構與五大廣告／導購版位配置。

## 四大核心路由

1. `/`：首頁（免登入「選目的地一鍵產生／貼上景點清單」工具入口 ＋ 依地區分類精選行程卡片與交通指南入口）
2. `/itinerary/[slug]`：公開行程詳情頁（含獨立 SEO Meta、`TouristTrip` 與 `FAQPage` JSON-LD 結構化資料、逐日時間軸、SVG 地圖動線預覽、一鍵複製到編輯器，以及五大廣告版位）
3. `/planner/[id]`：互動式行程工作台（免註冊拖曳排序、上下調整、即時點對點距離與移動時間估算、順路評分、唯讀分享短網址生成器）
4. `/guides/[city]`：城市交通與票券懶人包（機場到市區比較、互動路線移動時間試算小工具、交通卡與周遊券比較表）
5. `/sitemap.xml`：由伺服器路由自動產生的標準網站地圖

## 啟動與建置指令

```bash
# 安裝相依套件
npm install

# 啟動本機開發伺服器（預設 http://localhost:3000）
npm run dev

# 建置正式版（含預渲染靜態頁面）
npm run build
```

## 檔案結構說明

- `data/places.ts`：第一週標準化本地地點資料庫（釜山、京阪神、四國）
- `data/itineraries.ts`：公開長尾行程資料
- `data/guides.ts`：城市交通與票券懶人包資料
- `utils/routeMath.ts`：Haversine 距離計算、點對點移動時間估算、順路評分與唯讀分享碼編解碼
- `components/ads/`：五大廣告與聯盟導購版位元件（`AdSlot.vue`、`AffiliateCard.vue`、`MobileAnchorAd.vue`）
- `components/map/RouteMapPreview.vue`：免付費金鑰的輕量 SVG 經緯度路線預覽元件
- `composables/useAnalytics.ts`：GA4 自訂轉換事件追蹤介面（`copy_itinerary`、`click_share_link`、`click_affiliate`、`quick_generate_trip`）
