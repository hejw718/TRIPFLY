// 六大熱門城市核心點對點「常見路段參考時間」內建表（免外部 API）
// 注意：多數數字為開發時依常識填入、未逐條查證，只能當參考；
// 有查證的路段會在該行上方註明來源與日期。不要對使用者宣稱是實測。
export interface KnownTransitEntry {
  a: string
  b: string
  transitMinutes: number
  transitLine: string
  carMinutes: number
  /** 線路名適用範圍（公里）：借鄰近地點配對時，實際地點離端點這麼近仍寫線路名；
   * 預設 0.6。近郊區用 1.5（姬路站前的餐廳到姬路城約 1.2km，搭的是同一條線） */
  nameRadiusKm?: number
}

export const KNOWN_TRANSIT_SEGMENTS: KnownTransitEntry[] = [
  // ==================== 釜山 ====================
  { a: 'busan-gimhae-airport', b: 'busan-seomyeon', transitMinutes: 35, transitLine: '金海輕軌 → 地鐵 2 號線', carMinutes: 28 },
  { a: 'busan-gimhae-airport', b: 'busan-nampo', transitMinutes: 42, transitLine: '金海輕軌 → 地鐵 1 號線', carMinutes: 30 },
  { a: 'busan-gimhae-airport', b: 'busan-blueline-mipo', transitMinutes: 80, transitLine: '機場利木津巴士（海雲台線）或輕軌轉地鐵', carMinutes: 55 },
  { a: 'busan-seomyeon', b: 'busan-gamcheon', transitMinutes: 32, transitLine: '地鐵 1 號線 → 社區小巴', carMinutes: 22 },
  { a: 'busan-gamcheon', b: 'busan-nampo', transitMinutes: 15, transitLine: '社區小巴下山 → 地鐵 1 號線', carMinutes: 10 },
  { a: 'busan-nampo', b: 'busan-songdo-cable', transitMinutes: 18, transitLine: '市區公車', carMinutes: 12 },
  { a: 'busan-nampo', b: 'busan-blueline-mipo', transitMinutes: 52, transitLine: '地鐵 1 號線轉 2 號線', carMinutes: 35 },
  { a: 'busan-seomyeon', b: 'busan-shinsegae', transitMinutes: 22, transitLine: '地鐵 2 號線直達 Centum City', carMinutes: 18 },
  { a: 'busan-seomyeon', b: 'busan-blueline-mipo', transitMinutes: 35, transitLine: '地鐵 2 號線至中洞／海雲台', carMinutes: 28 },
  { a: 'busan-blueline-mipo', b: 'busan-gwangalli', transitMinutes: 18, transitLine: '市區公車 / 地鐵 2 號線', carMinutes: 14 },
  { a: 'busan-blueline-mipo', b: 'busan-haedong-temple', transitMinutes: 25, transitLine: '181 號公車', carMinutes: 18 },

  // ==================== 首爾 ====================
  { a: 'seoul-incheon-airport', b: 'seoul-myeongdong', transitMinutes: 55, transitLine: 'AREX 直達列車 → 地鐵 4 號線', carMinutes: 60 },
  { a: 'seoul-incheon-airport', b: 'seoul-hongdae', transitMinutes: 52, transitLine: 'AREX 機場快線直達弘大入口', carMinutes: 50 },
  { a: 'seoul-incheon-airport', b: 'seoul-gangnam-beauty', transitMinutes: 70, transitLine: '機場巴士 6009 直達江南', carMinutes: 65 },
  { a: 'seoul-myeongdong', b: 'seoul-gyeongbokgung', transitMinutes: 15, transitLine: '地鐵 4 號線轉 3 號線', carMinutes: 12 },
  { a: 'seoul-gyeongbokgung', b: 'seoul-gwangjang', transitMinutes: 18, transitLine: '地鐵 3 號線轉 1 號線', carMinutes: 12 },
  { a: 'seoul-myeongdong', b: 'seoul-namsan-tower', transitMinutes: 15, transitLine: '步行至南山纜車站', carMinutes: 12 },
  { a: 'seoul-myeongdong', b: 'seoul-seongsu', transitMinutes: 25, transitLine: '地鐵 2 號線（乙支路入口 → 聖水）', carMinutes: 20 },
  { a: 'seoul-myeongdong', b: 'seoul-hongdae', transitMinutes: 20, transitLine: '地鐵 2 號線直達弘大入口', carMinutes: 18 },
  { a: 'seoul-myeongdong', b: 'seoul-gangnam-beauty', transitMinutes: 28, transitLine: '地鐵 3 號線直達狎鷗亭', carMinutes: 24 },
  { a: 'seoul-seongsu', b: 'seoul-lotte-world', transitMinutes: 22, transitLine: '地鐵 2 號線直達蠶室', carMinutes: 18 },

  // 北九州跨城（使用者行程 PDF 時刻 2026-12-18 補入：12:42 熊本發、14:28 抵長崎）
  { a: 'kyushu-jr-kumamoto', b: 'kyushu-jr-nagasaki', transitMinutes: 106, transitLine: '熊本→長崎：九州新幹線→新鳥栖轉特急接力海鷗號→武雄溫泉轉西九州新幹線', carMinutes: 150 },

  // 首爾＋釜山跨城市：KTX 首爾站→釜山站多數班次約 2 小時 40 分（2026-12-19 查證 hantabi/koreaera），加兩端市區接駁估算門到門
  { a: 'seoul-myeongdong', b: 'busan-seomyeon', transitMinutes: 185, transitLine: 'KTX 首爾→釜山＋市區接駁（估算，訂票查 Korail）', carMinutes: 270 },
  { a: 'seoul-myeongdong', b: 'busan-nampo', transitMinutes: 190, transitLine: 'KTX 首爾→釜山＋市區接駁（估算，訂票查 Korail）', carMinutes: 275 },
  { a: 'seoul-myeongdong', b: 'busan-gwangalli', transitMinutes: 205, transitLine: 'KTX 首爾→釜山＋市區接駁（估算，訂票查 Korail）', carMinutes: 285 },
  { a: 'seoul-myeongdong', b: 'busan-blueline-mipo', transitMinutes: 215, transitLine: 'KTX 首爾→釜山＋市區接駁（估算，訂票查 Korail）', carMinutes: 295 },
  { a: 'seoul-myeongdong', b: 'busan-gamcheon', transitMinutes: 200, transitLine: 'KTX 首爾→釜山＋市區接駁（估算，訂票查 Korail）', carMinutes: 280 },

  // 東京＋京阪神跨城市（多城市行程）：東京⇄新大阪 のぞみ 2 小時 30 分內、東京⇄京都約 2 小時 8–15 分
  // （2026-12-23 ekitan、JR 東海），加兩端市區接駁與候車估算門到門；開車約 500 公里估 6 小時以上
  { a: 'tokyo-ueno', b: 'kansai-umeda', transitMinutes: 185, transitLine: '新幹線東京→新大阪＋市區接駁（估算，訂票查 JR 東海）', carMinutes: 380 },
  { a: 'tokyo-ueno', b: 'kansai-namba', transitMinutes: 195, transitLine: '新幹線東京→新大阪＋地鐵御堂筋線（估算，訂票查 JR 東海）', carMinutes: 390 },
  { a: 'tokyo-ueno', b: 'kansai-kiyomizu', transitMinutes: 180, transitLine: '新幹線東京→京都＋市區公車（估算，訂票查 JR 東海）', carMinutes: 370 },
  { a: 'tokyo-ueno', b: 'kansai-fushimi-inari', transitMinutes: 175, transitLine: '新幹線東京→京都＋JR 奈良線（估算，訂票查 JR 東海）', carMinutes: 370 },
  { a: 'tokyo-station', b: 'kansai-umeda', transitMinutes: 170, transitLine: '新幹線東京→新大阪＋JR 到大阪站（估算，訂票查 JR 東海）', carMinutes: 370 },
  { a: 'tokyo-station', b: 'kansai-kiyomizu', transitMinutes: 165, transitLine: '新幹線東京→京都＋市區公車（估算，訂票查 JR 東海）', carMinutes: 360 },

  // 京阪神＋四國跨城市：新大阪→岡山新幹線轉快速マリンライナー到高松，最快約 1 小時 51 分（2026-12-23 ekitan），
  // 加市區接駁估算門到門；開車經明石海峽大橋約 2 小時半
  { a: 'kansai-namba', b: 'shikoku-tamamo-park', transitMinutes: 150, transitLine: '御堂筋線到新大阪→新幹線到岡山→快速マリンライナー到高松（估算）', carMinutes: 170 },
  { a: 'kansai-umeda', b: 'shikoku-tamamo-park', transitMinutes: 140, transitLine: 'JR 到新大阪→新幹線到岡山→快速マリンライナー到高松（估算）', carMinutes: 165 },
  { a: 'kansai-kiyomizu', b: 'shikoku-tamamo-park', transitMinutes: 165, transitLine: '京都→新幹線到岡山→快速マリンライナー到高松（估算）', carMinutes: 190 },
  { a: 'kansai-namba', b: 'shikoku-ritsurin', transitMinutes: 165, transitLine: '新大阪→新幹線到岡山→快速マリンライナー到高松→琴電到栗林公園（估算）', carMinutes: 175 },

  // ==================== 京阪神 ====================
  { a: 'kansai-kix', b: 'kansai-namba', transitMinutes: 34, transitLine: '南海電鐵 Rapi:t 特急', carMinutes: 48 },
  { a: 'kansai-kix', b: 'kansai-umeda', transitMinutes: 50, transitLine: 'JR HARUKA 關西機場特快', carMinutes: 55 },
  { a: 'kansai-namba', b: 'kansai-kuromon', transitMinutes: 8, transitLine: '步行可達', carMinutes: 5 },
  { a: 'kansai-namba', b: 'kansai-umeda', transitMinutes: 12, transitLine: '大阪地鐵御堂筋線', carMinutes: 15 },
  { a: 'kansai-namba', b: 'kansai-osaka-castle', transitMinutes: 22, transitLine: '地鐵長堀鶴見綠地線', carMinutes: 16 },
  { a: 'kansai-namba', b: 'kansai-usj', transitMinutes: 25, transitLine: '阪神難波線 → JR 夢咲線', carMinutes: 20 },
  { a: 'kansai-namba', b: 'kansai-fushimi-inari', transitMinutes: 55, transitLine: '御堂筋線 → 京阪本線', carMinutes: 55 },
  { a: 'kansai-fushimi-inari', b: 'kansai-kiyomizu', transitMinutes: 22, transitLine: '京阪本線伏見稻荷→清水五條（¥240）步行約 25 分', carMinutes: 15 },
  { a: 'kansai-kiyomizu', b: 'kansai-arashiyama', transitMinutes: 45, transitLine: '阪急京都線 / JR 嵯峨野線', carMinutes: 35 },
  { a: 'kansai-namba', b: 'kansai-nara-park', transitMinutes: 42, transitLine: '近鐵奈良線快速急行直達', carMinutes: 45 },
  // 以下京阪神路段 2026-12-13 上網查證（近鐵／JR 時刻表與路線查詢）：
  // 難波→近鐵奈良快速急行 35–40 分；京都→近鐵奈良急行 46–47 分；
  // 嵐山→關西機場 JR 嵯峨野線＋はるか 約 1 小時 45 分–2 小時（含轉乘步行）。
  { a: 'kansai-nara-park', b: 'kansai-kiyomizu', transitMinutes: 70, transitLine: '近鐵急行至京都 → 公車／步行至清水寺', carMinutes: 60 },
  { a: 'kansai-nara-park', b: 'kansai-fushimi-inari', transitMinutes: 55, transitLine: 'JR 奈良線みやこ路快速至稻荷', carMinutes: 50 },
  { a: 'kansai-nara-park', b: 'kansai-arashiyama', transitMinutes: 85, transitLine: '近鐵急行至京都 → JR 嵯峨野線', carMinutes: 70 },
  { a: 'kansai-arashiyama', b: 'kansai-kix', transitMinutes: 115, transitLine: 'JR 嵯峨野線至京都 → はるか特急', carMinutes: 100 },
  { a: 'kansai-kiyomizu', b: 'kansai-kix', transitMinutes: 105, transitLine: '公車至京都站 → はるか特急', carMinutes: 95 },
  { a: 'kansai-fushimi-inari', b: 'kansai-kix', transitMinutes: 95, transitLine: 'JR 奈良線至京都 → はるか特急', carMinutes: 90 },
  { a: 'kansai-nara-park', b: 'kansai-kix', transitMinutes: 90, transitLine: '近鐵至大阪難波 → 南海 Rapi:t', carMinutes: 85 },
  { a: 'kansai-namba', b: 'kansai-kobe-harbor', transitMinutes: 50, transitLine: '阪神難波線直通特急', carMinutes: 42 },

  // 京都電車打頭陣 2026-12-25 查證票價（JR 西日本／京阪／近鐵／京都市交通局運賃表與 12 月路線查詢）：
  // 京都站→稻荷 JR 奈良線 ¥150 約 5 分；京都站→嵯峨嵐山 JR 嵯峨野線 ¥240 快速約 11 分；
  // 京都站→清水寺／祇園 JR 至東福寺（¥150）換京阪至清水五條／祇園四條（¥180）共 ¥330，清水五條步行約 25 分；
  // 京都站→金閣寺地鐵烏丸線至北大路（¥260）換市巴士 204/205 至金閣寺道（¥230）共 ¥490；
  // 離開京都：大阪 JR ¥580、神戶三宮 JR ¥1,110、奈良近鐵 ¥760（JR ¥720 但車站離公園遠）、
  // 關西機場はるか自由席 ¥3,060（外國旅客優惠票 ¥2,700）。市巴士均一區間 ¥230，旺季塞車時間難抓。
  { a: 'kansai-yasaka', b: 'kansai-fushimi-inari', transitMinutes: 25, transitLine: '京阪本線祇園四條→伏見稻荷（¥240）', carMinutes: 20 },
  { a: 'kansai-hanamikoji', b: 'kansai-fushimi-inari', transitMinutes: 25, transitLine: '京阪本線祇園四條→伏見稻荷（¥240）', carMinutes: 20 },
  { a: 'kansai-kinkakuji', b: 'kansai-kiyomizu', transitMinutes: 40, transitLine: '市巴士 204/205 至北大路 → 地鐵烏丸線至四條 → 207 號巴士至清水道', carMinutes: 30 },
  { a: 'kansai-kinkakuji', b: 'kansai-arashiyama', transitMinutes: 40, transitLine: '市巴士 205 至北野白梅町 → 嵐電至嵐山', carMinutes: 25 },
  { a: 'kansai-kinkakuji', b: 'kansai-fushimi-inari', transitMinutes: 45, transitLine: '市巴士 204/205 至北大路 → 地鐵烏丸線至京都 → JR 奈良線至稻荷（¥150）', carMinutes: 35 },
  { a: 'kansai-umeda', b: 'kansai-kiyomizu', transitMinutes: 70, transitLine: 'JR 新快速大阪→京都（¥580）→ 東福寺換京阪至清水五條（共 ¥330）步行約 25 分', carMinutes: 60 },
  { a: 'kansai-umeda', b: 'kansai-kinkakuji', transitMinutes: 75, transitLine: 'JR 新快速大阪→京都（¥580）→ 地鐵烏丸線北大路換 204/205 巴士（共 ¥490）', carMinutes: 65 },
  { a: 'kansai-kobe-harbor', b: 'kansai-kiyomizu', transitMinutes: 95, transitLine: 'JR 新快速三宮→京都（¥1,110）→ 東福寺換京阪至清水五條步行約 25 分', carMinutes: 80 },

  // 近郊一日遊 2026-12-23 查證（ekitan 路線查詢、阪急巴士／旅遊站），含車站步行到景點
  { a: 'kansai-umeda', b: 'kansai-himeji-castle', transitMinutes: 80, transitLine: '梅田⇄姬路：JR 新快速約 62 分（姬路站到姬路城步行約 20 分）', carMinutes: 85, nameRadiusKm: 1.5 },
  { a: 'kansai-namba', b: 'kansai-himeji-castle', transitMinutes: 105, transitLine: '難波⇄姬路：御堂筋線＋梅田換 JR 新快速（姬路站到姬路城步行約 20 分）', carMinutes: 95, nameRadiusKm: 1.5 },
  { a: 'kansai-umeda', b: 'kansai-arima-onsen', transitMinutes: 65, transitLine: '梅田⇄有馬溫泉：阪急高速巴士約 1 小時（或電車經三宮換神戶電鐵）', carMinutes: 50, nameRadiusKm: 1.5 },
  { a: 'kansai-namba', b: 'kansai-arima-onsen', transitMinutes: 90, transitLine: '難波⇄有馬溫泉：阪神＋神戶地鐵＋神戶電鐵（有馬溫泉站步行約 5 分）', carMinutes: 60, nameRadiusKm: 1.5 },
  // 天橋立・伊根 2026-12-27 查證（丹海巴士／京都丹後鐵道／天橋立観光協会）：
  // 京都站特急橋立號直達約 2 小時、高速巴士京都線約 2 小時 5 分；
  // 大阪梅田高速巴士大阪線直達天橋立站約 160 分；天橋立站→伊根巴士約 50 分
  { a: 'kansai-umeda', b: 'kansai-amanohashidate', transitMinutes: 170, transitLine: '梅田⇄天橋立：丹海高速巴士大阪線直達天橋立站約 160 分（或京都站換特急橋立號約 2 小時）', carMinutes: 150, nameRadiusKm: 1.5 },
  { a: 'kansai-namba', b: 'kansai-amanohashidate', transitMinutes: 185, transitLine: '難波⇄天橋立：到梅田搭丹海高速巴士大阪線直達約 160 分', carMinutes: 160, nameRadiusKm: 1.5 },
  { a: 'kansai-amanohashidate', b: 'kansai-ine-funaya', transitMinutes: 55, transitLine: '天橋立站搭丹海巴士往伊根約 50 分，伊根灣めぐり・日出下車', carMinutes: 40, nameRadiusKm: 1.5 },
  { a: 'kansai-amanohashidate-viewland', b: 'kansai-ine-funaya', transitMinutes: 60, transitLine: '天橋立站搭丹海巴士往伊根約 50 分，伊根灣めぐり・日出下車', carMinutes: 45, nameRadiusKm: 1.5 },
  { a: 'kansai-amanohashidate', b: 'kansai-kasamatsu-park', transitMinutes: 35, transitLine: '文珠⇄府中：觀光船約 12 分或巴士繞行，步行沙洲全程約 50 分', carMinutes: 15, nameRadiusKm: 1.5 },
  { a: 'kansai-umeda', b: 'kansai-umeda-sky', transitMinutes: 12, transitLine: '大阪站／梅田站步行約 10 分', carMinutes: 8, nameRadiusKm: 1.5 },

  // ==================== 東京 ====================
  { a: 'tokyo-narita-airport', b: 'tokyo-ueno', transitMinutes: 36, transitLine: '京成電鐵 Skyliner 特急', carMinutes: 65 },
  { a: 'tokyo-narita-airport', b: 'tokyo-shinjuku', transitMinutes: 75, transitLine: 'JR 成田特快 N’EX 直達', carMinutes: 75 },
  { a: 'tokyo-ueno', b: 'tokyo-asakusa', transitMinutes: 12, transitLine: '東京 Metro 銀座線直達', carMinutes: 10 },
  { a: 'tokyo-asakusa', b: 'tokyo-skytree', transitMinutes: 10, transitLine: '東武晴空塔線 / 步行過橋', carMinutes: 8 },
  { a: 'tokyo-ueno', b: 'tokyo-tsukiji', transitMinutes: 18, transitLine: '東京 Metro 日比谷線直達', carMinutes: 16 },
  { a: 'tokyo-ueno', b: 'tokyo-disney', transitMinutes: 35, transitLine: 'JR 山手線 → 京葉線直達舞濱', carMinutes: 30 },
  { a: 'tokyo-meiji-harajuku', b: 'tokyo-shibuya', transitMinutes: 8, transitLine: 'JR 山手線 1 站 / 步行', carMinutes: 8 },
  // 原宿（竹下通）⇄新宿：JR 山手線原宿→新宿 2 站，含步行約 8 分（2026-12-28 查證 JR 路線）
  { a: 'tokyo-meiji-harajuku', b: 'tokyo-shinjuku', transitMinutes: 8, transitLine: 'JR 山手線原宿→新宿', carMinutes: 10, nameRadiusKm: 1.2 },
  { a: 'tokyo-shibuya', b: 'tokyo-shinjuku', transitMinutes: 10, transitLine: 'JR 山手線 / 埼京線', carMinutes: 14 },
  { a: 'tokyo-ueno', b: 'tokyo-shinjuku', transitMinutes: 25, transitLine: 'JR 山手線 / 中央線', carMinutes: 25 },

  // ==================== 四國 ====================
  // 高松 ⇄ 松山城際段：依 JR 四國特急時刻表推算（高松→松山約 2.5 小時，
  // 含松山市區路面電車），非實地量測；琴平→道後同理。
  { a: 'shikoku-marugamemachi', b: 'shikoku-dogo-onsen', transitMinutes: 155, transitLine: 'JR 特急石鎚／潮風號 → 路面電車', carMinutes: 120 },
  { a: 'shikoku-ritsurin', b: 'shikoku-dogo-onsen', transitMinutes: 160, transitLine: 'JR 特急石鎚／潮風號 → 路面電車', carMinutes: 125 },
  { a: 'shikoku-takamatsu-airport', b: 'shikoku-dogo-onsen', transitMinutes: 185, transitLine: '機場巴士 → JR 特急 → 路面電車', carMinutes: 140 },
  { a: 'shikoku-takamatsu-airport', b: 'shikoku-ritsurin', transitMinutes: 35, transitLine: '高松機場利木津巴士', carMinutes: 25 },
  { a: 'shikoku-takamatsu-airport', b: 'shikoku-marugamemachi', transitMinutes: 40, transitLine: '高松機場利木津巴士', carMinutes: 28 },
  { a: 'shikoku-ritsurin', b: 'shikoku-marugamemachi', transitMinutes: 10, transitLine: '琴電琴平線 1 站 / 步行', carMinutes: 8 },
  { a: 'shikoku-ritsurin', b: 'shikoku-kotohira', transitMinutes: 55, transitLine: '琴電琴平線直達', carMinutes: 45 },
  { a: 'shikoku-kotohira', b: 'shikoku-dogo-onsen', transitMinutes: 145, transitLine: 'JR 特急潮風號 → 路面電車', carMinutes: 115 },
  { a: 'shikoku-dogo-onsen', b: 'shikoku-matsuyama-castle', transitMinutes: 18, transitLine: '伊予鐵道市區路面電車', carMinutes: 12 },
  { a: 'shikoku-dogo-onsen', b: 'shikoku-takamatsu-airport', transitMinutes: 165, transitLine: 'JR 特急 → 高松機場巴士', carMinutes: 135 },

  // ==================== 沖繩 ====================
  { a: 'okinawa-naha-airport', b: 'okinawa-kokusai-dori', transitMinutes: 15, transitLine: '沖繩單軌電車 Yui Rail', carMinutes: 15 },
  { a: 'okinawa-naha-airport', b: 'okinawa-senagajima', transitMinutes: 18, transitLine: 'TK02 接駁巴士', carMinutes: 12 },
  { a: 'okinawa-kokusai-dori', b: 'okinawa-parco-city', transitMinutes: 25, transitLine: '市區公車', carMinutes: 15 },
  { a: 'okinawa-kokusai-dori', b: 'okinawa-american-village', transitMinutes: 45, transitLine: '路線巴士 120 號', carMinutes: 30 },
  { a: 'okinawa-american-village', b: 'okinawa-churaumi', transitMinutes: 105, transitLine: '高速巴士（建議自駕）', carMinutes: 70 },
  { a: 'okinawa-churaumi', b: 'okinawa-kouri-island', transitMinutes: 45, transitLine: '路線公車（建議自駕）', carMinutes: 30 },
  { a: 'okinawa-kokusai-dori', b: 'okinawa-world', transitMinutes: 45, transitLine: '83 號公車', carMinutes: 28 },
  // 沖繩補段 2026-12-26 查證（門到門含下車步行；來源為各巴士公司時刻表整理與園方交通頁交叉確認）：
  // 首里城：單軌牧志→首里 11 分（縣廳前 14 分）＋首里站步行約 15–20 分上坡；
  // 美麗海：山原急行縣廳北口→記念公園前約 125 分、117 號旭橋出發約 120–135 分，下車步行約 10 分；
  // 機場→美國村 TK05 直行約 60 分（120 號 64–80 分）；機場→美麗海 117 號 131–147 分＋步行；
  // 瀨長島 TK02 國際通入口→瀨長島約 30–34 分；
  // 120 號時刻表（2026-10-19 起）：機場 08:40→美濱美國村入口 09:44→恩納村役場前 10:41→名護 11:30，
  // 萬座毛在恩納村役場前下車步行約 12 分；那霸巴士總站→恩納村役場前約 90–95 分；
  // 名護轉 65/66 號本部半島線到記念公園前約 40–50 分、約 1 小時一班；
  // 琉球村、浜之家（恩納村仲泊）同在 120 號線上，分鐘數依時刻表站間推算；
  // PARCO CITY⇄美國村 143 號約 36 分；備瀨福木林道在水族館北側步行約 10–15 分；
  // JUNGLIA：TK06 國際通入口→園區約 105 分、機場→園區約 105 分（班次少），
  // 園方免費接駁奧利安本部飯店（水族館旁）→JUNGLIA 約 30 分；
  // 古宇利島 TK06 國際通入口 9:10→SORAHASHI 11:25、機場 11:15→13:30（班次少）。
  // 自駕分鐘數為各景點官網／旅遊站公布的約略車程，非實測。
  { a: 'okinawa-kokusai-dori', b: 'okinawa-shurijo', transitMinutes: 30, transitLine: '單軌電車首里站下車步行上坡', carMinutes: 15, nameRadiusKm: 1.5 },
  { a: 'okinawa-kokusai-dori', b: 'okinawa-churaumi', transitMinutes: 135, transitLine: '縣廳北口搭山原急行巴士', carMinutes: 105, nameRadiusKm: 1.5 },
  { a: 'okinawa-naha-airport', b: 'okinawa-american-village', transitMinutes: 65, transitLine: 'TK05 北谷直行巴士', carMinutes: 40, nameRadiusKm: 1.5 },
  { a: 'okinawa-naha-airport', b: 'okinawa-churaumi', transitMinutes: 145, transitLine: '117 號高速巴士美麗海線', carMinutes: 110, nameRadiusKm: 1.5 },
  { a: 'okinawa-kokusai-dori', b: 'okinawa-senagajima', transitMinutes: 35, transitLine: '國際通入口⇄瀨長島 TK02 巴士', carMinutes: 20, nameRadiusKm: 1.5 },
  { a: 'okinawa-kokusai-dori', b: 'okinawa-manzamo', transitMinutes: 105, transitLine: '20/120 號巴士恩納村役場前下車步行', carMinutes: 60, nameRadiusKm: 1.5 },
  { a: 'okinawa-american-village', b: 'okinawa-manzamo', transitMinutes: 70, transitLine: '120 號巴士恩納村役場前下車步行', carMinutes: 35 },
  { a: 'okinawa-manzamo', b: 'okinawa-churaumi', transitMinutes: 115, transitLine: '120 號名護換 65/66 號巴士', carMinutes: 55 },
  { a: 'okinawa-american-village', b: 'okinawa-ryukyu-mura', transitMinutes: 40, transitLine: '120 號巴士琉球村站下車', carMinutes: 25 },
  { a: 'okinawa-ryukyu-mura', b: 'okinawa-manzamo', transitMinutes: 40, transitLine: '120 號巴士恩納村役場前下車步行', carMinutes: 20 },
  { a: 'okinawa-american-village', b: 'okinawa-hamanoya', transitMinutes: 45, transitLine: '120 號巴士⇄恩納村', carMinutes: 30 },
  { a: 'okinawa-parco-city', b: 'okinawa-american-village', transitMinutes: 40, transitLine: '143 號巴士⇄北谷', carMinutes: 25 },
  { a: 'okinawa-churaumi', b: 'okinawa-bise-fukugi', transitMinutes: 15, transitLine: '步行', carMinutes: 5 },
  { a: 'okinawa-churaumi', b: 'okinawa-nakijin', transitMinutes: 35, transitLine: '山原急行巴士今歸仁城跡入口下車步行', carMinutes: 15 },
  { a: 'okinawa-kokusai-dori', b: 'okinawa-junglia', transitMinutes: 110, transitLine: 'TK06 JUNGLIA EXPRESS 巴士', carMinutes: 90, nameRadiusKm: 1.5 },
  { a: 'okinawa-naha-airport', b: 'okinawa-junglia', transitMinutes: 110, transitLine: 'TK06 JUNGLIA EXPRESS 巴士', carMinutes: 90, nameRadiusKm: 1.5 },
  { a: 'okinawa-churaumi', b: 'okinawa-junglia', transitMinutes: 40, transitLine: '奧利安本部飯店搭園方接駁巴士', carMinutes: 30 },
  { a: 'okinawa-kokusai-dori', b: 'okinawa-kouri-island', transitMinutes: 135, transitLine: 'TK06 巴士⇄古宇利島', carMinutes: 100, nameRadiusKm: 1.5 },
  { a: 'okinawa-naha-airport', b: 'okinawa-kouri-island', transitMinutes: 135, transitLine: 'TK06 巴士⇄古宇利島', carMinutes: 100, nameRadiusKm: 1.5 },
  // Ashibinaa 2026-12-26 查證（Ashibinaa 官網交通頁 ashibinaa.com/page/access.html：
  // 機場 95 番約 18 分、TK02 ウミカジライナー繞瀨長島約 30 分、自駕約 15 分；
  // 縣廳北口 56 號約 35 分（Yahoo 路線情報 2026-12-10 班次實查）、國際通入口 TK02 直達約 42 分；
  // 瀨長島⇄Ashibinaa TK02 時刻表站間約 10 分、自駕約 10 分（沖繩觀光情報おきなわ物語））
  { a: 'okinawa-naha-airport', b: 'okinawa-ashibinaa', transitMinutes: 20, transitLine: '那霸巴士 95 號直達（約 18 分）', carMinutes: 15, nameRadiusKm: 1.5 },
  { a: 'okinawa-kokusai-dori', b: 'okinawa-ashibinaa', transitMinutes: 40, transitLine: '縣廳北口搭琉球巴士 56 號／國際通入口 TK02 直達', carMinutes: 25, nameRadiusKm: 1.5 },
  { a: 'okinawa-senagajima', b: 'okinawa-ashibinaa', transitMinutes: 12, transitLine: 'TK02 ウミカジライナー（約 10 分）', carMinutes: 10 },
  // 範本行程補齊路段
  { a: 'kansai-kiyomizu', b: 'kansai-usj', transitMinutes: 65, transitLine: '京阪本線 → JR 環狀線／夢咲線', carMinutes: 55 },
  { a: 'kansai-usj', b: 'kansai-osaka-castle', transitMinutes: 35, transitLine: 'JR 夢咲線 → 環狀線至大阪城公園', carMinutes: 25 },
  { a: 'kansai-osaka-castle', b: 'kansai-kobe-harbor', transitMinutes: 55, transitLine: 'JR 環狀線 → 阪神本線至神戶三宮', carMinutes: 45 },
  { a: 'kansai-usj', b: 'kansai-arashiyama', transitMinutes: 75, transitLine: 'JR 夢咲線 → 京都線／嵯峨野線', carMinutes: 60 },
  { a: 'kansai-arashiyama', b: 'kansai-fushimi-inari', transitMinutes: 50, transitLine: 'JR 嵯峨野線嵯峨嵐山→京都（¥240）→ 奈良線至稻荷（¥150）', carMinutes: 40 },
  { a: 'kansai-fushimi-inari', b: 'kansai-umeda', transitMinutes: 60, transitLine: '京阪本線 → 御堂筋線至梅田', carMinutes: 55 },
  { a: 'kansai-umeda', b: 'kansai-kobe-harbor', transitMinutes: 40, transitLine: '阪神本線特急至神戶三宮', carMinutes: 40 },
  { a: 'kansai-kobe-harbor', b: 'kansai-kix', transitMinutes: 75, transitLine: '阪神／南海電鐵至關西機場', carMinutes: 65 },
  { a: 'tokyo-skytree', b: 'tokyo-meiji-harajuku', transitMinutes: 40, transitLine: '半藏門線 → 千代田線至明治神宮前', carMinutes: 35 },
  { a: 'tokyo-shinjuku', b: 'tokyo-disney', transitMinutes: 50, transitLine: 'JR 中央線 → 京葉線至舞濱', carMinutes: 45 },
  { a: 'tokyo-disney', b: 'tokyo-tsukiji', transitMinutes: 35, transitLine: '京葉線 → 日比谷線至築地', carMinutes: 30 },
  { a: 'tokyo-narita-airport', b: 'tokyo-asakusa', transitMinutes: 55, transitLine: '京成 Access 特急直達淺草', carMinutes: 60 },
  { a: 'tokyo-skytree', b: 'tokyo-tsukiji', transitMinutes: 25, transitLine: '淺草線至東銀座步行築地', carMinutes: 20 },
  { a: 'tokyo-tsukiji', b: 'tokyo-meiji-harajuku', transitMinutes: 30, transitLine: '日比谷線 → 千代田線至明治神宮前', carMinutes: 25 },
  { a: 'tokyo-shibuya', b: 'tokyo-ueno', transitMinutes: 30, transitLine: 'JR 山手線直達上野', carMinutes: 30 },
  // 東京市區樞紐補段 2026-12-25 查證：迪士尼⇄押上 NAVITIME 舞濱→八丁堀京葉線、
  // 八丁堀→人形町日比谷線、人形町→押上淺草線；押上⇄上野淺草線到淺草換銀座線約 25 分；
  // 上野⇄銀座銀座線直達；銀座⇄成田銀座線到淺草換京成 Access 特急（京成官網淺草約 50 分）
  { a: 'tokyo-disney', b: 'tokyo-skytree', transitMinutes: 50, transitLine: '京葉線舞濱→八丁堀換日比谷線→人形町換淺草線至押上', carMinutes: 35, nameRadiusKm: 1.5 },
  { a: 'tokyo-skytree', b: 'tokyo-ueno', transitMinutes: 25, transitLine: '淺草線押上→淺草換銀座線至上野', carMinutes: 20, nameRadiusKm: 1.5 },
  { a: 'tokyo-ueno', b: 'tokyo-kagari-ginza', transitMinutes: 18, transitLine: '東京 Metro 銀座線直達銀座', carMinutes: 16, nameRadiusKm: 1.5 },
  { a: 'tokyo-kagari-ginza', b: 'tokyo-narita-airport', transitMinutes: 80, transitLine: '銀座線至淺草換京成 Access 特急至成田機場', carMinutes: 70, nameRadiusKm: 1.5 },
  // 淺草／上野／東京站／大塚補段（2026-12-31 查證 NAVITIME）：
  // 淺草⇄東京站銀座線到神田轉 JR 山手線約 20 分；上野⇄大塚 JR 山手線直達約 14 分；
  // 淺草⇄大塚銀座線至上野換 JR 山手線約 28 分
  { a: 'tokyo-asakusa', b: 'tokyo-mori-koshiro', transitMinutes: 20, transitLine: '東京 Metro 銀座線至神田換 JR 山手線至東京站', carMinutes: 18, nameRadiusKm: 1.5 },
  { a: 'tokyo-asakusa', b: 'tokyo-sennari-monaka', transitMinutes: 28, transitLine: '東京 Metro 銀座線至上野換 JR 山手線至大塚', carMinutes: 22, nameRadiusKm: 1.5 },
  { a: 'tokyo-ueno', b: 'tokyo-sennari-monaka', transitMinutes: 14, transitLine: 'JR 山手線直達大塚', carMinutes: 18, nameRadiusKm: 1.5 },
  // 富士山周遊巴士 2026-12-25 查證（富士急巴士周遊線）：河口湖站⇄大石公園紅線約 25–30 分、
  // 大石公園⇄纜車紅線約 15 分、纜車⇄忍野八海先紅線回河口湖站換路線巴士約 45 分、
  // 忍野八海⇄新倉山路線巴士至下吉田約 25 分再步行、河口湖站⇄忍野八海約 30 分
  { a: 'tokyo-fuji-kawaguchiko-station', b: 'tokyo-fuji-oishi-park', transitMinutes: 30, transitLine: '河口湖周遊巴士紅線至河口湖自然生活館', carMinutes: 15, nameRadiusKm: 1.5 },
  { a: 'tokyo-fuji-oishi-park', b: 'tokyo-fuji-ropeway', transitMinutes: 18, transitLine: '河口湖周遊巴士紅線至遊覽船・纜車入口', carMinutes: 10, nameRadiusKm: 1.5 },
  { a: 'tokyo-fuji-ropeway', b: 'tokyo-fuji-oshino', transitMinutes: 50, transitLine: '周遊巴士紅線回河口湖站換路線巴士至忍野八海', carMinutes: 25, nameRadiusKm: 1.5 },
  { a: 'tokyo-fuji-oshino', b: 'tokyo-fuji-arakura', transitMinutes: 35, transitLine: '路線巴士至下吉田站步行上新倉山', carMinutes: 15, nameRadiusKm: 1.5 },
  { a: 'tokyo-fuji-kawaguchiko-station', b: 'tokyo-fuji-oshino', transitMinutes: 35, transitLine: '路線巴士河口湖站至忍野八海', carMinutes: 20, nameRadiusKm: 1.5 },
  { a: 'tokyo-fuji-arakura', b: 'tokyo-fuji-kawaguchiko-station', transitMinutes: 25, transitLine: '下吉田站富士急行線至河口湖站', carMinutes: 15, nameRadiusKm: 1.5 },
  { a: 'tokyo-fuji-oishi-park', b: 'tokyo-ueno', transitMinutes: 165, transitLine: '周遊巴士紅線回河口湖站換高速巴士回新宿，再山手線至上野', carMinutes: 130, nameRadiusKm: 2.5 },
  { a: 'seoul-namsan-tower', b: 'seoul-gyeongbokgung', transitMinutes: 25, transitLine: '南山纜車下山 → 地鐵 3 號線', carMinutes: 18 },
  { a: 'seoul-gwangjang', b: 'seoul-seongsu', transitMinutes: 20, transitLine: '地鐵 1 號線轉 2 號線至聖水', carMinutes: 18 },
  { a: 'seoul-seongsu', b: 'seoul-gangnam-beauty', transitMinutes: 35, transitLine: '地鐵 2 號線轉盆唐線至狎鷗亭羅德奧', carMinutes: 28 },
  { a: 'seoul-gangnam-beauty', b: 'seoul-hongdae', transitMinutes: 45, transitLine: '地鐵 3 號線轉 2 號線至弘大入口', carMinutes: 40 },
  { a: 'busan-songdo-cable', b: 'busan-gamcheon', transitMinutes: 20, transitLine: '市區公車至甘川洞入口', carMinutes: 15 },
  { a: 'busan-gamcheon', b: 'busan-haedong-temple', transitMinutes: 75, transitLine: '社區小巴 → 地鐵 1 轉 2 號線 → 181 號公車', carMinutes: 55 },
  { a: 'busan-blueline-mipo', b: 'busan-shinsegae', transitMinutes: 25, transitLine: '地鐵 2 號線至 Centum City', carMinutes: 18 },
  { a: 'busan-shinsegae', b: 'busan-gwangalli', transitMinutes: 20, transitLine: '地鐵 2 號線至廣安站', carMinutes: 15 },
  { a: 'busan-gwangalli', b: 'busan-seomyeon', transitMinutes: 25, transitLine: '地鐵 2 號線直達西面', carMinutes: 20 },
  { a: 'okinawa-senagajima', b: 'okinawa-american-village', transitMinutes: 60, transitLine: 'TK02 → 單軌 → 路線巴士 120 號', carMinutes: 40 },
  // 近郊一日遊 2026-12-23 查證（富士急高速巴士官網、ekitan）；上野端加山手線到新宿約 25 分（估算）
  { a: 'tokyo-shinjuku', b: 'tokyo-fuji-kawaguchiko-station', transitMinutes: 105, transitLine: '新宿⇄河口湖：Busta 新宿高速巴士約 1 小時 45 分（或富士回遊號約 1 小時 53 分）', carMinutes: 100, nameRadiusKm: 1.5 },
  { a: 'tokyo-ueno', b: 'tokyo-fuji-kawaguchiko-station', transitMinutes: 135, transitLine: '上野⇄河口湖：山手線＋新宿 Busta 高速巴士（巴士約 1 小時 45 分）', carMinutes: 115, nameRadiusKm: 1.5 },
  // 東京 5 天富士山範本 2026-12-26 查證（富士急 G ライナー河口湖⇄御殿場 outlet
  // 約 60–70 分 ¥2,300 班次少要預約；outlet⇄バスタ新宿直達巴士約 100 分；
  // 富士回遊新宿⇄河口湖約 1 小時 54 分全車指定席 ¥4,200，富士急行官方）
  { a: 'tokyo-fuji-kawaguchiko-station', b: 'tokyo-gotemba-outlets', transitMinutes: 70, transitLine: '河口湖站富士急 G 線巴士直達御殿場 outlet（約 60 - 70 分，班次少先預約）', carMinutes: 50, nameRadiusKm: 1.5 },
  { a: 'tokyo-gotemba-outlets', b: 'tokyo-shinjuku', transitMinutes: 105, transitLine: '御殿場 outlet 直達巴士至 Busta 新宿（約 100 分，末班先查時刻表）', carMinutes: 90, nameRadiusKm: 1.5 },
  { a: 'tokyo-fuji-oshino', b: 'tokyo-fuji-yamanakako', transitMinutes: 45, transitLine: '忍野八海路線巴士至山中湖（班次少先查時刻表）', carMinutes: 20, nameRadiusKm: 1.5 },
  { a: 'tokyo-fuji-kawaguchiko-station', b: 'tokyo-fuji-music-forest', transitMinutes: 25, transitLine: '河口湖周遊巴士紅線至音樂與森之美術館', carMinutes: 12, nameRadiusKm: 1.5 },
  { a: 'tokyo-fuji-oishi-park', b: 'tokyo-fuji-music-forest', transitMinutes: 12, transitLine: '河口湖周遊巴士紅線（大石公園往河口湖站方向）', carMinutes: 6, nameRadiusKm: 1.5 },
  { a: 'tokyo-shinjuku', b: 'tokyo-enoshima', transitMinutes: 80, transitLine: '新宿⇄江之島：小田急到片瀨江之島（浪漫特快約 62 分，下車步行過橋上島）', carMinutes: 75, nameRadiusKm: 1.5 },
  { a: 'tokyo-ueno', b: 'tokyo-enoshima', transitMinutes: 105, transitLine: '上野⇄江之島：山手線＋新宿換小田急到片瀨江之島（下車步行過橋上島）', carMinutes: 90, nameRadiusKm: 1.5 },
  // 鎌倉 2026-12-23 查證（鶴岡八幡宮／高德院／長谷寺官網步行時間、江之電；新宿→鎌倉湘南新宿線約 61 分、
  // 上野→鎌倉約 65 分為旅遊站與 ekitan，非 JR 官方；江之電長谷→江之島約 17 分只有一個來源，較弱）
  { a: 'tokyo-shinjuku', b: 'tokyo-kamakura-tsurugaoka', transitMinutes: 70, transitLine: '新宿⇄鎌倉：JR 湘南新宿線直達約 61 分（鎌倉站東口步行約 10 分到鶴岡八幡宮）', carMinutes: 80, nameRadiusKm: 1 },
  { a: 'tokyo-ueno', b: 'tokyo-kamakura-tsurugaoka', transitMinutes: 75, transitLine: '上野⇄鎌倉：上野東京線＋戶塚換橫須賀線（鎌倉站東口步行約 10 分到鶴岡八幡宮）', carMinutes: 85, nameRadiusKm: 1 },
  { a: 'tokyo-kamakura-tsurugaoka', b: 'tokyo-kamakura-daibutsu', transitMinutes: 25, transitLine: '鎌倉⇄長谷：江之電約 5 分（鎌倉站步行約 10 分、長谷站步行約 7 - 10 分）', carMinutes: 15, nameRadiusKm: 1 },
  { a: 'tokyo-kamakura-daibutsu', b: 'tokyo-enoshima', transitMinutes: 40, transitLine: '長谷⇄江之島：江之電約 17 分（長谷站與片瀨江之島一帶兩端步行）', carMinutes: 25, nameRadiusKm: 1.5 },
  // 以下兩段由上面查證過的分段加總（江之電鎌倉→長谷約 5 分＋長谷→江之島約 17 分、兩端步行），非單一來源
  { a: 'tokyo-kamakura-tsurugaoka', b: 'tokyo-enoshima', transitMinutes: 55, transitLine: '鎌倉⇄江之島：江之電約 25 分（鎌倉站步行約 10 分、江之島站到島上步行約 15 分）', carMinutes: 30, nameRadiusKm: 1 },
  { a: 'tokyo-ueno', b: 'tokyo-kamakura-daibutsu', transitMinutes: 90, transitLine: '上野⇄長谷：上野東京線＋戶塚換橫須賀線到鎌倉，換江之電到長谷（長谷站步行約 7 - 10 分）', carMinutes: 90, nameRadiusKm: 1 },
  { a: 'okinawa-kouri-island', b: 'okinawa-parco-city', transitMinutes: 80, transitLine: '路線巴士南下至浦添（建議自駕）', carMinutes: 55 },
  { a: 'okinawa-world', b: 'okinawa-naha-airport', transitMinutes: 50, transitLine: '83 號公車 → 單軌至那霸機場', carMinutes: 35 },
  { a: 'shikoku-matsuyama-castle', b: 'shikoku-takamatsu-airport', transitMinutes: 170, transitLine: '路面電車 → JR 特急 → 高松機場巴士', carMinutes: 135 },
  // 北海道跨城（2026-12-23 查證班次量級後估算門到門：札幌⇄函館特急北斗號約 3.5–4 小時、
  // 札幌⇄小樽快速約 32–45 分、札幌⇄旭川特急約 85 分、札幌⇄登別溫泉特急＋巴士約 97 分、
  // 札幌⇄洞爺湖溫泉特急＋巴士約 125 分、旭川站⇄旭山動物園巴士約 40 分；非實測）
  { a: 'hokkaido-odori-park', b: 'hokkaido-hakodate-asaichi', transitMinutes: 240, transitLine: '札幌⇄函館：JR 特急北斗號約 3.5–4 小時（全車指定席先劃位）', carMinutes: 265, nameRadiusKm: 1.5 },
  { a: 'hokkaido-odori-park', b: 'hokkaido-goryokaku', transitMinutes: 245, transitLine: '札幌⇄函館：JR 特急北斗號＋市電（全車指定席先劃位）', carMinutes: 260, nameRadiusKm: 1.5 },
  { a: 'hokkaido-hakodate-asaichi', b: 'hokkaido-goryokaku', transitMinutes: 35, transitLine: '函館市電＋步行', carMinutes: 20 },
  { a: 'hokkaido-hakodate-asaichi', b: 'hokkaido-mount-hakodate', transitMinutes: 25, transitLine: '函館市電＋步行上坡', carMinutes: 12 },
  { a: 'hokkaido-odori-park', b: 'hokkaido-otaru-canal', transitMinutes: 50, transitLine: '札幌⇄小樽：JR 快速列車約 35 分＋兩端步行', carMinutes: 45, nameRadiusKm: 1.5 },
  { a: 'hokkaido-otaru-canal', b: 'hokkaido-tenguyama-ropeway', transitMinutes: 30, transitLine: '小樽站前巴士約 17–20 分＋步行', carMinutes: 15 },
  { a: 'hokkaido-odori-park', b: 'hokkaido-asahiyama-zoo', transitMinutes: 135, transitLine: '札幌⇄旭川：JR 特急約 85 分＋旭川站巴士約 40 分', carMinutes: 130, nameRadiusKm: 1.5 },
  { a: 'hokkaido-asahiyama-zoo', b: 'hokkaido-ramen-village', transitMinutes: 45, transitLine: '旭山動物園⇄拉麵村：巴士經旭川站轉乘', carMinutes: 25 },
  { a: 'hokkaido-asahiyama-zoo', b: 'hokkaido-tokiwa-park', transitMinutes: 45, transitLine: '旭山動物園⇄旭川市區：巴士約 40 分', carMinutes: 20 },
  { a: 'hokkaido-odori-park', b: 'hokkaido-aoiike', transitMinutes: 170, transitLine: '札幌⇄美瑛：JR 特急＋巴士（班次少，先查時刻）', carMinutes: 150, nameRadiusKm: 1.5 },
  { a: 'hokkaido-odori-park', b: 'hokkaido-farm-tomita', transitMinutes: 155, transitLine: '札幌⇄富良野：JR 轉乘或高速巴士（先查時刻）', carMinutes: 140, nameRadiusKm: 1.5 },
  { a: 'hokkaido-farm-tomita', b: 'hokkaido-ningle-terrace', transitMinutes: 35, transitLine: '中富良野⇄富良野市區：JR 富良野線＋巴士', carMinutes: 20 },
  { a: 'hokkaido-shikisai', b: 'hokkaido-aoiike', transitMinutes: 35, transitLine: '美瑛丘陵移動：巴士班次少，出發前先查時刻', carMinutes: 20 },
  { a: 'hokkaido-aoiike', b: 'hokkaido-shirahige-falls', transitMinutes: 25, transitLine: '白金青池⇄白鬚瀑布：道北巴士同一條線', carMinutes: 12 },
  { a: 'hokkaido-odori-park', b: 'hokkaido-jigokudani', transitMinutes: 105, transitLine: '札幌⇄登別溫泉：JR 特急＋巴士約 15 分', carMinutes: 85, nameRadiusKm: 1.5 },
  { a: 'hokkaido-odori-park', b: 'hokkaido-lake-toya', transitMinutes: 145, transitLine: '札幌⇄洞爺湖溫泉：JR 特急＋巴士約 20 分', carMinutes: 130, nameRadiusKm: 1.5 },
  { a: 'hokkaido-jigokudani', b: 'hokkaido-lake-toya', transitMinutes: 85, transitLine: '登別溫泉⇄洞爺湖溫泉：巴士轉乘（班次少，先查時刻）', carMinutes: 60 },
  { a: 'hokkaido-odori-park', b: 'hokkaido-moiwa', transitMinutes: 35, transitLine: '市電＋免費接駁至藻岩山纜車站', carMinutes: 20 },

  // ==================== 福岡（自訂城市推薦池）====================
  // 2026-12-23 查證：昭和巴士 West Coast Liner 博多巴士總站 3F 32 號乘車處直達糸島
  // 約 60–75 分（櫻井神社在櫻井站下車、二見浦在月與太陽糸島茶房前下車，同一條線）；
  // 岐志牡蠣小屋從筑前前原搭昭和巴士、班次少；太宰府 Liner 巴士「旅人」博多巴士總站
  // 1F 11 號乘車處直達約 40 分；天神西鐵電車二日市換太宰府線約 30 分。
  // 市區端點用博多運河城（博多一帶）／中洲屋台（天神一帶）代表，住宿餐廳在附近借同一條線；
  // 半徑放寬到 2.5km：博多站前住宿、櫻井神社（離二見浦約 1.8km）都涵蓋。
  // 標籤寫短（手機膠囊不截斷）：乘車處細節留在這裡註解，標籤只講搭什麼、從哪搭。
  { a: 'kyushu-canal-city', b: 'kyushu-sakurai-shrine', transitMinutes: 75, transitLine: '博多巴士總站⇄糸島直達巴士', carMinutes: 50, nameRadiusKm: 2.5 },
  { a: 'kyushu-canal-city', b: 'kyushu-futamigaura', transitMinutes: 75, transitLine: '博多巴士總站⇄糸島直達巴士', carMinutes: 50, nameRadiusKm: 2.5 },
  { a: 'kyushu-canal-city', b: 'kyushu-itoshima-oyster', transitMinutes: 90, transitLine: '筑肥線到筑前前原換巴士', carMinutes: 55, nameRadiusKm: 2.5 },
  { a: 'kyushu-sakurai-shrine', b: 'kyushu-itoshima-oyster', transitMinutes: 50, transitLine: '昭和巴士經筑前前原轉乘', carMinutes: 20, nameRadiusKm: 2.5 },
  { a: 'kyushu-futamigaura', b: 'kyushu-itoshima-oyster', transitMinutes: 50, transitLine: '昭和巴士經筑前前原轉乘', carMinutes: 20, nameRadiusKm: 2.5 },
  { a: 'kyushu-canal-city', b: 'kyushu-dazaifu', transitMinutes: 45, transitLine: '博多巴士總站搭旅人巴士', carMinutes: 35, nameRadiusKm: 2 },
  { a: 'kyushu-nakasu-yatai', b: 'kyushu-dazaifu', transitMinutes: 40, transitLine: '西鐵電車往太宰府換線', carMinutes: 35, nameRadiusKm: 2 },
  { a: 'kyushu-canal-city', b: 'kyushu-yanagawa', transitMinutes: 75, transitLine: '地鐵到天神換西鐵特急', carMinutes: 60, nameRadiusKm: 2 },
  // 名古屋⇄犬山（2026-12-25 查證：名鐵快速特急約 26 分 ¥630，一般車免加價；含兩端步行）
  { a: 'nagoya-unafuji', b: 'nagoya-inuyama-castle', transitMinutes: 50, transitLine: '名鐵名古屋站搭快速特急往犬山，犬山站步行約 15 分', carMinutes: 45, nameRadiusKm: 2 },
  { a: 'nagoya-unafuji', b: 'nagoya-inuyama-jokamachi', transitMinutes: 45, transitLine: '名鐵名古屋站搭快速特急往犬山，犬山站步行約 10 分', carMinutes: 45, nameRadiusKm: 2 },
  { a: 'nagoya-houraiken', b: 'nagoya-inuyama-castle', transitMinutes: 60, transitLine: '地鐵到名古屋站換名鐵快速特急往犬山', carMinutes: 50, nameRadiusKm: 2 },
  { a: 'nagoya-unafuji', b: 'nagoya-railway-park', transitMinutes: 30, transitLine: '名古屋站搭青波線往金城埠頭', carMinutes: 25, nameRadiusKm: 1.5 },
  // 名古屋 5 天範本近郊段（2026-12-25 查證各官方交通頁，含兩端步行候車估門到門）：
  // 吉卜力公園：榮搭東山線到藤丘約 25 分，換 Linimo 到愛・地球博記念公園約 15 分再步行；
  // 麵包超人：名古屋站前名鐵巴士中心高速巴士約 50 分到長島溫泉；
  // 常滑：名鐵常滑線榮／名古屋方向約 40 分，常滑站到中部機場約 5 分
  { a: 'nagoya-oasis21', b: 'nagoya-ghibli-park', transitMinutes: 60, transitLine: '東山線到藤丘換 Linimo 往愛・地球博記念公園', carMinutes: 40, nameRadiusKm: 2 },
  { a: 'nagoya-oasis21', b: 'nagoya-anpanman', transitMinutes: 80, transitLine: '地鐵到名古屋站，名鐵巴士中心高速巴士往長島溫泉', carMinutes: 55, nameRadiusKm: 2 },
  { a: 'nagoya-parco', b: 'nagoya-anpanman', transitMinutes: 80, transitLine: '地鐵到名古屋站，名鐵巴士中心高速巴士往長島溫泉', carMinutes: 55, nameRadiusKm: 1.5 },
  { a: 'nagoya-oasis21', b: 'nagoya-tokoname', transitMinutes: 55, transitLine: '名鐵常滑線往常滑（金山換車）', carMinutes: 45, nameRadiusKm: 2 },
  // 熱田午餐後去大須：名鐵神宮前到金山約 4 分，換名城線到上前津步行進大須（2026-12-25 查證估門到門）
  { a: 'nagoya-miyakishimen', b: 'nagoya-osu', transitMinutes: 30, transitLine: '名鐵神宮前到金山換名城線到上前津，步行進大須', carMinutes: 20, nameRadiusKm: 1 },
  // 常滑站到中部國際機場名鐵一站約 5 分（2026-12-25 查證，含步行候車）
  { a: 'nagoya-tokoname', b: 'airport-ngo', transitMinutes: 15, transitLine: '名鐵常滑線常滑站搭一站到中部國際機場', carMinutes: 10, nameRadiusKm: 1 },
  // 名古屋近郊（2026-12-26 查證：近鐵特急名古屋→鳥羽約 1 小時 38 分、→五十鈴川約
  // 1 小時 30 分，五十鈴川站三重交通巴士約 6 分到內宮前；名鐵巴士中心→白川鄉直達
  // 高速巴士約 2 小時 40 分全席預約；名古屋港水族館名港線名古屋港站步行 5 分。
  // 含兩端步行候車估門到門）
  { a: 'nagoya-unafuji', b: 'nagoya-toba-aquarium', transitMinutes: 115, transitLine: '近鐵名古屋站搭特急往鳥羽，鳥羽站步行約 10 分', carMinutes: 105, nameRadiusKm: 2 },
  { a: 'nagoya-unafuji', b: 'nagoya-ise-naiku', transitMinutes: 115, transitLine: '近鐵特急到五十鈴川，換三重交通巴士到內宮前', carMinutes: 100, nameRadiusKm: 2 },
  { a: 'nagoya-unafuji', b: 'nagoya-shirakawa-go', transitMinutes: 175, transitLine: '名鐵巴士中心直達高速巴士往白川鄉（全席預約）', carMinutes: 160, nameRadiusKm: 2 },
  { a: 'nagoya-unafuji', b: 'nagoya-port-aquarium', transitMinutes: 35, transitLine: '地鐵東山線到榮，換名城線往名古屋港步行約 5 分', carMinutes: 25, nameRadiusKm: 2 },
  { a: 'nagoya-toba-aquarium', b: 'nagoya-ise-naiku', transitMinutes: 60, transitLine: '鳥羽站搭近鐵到五十鈴川，換巴士到內宮前', carMinutes: 35, nameRadiusKm: 1 },
  { a: 'nagoya-ise-naiku', b: 'nagoya-okage-yokocho', transitMinutes: 10, transitLine: '步行經宇治橋往托福橫丁', carMinutes: 5, nameRadiusKm: 1 },
  // 岡山一帶（2026-12-27 查證：岡山站 JR 山陽本線到倉敷約 17 分、吉備線到吉備津
  // 約 17 分班次約 1 小時 1 班；山陽新幹線岡山→廣島約 35 分、岡山→福山約 20 分；
  // 廣島站 JR 山陽本線到宮島口約 30 分換渡輪約 10 分，廣島電鐵 2・6 號線到
  // 原爆圓頂館前約 20 分；福山⇄尾道 JR 山陽本線約 20 分。含兩端步行候車估門到門）
  { a: 'okayama-azuma-sushi', b: 'okayama-kurashiki-bikan', transitMinutes: 45, transitLine: '岡山站 JR 山陽本線到倉敷，步行約 15 分進美觀地區', carMinutes: 40, nameRadiusKm: 2 },
  { a: 'okayama-azuma-sushi', b: 'okayama-kibitsu', transitMinutes: 40, transitLine: '岡山站 JR 吉備線到吉備津，步行約 10 分（班次約 1 小時 1 班）', carMinutes: 30, nameRadiusKm: 2 },
  { a: 'okayama-azuma-sushi', b: 'okayama-atomic-dome', transitMinutes: 75, transitLine: '岡山站山陽新幹線到廣島，換廣島電鐵 2・6 號線到原爆圓頂館前', carMinutes: 170, nameRadiusKm: 2 },
  { a: 'okayama-azuma-sushi', b: 'okayama-itsukushima', transitMinutes: 105, transitLine: '岡山站山陽新幹線到廣島，換 JR 山陽本線到宮島口，渡輪到宮島步行', carMinutes: 190, nameRadiusKm: 2 },
  { a: 'okayama-atomic-dome', b: 'okayama-itsukushima', transitMinutes: 70, transitLine: '原爆圓頂館前搭廣島電鐵回廣島站，換 JR 到宮島口，渡輪到宮島', carMinutes: 45, nameRadiusKm: 1.5 },
  { a: 'okayama-azuma-sushi', b: 'okayama-senkoji', transitMinutes: 85, transitLine: '岡山站山陽新幹線到福山，換 JR 山陽本線到尾道，步行到纜車站', carMinutes: 95, nameRadiusKm: 2 },
  { a: 'okayama-azuma-sushi', b: 'okayama-fukuyama-castle', transitMinutes: 40, transitLine: '岡山站山陽新幹線到福山，北口步行約 5 分', carMinutes: 75, nameRadiusKm: 2 },
  { a: 'okayama-senkoji', b: 'okayama-fukuyama-castle', transitMinutes: 50, transitLine: '尾道站 JR 山陽本線到福山，北口步行約 5 分', carMinutes: 40, nameRadiusKm: 1.5 },
  { a: 'okayama-korakuen', b: 'okayama-castle', transitMinutes: 12, transitLine: '步行過月見橋', carMinutes: 8, nameRadiusKm: 1 },
  { a: 'okayama-kurashiki-bikan', b: 'okayama-mitsui-outlet', transitMinutes: 25, transitLine: '步行回倉敷站，北口進 Outlet', carMinutes: 12, nameRadiusKm: 1 },
  // 東京⇄橫濱（2026-12-25 查證：東京站 JR 東海道線到橫濱約 26 分 ¥530；
  // 澀谷東急東橫線特急到橫濱約 25–33 分 ¥310，直通港未來線到元町・中華街；
  // 含兩端步行候車估門到門）
  { a: 'tokyo-station', b: 'yokohama-akarenga', transitMinutes: 50, transitLine: 'JR 東海道線東京→橫濱，換港未來線到馬車道步行', carMinutes: 45, nameRadiusKm: 2 },
  { a: 'tokyo-station', b: 'yokohama-chinatown', transitMinutes: 55, transitLine: 'JR 東海道線東京→橫濱，換港未來線到元町・中華街', carMinutes: 50, nameRadiusKm: 2 },
  { a: 'tokyo-shibuya', b: 'yokohama-chinatown', transitMinutes: 45, transitLine: '東急東橫線特急直通港未來線到元町・中華街（¥540）', carMinutes: 50, nameRadiusKm: 2 },
  { a: 'tokyo-shibuya', b: 'yokohama-akarenga', transitMinutes: 45, transitLine: '東急東橫線特急直通港未來線到馬車道步行', carMinutes: 45, nameRadiusKm: 2 },
  { a: 'tokyo-shinjuku', b: 'yokohama-chinatown', transitMinutes: 55, transitLine: 'JR 湘南新宿線新宿→橫濱，換港未來線到元町・中華街', carMinutes: 55, nameRadiusKm: 2 },
  // 橫濱市內（2026-12-25 查證：港未來線橫濱⇄元町・中華街約 8 分；
  // 三溪園 JR 根岸站轉市營巴士約 10 分再步行 10 分；其餘步行距離估算）
  { a: 'yokohama-akarenga', b: 'yokohama-chinatown', transitMinutes: 18, transitLine: '步行經象之鼻公園到中華街', carMinutes: 10, nameRadiusKm: 1.5 },
  { a: 'yokohama-chinatown', b: 'yokohama-yamashita-park', transitMinutes: 10, transitLine: '步行', carMinutes: 6, nameRadiusKm: 1.5 },
  { a: 'yokohama-chinatown', b: 'yokohama-motomachi', transitMinutes: 12, transitLine: '步行', carMinutes: 7, nameRadiusKm: 1.5 },
  { a: 'yokohama-motomachi', b: 'yokohama-harbor-view', transitMinutes: 15, transitLine: '步行爬坡上山手', carMinutes: 8, nameRadiusKm: 1.5 },
  { a: 'yokohama-akarenga', b: 'yokohama-noge', transitMinutes: 20, transitLine: '步行經汽車道到櫻木町再進野毛', carMinutes: 12, nameRadiusKm: 1.5 },
  { a: 'yokohama-chinatown', b: 'yokohama-sankeien', transitMinutes: 40, transitLine: 'JR 石川町到根岸，換市營巴士到本牧步行', carMinutes: 20, nameRadiusKm: 2 },
  { a: 'yokohama-akarenga', b: 'yokohama-sankeien', transitMinutes: 45, transitLine: '港未來線到元町・中華街，換巴士往本牧', carMinutes: 22, nameRadiusKm: 2 },
  { a: 'yokohama-yoshimuraya', b: 'yokohama-akarenga', transitMinutes: 30, transitLine: '橫濱站換港未來線到馬車道步行', carMinutes: 18, nameRadiusKm: 2 },
  // 鎌倉・江之島補段與春日部（2026-12-25 查證：東京站 JR 橫須賀線直達鎌倉約 57-60 分 ¥1,040；
  // 江之電鎌倉→長谷約 5 分 ¥200、長谷→鎌倉高校前約 14 分 ¥220、高校前→江之島約 4 分 ¥200、
  // 江之島→藤澤約 10 分 ¥220、のりおりくん一日券 ¥800 四趟以上才划算；
  // 上野→北千住日比谷線換東武伊勢崎線急行到春日部約 43-51 分 ¥610-640，含換乘候車估門到門）
  { a: 'tokyo-station', b: 'tokyo-kamakura-komachi', transitMinutes: 70, transitLine: '東京⇄鎌倉：JR 橫須賀線直達約 60 分 ¥1,040（鎌倉站東口步行進小町通）', carMinutes: 90, nameRadiusKm: 1.5 },
  { a: 'tokyo-kamakura-komachi', b: 'tokyo-kamakura-tsurugaoka', transitMinutes: 12, transitLine: '小町通⇄鶴岡八幡宮：沿小町通步行', carMinutes: 8, nameRadiusKm: 1 },
  { a: 'tokyo-kamakura-komachi', b: 'tokyo-kamakura-daibutsu', transitMinutes: 25, transitLine: '鎌倉⇄長谷：江之電約 5 分 ¥200（長谷站步行約 7-10 分到大佛）', carMinutes: 15, nameRadiusKm: 1 },
  { a: 'tokyo-kamakura-daibutsu', b: 'tokyo-kamakura-kokomae', transitMinutes: 30, transitLine: '長谷⇄鎌倉高校前：江之電約 14 分 ¥220', carMinutes: 15, nameRadiusKm: 1 },
  { a: 'tokyo-kamakura-kokomae', b: 'tokyo-enoshima', transitMinutes: 25, transitLine: '鎌倉高校前⇄江之島：江之電約 4 分（江之島站步行約 15 分上島）', carMinutes: 12, nameRadiusKm: 1.5 },
  { a: 'tokyo-kamakura-komachi', b: 'tokyo-kamakura-kokomae', transitMinutes: 35, transitLine: '鎌倉⇄鎌倉高校前：江之電約 19 分 ¥260', carMinutes: 25, nameRadiusKm: 1 },
  { a: 'tokyo-ueno', b: 'kasukabe-cinema-studio', transitMinutes: 60, transitLine: '日比谷線到北千住，換東武伊勢崎線急行到春日部，步行約 4 分到 LaLa Garden', carMinutes: 70, nameRadiusKm: 2 },
  { a: 'tokyo-ueno', b: 'kasukabe-station', transitMinutes: 55, transitLine: '日比谷線到北千住，換東武伊勢崎線急行到春日部（約 43-51 分）', carMinutes: 70, nameRadiusKm: 2 },
  { a: 'kasukabe-station', b: 'kasukabe-cinema-studio', transitMinutes: 8, transitLine: '步行約 4 分到 LaLa Garden 春日部', carMinutes: 5, nameRadiusKm: 1 },
  { a: 'kasukabe-station', b: 'kasukabe-plat', transitMinutes: 6, transitLine: '東口步行約 3 分', carMinutes: 4, nameRadiusKm: 1 },
  { a: 'kyushu-canal-city', b: 'kyushu-uminonakamichi', transitMinutes: 45, transitLine: 'JR 到香椎換香椎線', carMinutes: 35, nameRadiusKm: 2 },
  { a: 'kyushu-canal-city', b: 'kyushu-miyajidake', transitMinutes: 60, transitLine: 'JR 到福間換巴士', carMinutes: 45, nameRadiusKm: 2 },
  { a: 'kyushu-canal-city', b: 'kyushu-fukuoka-tower', transitMinutes: 30, transitLine: '地鐵到西新換巴士', carMinutes: 20, nameRadiusKm: 2 },
  { a: 'kyushu-canal-city', b: 'kyushu-ohori-park', transitMinutes: 15, transitLine: '博多⇄大濠公園地鐵空港線', carMinutes: 12, nameRadiusKm: 2 },
  { a: 'kyushu-ohori-park', b: 'kyushu-fukuoka-tower', transitMinutes: 20, transitLine: '地鐵到西新換巴士', carMinutes: 12, nameRadiusKm: 1.5 },
  // 福岡攻略市區段 2026-12-23 查證（福岡市地下鐵官網空港線所需時間：
  // 福岡機場→博多約 5 分、→中洲川端約 9 分、→天神約 11 分，門到門另加步行候車；
  // 九州國立博物館在太宰府天滿宮後方，經參道與聯絡通道步行約 10 分）。
  // 博多一帶仍用運河城端點代表（住宿名稱含「博多」靠別名認端點）；
  // 中洲一帶用中洲屋台端點代表もつ鍋／一蘭總店，短距離就寫步行，不硬套地鐵。
  { a: 'kyushu-fukuoka-airport', b: 'kyushu-canal-city', transitMinutes: 15, transitLine: '機場⇄博多地鐵空港線', carMinutes: 15, nameRadiusKm: 2.5 },
  { a: 'kyushu-nakasu-yatai', b: 'kyushu-kushida-shrine', transitMinutes: 8, transitLine: '步行', carMinutes: 5, nameRadiusKm: 1 },
  { a: 'kyushu-kushida-shrine', b: 'kyushu-canal-city', transitMinutes: 6, transitLine: '步行', carMinutes: 4, nameRadiusKm: 1 },
  { a: 'kyushu-canal-city', b: 'kyushu-nakasu-yatai', transitMinutes: 10, transitLine: '步行', carMinutes: 6, nameRadiusKm: 1 },
  { a: 'kyushu-tenjin', b: 'kyushu-tenjin-lunch', transitMinutes: 5, transitLine: '步行', carMinutes: 4, nameRadiusKm: 1.5 },
  { a: 'kyushu-dazaifu', b: 'kyushu-dazaifu-approach', transitMinutes: 5, transitLine: '步行', carMinutes: 4, nameRadiusKm: 1.5 },
  { a: 'kyushu-dazaifu-approach', b: 'kyushu-kyushu-national-museum', transitMinutes: 10, transitLine: '步行', carMinutes: 6, nameRadiusKm: 1.5 },
  { a: 'kyushu-tenjin', b: 'kyushu-kawabata', transitMinutes: 12, transitLine: '天神⇄川端通地鐵空港線', carMinutes: 10, nameRadiusKm: 1.5 },
  { a: 'kyushu-kawabata', b: 'kyushu-fukuoka-airport', transitMinutes: 20, transitLine: '川端通⇄機場地鐵空港線', carMinutes: 18, nameRadiusKm: 1.5 },

  // 北九州真實行程（JJJ 2026-09-27–10-03）移動段具體搭法，2026-12-24 查證：
  // 長崎⇄佐世保 JR 快速 Seaside Liner 直達約 1.5–2 小時；長崎⇄博多西九州新幹線
  // 海鷗號到武雄溫泉同月台轉特急接力海鷗號約 1 小時 20 分起；
  // 博多⇄南藏院 JR 福北ゆたか線（篠栗線）到城戶南藏院前約 24–27 分＋步行 3 分。
  // 分鐘數對齊行程既有 segmentOverrides，不動時間軸；端點是該行程自訂站 id。
  { a: 'kyushu-kumamoto-station', b: 'kyushu-nagasaki-station', transitMinutes: 106, transitLine: '九州新幹線→新鳥栖轉特急接力海鷗號→武雄溫泉轉西九州新幹線', carMinutes: 150 },
  { a: 'stop-kansai-mxk7fre7-1-4e7', b: 'kyushu-sasebo-station', transitMinutes: 122, transitLine: 'JR 快速海濱快線直達佐世保', carMinutes: 95 },
  { a: 'stop-kansai-mxk7fre7-2-a9m', b: 'stop-kansai-mxu5z8cz-1-grb', transitMinutes: 124, transitLine: 'JR 快速海濱快線回長崎站，轉巴士上稻佐山', carMinutes: 100 },
  { a: 'stop-kansai-mxk7fre7-4-4ht', b: 'kyushu-hakata-station', transitMinutes: 92, transitLine: '西九州新幹線海鷗號→武雄溫泉同月台轉特急接力海鷗號到博多', carMinutes: 150 },
  { a: 'stop-kansai-mxk7fre7-5-rpo', b: 'kyushu-kokura-station', transitMinutes: 20, transitLine: '山陽新幹線博多→小倉', carMinutes: 65 },
  { a: 'kyushu-yasaka', b: 'kyushu-mojiko', transitMinutes: 15, transitLine: '步行回小倉站，JR 鹿兒島本線到門司港', carMinutes: 20 },
  { a: 'kyushu-mojiko', b: 'kyushu-ryuen', transitMinutes: 15, transitLine: 'JR 鹿兒島本線門司港→小倉', carMinutes: 20 },
  { a: 'kyushu-ryuen', b: 'stop-kansai-mxk7fre7-6-sfw', transitMinutes: 30, transitLine: '小倉站搭山陽新幹線回博多', carMinutes: 65 },
  { a: 'stop-kansai-mxk7fre7-7-nyl', b: 'kyushu-nanzoin', transitMinutes: 25, transitLine: 'JR 福北ゆたか線（篠栗線）到城戶南藏院前，步行 3 分', carMinutes: 30 },
  { a: 'kyushu-nanzoin', b: 'kyushu-tenjin-lunch', transitMinutes: 40, transitLine: 'JR 篠栗線回博多，轉地鐵空港線到天神', carMinutes: 35 }
]

