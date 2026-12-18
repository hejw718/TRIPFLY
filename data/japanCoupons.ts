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
  }
]
