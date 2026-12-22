// 日本購物觀光客優惠券（2026-12-18 查證；只寫查證到的內容，過期自動隱藏）
// Alpen Group 限時加碼券：多個來源券面圖一致（LIMITED TIME COUPON 至 2027/1/11、
// 單筆滿 ¥30,000 享 7% OFF、未滿 5% OFF）。官方/KKday 未見 7% 加碼直達頁，
// 使用者提供完整券面圖（含 7%/5% 兩組條碼），放 public/coupons/ 直連開圖出示掃描，
// 不連 KKday 舊版 5% 頁面冒充 7%。免稅店清單官方 PDF 見 note。
import type { KoreaCoupon } from '~/data/koreaCoupons'

export const JAPAN_COUPONS: KoreaCoupon[] = [
  {
    id: 'alpen-group-tax-free-coupon',
    store: 'Alpen Group（SPORTS DEPO・GOLF5・Alpen Outdoors）',
    keywords: [
      'alpen',
      'sports depo',
      'golf5',
      'golf 5',
      'アルペン',
      'スポーツデポ',
      'ゴルフ5',
      'ゴルフ５'
    ],
    benefit:
      '限時加碼免稅優惠券：單筆滿 ¥30,000 享 7% OFF，未滿 ¥30,000 也有 5% OFF（原本 5%），再辦退稅。適用 Alpen Group 免稅店：SPORTS DEPO、GOLF5、Alpen Outdoors、ALPEN RUN、Alpen TOKYO／NAGOYA／OSAKA／FUKUOKA 等。',
    howToUse:
      '結帳前出示券面圖掃描對應條碼：單筆滿 ¥30,000 掃 7% 條碼，未滿 ¥30,000 掃 5% 條碼，再辦退稅（免稅需滿 ¥5,000）。不能與其他折扣併用、部分商品除外，非日本籍適用（券面條款）。',
    note: 'Alpen TOKYO 新宿三丁目店 2026/12/18 開幕。免稅店清單（官方 PDF）：https://store.alpen-group.jp/campaign/inbound/list.pdf',
    ctaText: '打開券面圖',
    expiresAt: '2027-01-11',
    url: '/coupons/alpen-group-2027-01-11.png',
    cities: ['tokyo', 'osaka-kyoto', 'kansai', 'osaka', 'nagoya', 'fukuoka']
  },
  {
    id: 'donki-tax-free-coupon',
    store: '唐吉訶德 DON QUIJOTE',
    keywords: ['donki', 'don quijote', '唐吉訶德', 'ドン・キホーテ', 'ドンキ'],
    benefit: '觀光客優惠券：含稅滿 ¥11,000 折 5%、滿 ¥33,000 折 7%，再辦退稅。',
    howToUse: '結帳前用手機現場開啟券頁出示條碼給店員掃（截圖無效），再出示護照辦退稅。不能與 majica 併用。',
    ctaText: '打開優惠券',
    expiresAt: '2027-12-31',
    url: 'https://livejapan.com/public/operation/coupon/donki/zh-tw.html',
    cities: ['tokyo', 'osaka-kyoto', 'kansai', 'osaka', 'nagoya', 'fukuoka', 'okinawa', 'shikoku']
  },
  {
    id: 'biccamera-tax-free-coupon',
    store: 'BicCamera・Kojima',
    keywords: ['biccamera', 'bic camera', 'kojima', 'ビックカメラ', 'コジマ'],
    benefit: '觀光客優惠券：家電相機折 7%、藥品化妝品折 5%、日本酒折 3%，再辦退稅。Apple、遊戲機等不適用。',
    howToUse: '付款前開啟券頁出示條碼給店員掃，折後滿 ¥5,000 才適用；出示護照辦退稅。',
    ctaText: '打開優惠券',
    expiresAt: '2027-04-30',
    url: 'https://livejapan.com/public/operation/coupon/biccamera/zh-tw.html',
    cities: ['tokyo', 'osaka-kyoto', 'kansai', 'osaka', 'nagoya', 'fukuoka', 'okinawa', 'shikoku']
  },
  {
    id: 'sugi-tax-free-coupon',
    store: '杉藥局 SUGI Pharmacy',
    keywords: ['sugi', '杉藥局', 'スギ薬局'],
    benefit: '免稅限定優惠券：滿 ¥10,000 折 4%、滿 ¥30,000 折 6%、滿 ¥50,000 折 8%，再辦退稅。',
    howToUse: '付款前出示官網優惠券與護照。處方藥、專櫃化妝品、一般食品（零食除外）不適用。',
    ctaText: '打開官網優惠券',
    expiresAt: '2027-02-28',
    url: 'https://www.sugi-net.jp/zh-tw/',
    cities: ['tokyo', 'osaka-kyoto', 'kansai', 'osaka', 'nagoya', 'fukuoka', 'okinawa', 'shikoku']
  },
  {
    id: 'daimaru-matsuzakaya-coupon',
    store: '大丸・松坂屋百貨',
    keywords: ['daimaru', 'matsuzakaya', '大丸', '松坂屋'],
    benefit: '訪日旅客優惠券：單筆含稅滿 ¥3,000 折 5%，可再辦退稅。適用心齋橋、梅田、京都、神戶、東京等 10 店。',
    howToUse: '到服務櫃檯出示護照領券（入境未滿 6 個月），購物開始就先出示，結帳折 5%。食品、特價品、精品專櫃不適用。',
    ctaText: '打開官方券頁',
    expiresAt: '2027-08-31',
    url: 'https://dmdepart.jp/fl/coupon/t/',
    cities: ['tokyo', 'osaka-kyoto', 'kansai', 'osaka', 'nagoya']
  },
  {
    id: 'yamada-denki-coupon',
    store: '山田電機 YAMADA・Best電器',
    keywords: ['yamada', 'labi', '山田電機', 'ヤマダ'],
    benefit: '觀光客優惠券：對象商品最高折 7%，退稅手續費 0 日圓。Apple、遊戲機不適用。',
    howToUse: '結帳前開啟券頁出示條碼給店員掃，出示護照辦退稅（折後未稅滿 ¥5,000）。',
    ctaText: '打開優惠券',
    expiresAt: '2027-03-31',
    url: 'https://livejapan.com/public/operation/coupon/yamadadenki/zh-tw.html',
    cities: ['tokyo', 'osaka-kyoto', 'kansai', 'osaka', 'nagoya', 'fukuoka', 'okinawa', 'shikoku']
  }
]
