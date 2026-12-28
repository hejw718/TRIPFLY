# 使用流程：新增行程與分帳

用手機實際畫面（390×844）串起兩條主要流程：**新增行程**和**分帳**。
每張圖下面寫「這一頁在做什麼、下一步按哪裡」。改到這些畫面時，順手重拍更新。

截圖是 2026-12-24 在本機（規劃器標頭、第 1 步改版後重拍）（假資料、假登入 `e2e-admin@example.test`）拍的；
天氣、地圖路線、收據辨識都是測試用假回應，所以時間和數字只是示意。

## 總覽

```
新增行程
首頁「開始排行程」→ 建立新行程
  ├─ 依喜好自動排 → 一題一題回答（目的地、日期、機票飯店、成員、移動方式…）→ 總覽 → 03 時間軸 → 04 傳給旅伴
  ├─ 我已經有行程，貼上來檢查 → 貼文字 → AI 整理成時間軸
  └─ 空白開始 → 01 目的地日期 → 02 班機住宿 → 03 時間軸 → 04 傳給旅伴
行程攻略 → 攻略內頁「複製到我的行程」→ 03 時間軸

分帳
分帳 → 開新帳本 → 選「我是誰」→ 記一筆（平均分／不平均分／拍收據）
  → 帳目（旅伴新增會跳通知）→ 結算 → 標記已還 → 已結清
規劃器「更多 → 分帳」→ 帶入旅伴開帳本（帳本跟著行程）
```

---

## 一、新增行程

### A. 依喜好自動排（最常用）

<table>
<tr>
<td width="33%"><img src="flows/trip-01-home.jpg" width="240"></td>
<td width="33%"><img src="flows/trip-02-create-sheet.jpg" width="240"></td>
<td width="33%"><img src="flows/trip-03-auto-form.jpg" width="240"></td>
</tr>
<tr>
<td><b>1. 首頁</b><br>按「開始排行程」。頂部導覽的「＋新增行程」也是同一個入口。</td>
<td><b>2. 建立新行程</b><br>三選一：依喜好自動排、貼上自己的行程檢查、空白開始。</td>
<td><b>3. 依喜好自動排</b><br>一次問一題：想去哪、哪天出發回來、機票飯店訂好了沒（可傳訂位截圖）、跟誰去、怎麼移動；用得到時再問第二城和住宿，最後是想做的事（可跳過）。答過的會留在上方小標籤，點了可以改；看過日期後隨時可按「直接幫我排」。最後總覽確認再排。</td>
</tr>
<tr>
<td><img src="flows/trip-04-timeline.jpg" width="240"></td>
<td><img src="flows/trip-05-timeline-stops.jpg" width="240"></td>
<td><img src="flows/trip-06-send.jpg" width="240"></td>
</tr>
<tr>
<td><b>4. 03 時間軸</b><br>直接跳到排好的時間軸。上方標頭四步都一樣：行程名、出門手冊、分享共編、許願池、更多，下面是步驟頁籤；底部切換天數、按「下一步」。</td>
<td><b>5. 時間軸內容</b><br>每站有時段、停留、交通方式和時間；「＋插入景點」可在兩站中間加。</td>
<td><b>6. 04 傳給旅伴</b><br>出發前的待確認事項（例如還沒填住宿），每項有「去填」可直接跳回對應步驟。</td>
</tr>
</table>

### B. 空白開始／回頭修改（01、02 步）

<table>
<tr>
<td width="33%"><img src="flows/trip-07-step1.jpg" width="240"></td>
<td width="33%"><img src="flows/trip-08-step2.jpg" width="240"></td>
<td width="33%"><img src="flows/trip-09-paste.jpg" width="240"></td>
</tr>
<tr>
<td><b>7. 01 目的地日期</b><br>空白開始會從這裡進來。全部攤開方便改單一項；日期區間、移動方式、第二城跟「依喜好自動排」用同一套元件。自動排的行程也能點步驟回來改。</td>
<td><b>8. 02 班機・住宿</b><br>同行成員、行程類型（含航班住宿／只排當地）、去回程航班、飯店，都可略過。</td>
<td><b>9. 貼上來檢查</b><br>選「我已經有行程」會開這個視窗。貼上文字後按「整理並檢查」，AI 照原本的時間、住宿和交通建好時間軸。</td>
</tr>
</table>

### C. 從行程攻略複製