// 路段端點不一定是可排入行程的景點（機場、天神一帶、參道）：
// 座標只供路段表認端點，不進推薦池，避免生成把機場當景點排。
export const KNOWN_TRANSIT_ENDPOINTS: Record<
  string,
  { name: string; lat: number; lng: number; nearestStation?: string }
> = {
  'kyushu-fukuoka-airport': { name: '福岡機場', lat: 33.5859, lng: 130.4507, nearestStation: '福岡機場站（福岡地鐵空港線）' },
  'kyushu-tenjin': { name: '天神地下街', lat: 33.5903, lng: 130.3987, nearestStation: '天神站（福岡地鐵空港線）' },
  'kyushu-tenjin-lunch': { name: '天神一帶', lat: 33.5908, lng: 130.4, nearestStation: '天神站（福岡地鐵空港線）' },
  'kyushu-dazaifu-approach': { name: '太宰府參道', lat: 33.5218, lng: 130.5315, nearestStation: '太宰府站（西鐵太宰府線）' },
  'kyushu-kyushu-national-museum': { name: '九州國立博物館', lat: 33.5186, lng: 130.5385, nearestStation: '太宰府站（西鐵太宰府線）' }
}

// 未定位站（座標 0,0 的住宿／餐廳）用名稱認端點：名稱含「博多」的住宿餐廳
// 就當博多一帶（運河城端點）查已知路線，不要因為沒座標整段退回泛稱。
export const KNOWN_ENDPOINT_NAME_ALIASES: Record<string, string[]> = {
  'kyushu-canal-city': ['博多'],
  'kyushu-sakurai-shrine': ['櫻井神社'],
  'kyushu-fukuoka-airport': ['福岡機場', '福岡空港'],
  'kyushu-tenjin': ['天神地下街'],
  'kyushu-tenjin-lunch': ['天神一帶'],
  'kyushu-dazaifu-approach': ['太宰府參道'],
  'kyushu-kyushu-national-museum': ['九州國立博物館']
}

// 雙向索引（a|b 與 b|a），自動生成每次排程會查上萬次；同一對有多筆時保留第一筆（跟以前 find 一樣）
let segmentIndex: Map<string, KnownTransitEntry> | null = null

export function findKnownTransitSegment(
  fromId: string,
  toId: string
): KnownTransitEntry | undefined {
  if (!segmentIndex) {
    segmentIndex = new Map()
    for (const entry of KNOWN_TRANSIT_SEGMENTS) {
      const ab = `${entry.a}|${entry.b}`
      const ba = `${entry.b}|${entry.a}`
      if (!segmentIndex.has(ab)) segmentIndex.set(ab, entry)
      if (!segmentIndex.has(ba)) segmentIndex.set(ba, entry)
    }
  }
  return segmentIndex.get(`${fromId}|${toId}`)
}