<table>
<tr>
<td width="25%"><img src="flows/trip-10-guides.jpg" width="200"></td>
<td width="25%"><img src="flows/trip-11-guide-detail.jpg" width="200"></td>
<td width="25%"><img src="flows/trip-12-copy-dialog.jpg" width="200"></td>
<td width="25%"><img src="flows/trip-13-copied.jpg" width="200"></td>
</tr>
<tr>
<td><b>10. 行程攻略</b><br>情境標籤和地區、天數、類型篩選。卡片上就有「複製行程」。</td>
<td><b>11. 攻略內頁</b><br>按「複製到我的行程」。</td>
<td><b>12. 複製對話框</b><br>出發日和班機選填，可「先略過，直接進入」。</td>
<td><b>13. 進到規劃器</b><br>景點順序、停留和交通都帶過來，停在 03 時間軸。</td>
</tr>
</table>

---

## 二、分帳

### A. 開帳本、記帳

<table>
<tr>
<td width="33%"><img src="flows/split-01-home-empty.jpg" width="240"></td>
<td width="33%"><img src="flows/split-02-create-sheet.jpg" width="240"></td>
<td width="33%"><img src="flows/split-03-claim.jpg" width="240"></td>
</tr>
<tr>
<td><b>1. 分帳首頁（還沒有帳本）</b><br>按「＋開新帳本」。不用先排行程也能用。</td>
<td><b>2. 開新帳本</b><br>帳本名稱選填、選當地幣別、加入一起分帳的人（空白或逗號就能分開多個名字）。按「開始分帳」。</td>
<td><b>3. 選「我是誰」</b><br>選好後，記帳預設是你付，上方會直接說你要給或要收多少。按「複製分帳連結給旅伴」邀大家一起記。</td>
</tr>
<tr>
<td><img src="flows/split-04-add.jpg" width="240"></td>
<td><img src="flows/split-05-shares.jpg" width="240"></td>
<td><img src="flows/split-06-receipt.jpg" width="240"></td>
</tr>
<tr>
<td><b>4. 記一筆</b><br>填金額、買了什麼、日期，選誰付的、分給誰。預設平均分。</td>
<td><b>5. 不平均分</b><br>按「不平均分」改成按份數，例如住 3 晚填 3 份、住 1 晚填 1 份；右邊即時算出每人金額。</td>
<td><b>6. 拍收據逐項分</b><br>可一次選多張。每張收據排成一筆（「第 1／2 張收據」），品名翻成中文、保留原文，每項可指定是誰的。</td>
</tr>
</table>

### B. 帳目、通知、結算

<table>
<tr>
<td width="33%"><img src="flows/split-07-list.jpg" width="240"></td>
<td width="33%"><img src="flows/split-08-notice.jpg" width="240"></td>
<td width="33%"><img src="flows/split-09-settle.jpg" width="240"></td>
</tr>
<tr>
<td><b>7. 帳目</b><br>依日期分組；不平均分的帳會寫「3 人按份分」。</td>
<td><b>8. 記帳通知</b><br>旅伴新增的帳，打開時會出現「阿花新增了 2 筆」，新的那幾筆前面有綠點。自己記的不會提醒。</td>
<td><b>9. 結算</b><br>列出誰要轉給誰多少。收到錢後按「標記已還」；也能「產生結算圖傳給朋友」。</td>
</tr>
<tr>
<td><img src="flows/split-10-settled.jpg" width="240"></td>
<td><img src="flows/split-11-my-books.jpg" width="240"></td>
<td><img src="flows/split-12-planner.jpg" width="240"></td>
</tr>
<tr>
<td><b>10. 已結清</b><br>都還完時，上方顯示「✓ 已結清」。已還紀錄可以「復原」。</td>
<td><b>11. 我的帳本（登入後）</b><br>每本顯示你要給／要收多少；旅伴有新帳會標「有新帳」。已結清的收進「已結清 N 本」。</td>
<td><b>12. 從規劃器開帳本</b><br>行程頁「更多 → 分帳」。有許願池的話會自動帶入旅伴名字，帳本跟著這趟行程。</td>
</tr>
</table>

## 重拍截圖

1. `npm run build` 後用 `node .output/server/index.mjs` 在本機啟動，外部 API（天氣、地圖、路線、收據）都用假回應，不要打正式站。
2. 用手機尺寸 390×844 截圖，只用假名字（小明、阿花、大雄）和公開地名，不要用真實收據或帳號。
3. 轉成寬 480 的 JPEG 放進 `docs/flows/`，檔名照現有的 `trip-NN-*`、`split-NN-*`。
