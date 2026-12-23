// 韓國購物觀光客優惠券（2026-12-11 查證；只寫查證到的內容，過期自動隱藏）
// 來源備註：
// 連結一律直連官方／產品頁，不連整理文章（2026-12-12 使用者要求）：
// - 樂天百貨／樂天超市／樂天百貨釜山總店獨家：KKday 產品頁，經分潤 wrapper
//   帶使用者自己的 cid（config/affiliates.ts），不帶任何人的追蹤碼。
// - 新世界：VISITKOREA 繁體中文官方活動頁（GLOBAL SHOPPING FESTA 優惠券冊），至 2026-12-31。
// - Olive Young：明洞店官方中文 FAQ（/zh/，簡體中文，官方無繁中版）。
// - Olive Young：只寫韓國實體店即時退稅（官方明洞店 FAQ：護照正本、單筆 ₩15,000 以上、
//   參加店家結帳時直接退）。退多少是照消費金額的級距退固定金額，級距表依退稅公司
//   （Global Blue、Global TAX FREE 等）不同，查無韓國官方統一表（2026-12-23 查），
//   所以不寫百分比也不寫級距金額，只講「看級距、以退稅單為準」。Olive Young Global 是全球線上商城，
//   其社群追蹤折扣不列入韓國當地優惠。退稅是長期制度、無到期日，expiresAt 用 null。
import { buildAffiliateUrl, type AffiliateProvider } from '~/config/affiliates'
import { JAPAN_COUPONS } from '~/data/japanCoupons'

export interface KoreaCoupon {
  id: string
  store: string
  keywords: string[]
  benefit: string
  howToUse: string
  note?: string
  /** 卡片小標籤；預設「優惠券」，退稅類寫「即時退稅」 */
  label?: string
  /** 站點提示文字；預設「這家有觀光客優惠券」 */
  hintText?: string
  /** 指南卡按鈕文字；預設「看優惠券」 */
  ctaText?: string
  /** YYYY-MM-DD；null = 官方未寫到期日／長期制度 */
  expiresAt: string | null
  /** 直連官方／產品頁的乾淨網址（不含任何人的分潤參數） */
  url: string
  /** 有值時經分潤 wrapper 產生連結（帶使用者自己的 ID） */
  affiliateProvider?: AffiliateProvider
  cities: string[]
}

export const KOREA_COUPONS: KoreaCoupon[] = [
  {
    id: 'lotte-department-tourist-card',
    store: '樂天百貨 Lotte Department Store',
    keywords: ['樂天百貨', 'lotte department', '롯데백화점'],
    benefit:
      'KKday 免費電子券：買滿 ₩100,000 結帳現折 5%（最高折 ₩100,000），買滿 ₩300,000 再到贈品櫃台領 ₩20,000 禮券。另可帶護照到退稅櫃台辦 LOTTE Tourist Membership Card。',
    howToUse:
      '先在 KKday 領券，結帳前出示憑證條碼；禮券帶憑證、收據、退稅單和護照到贈品櫃台領。適用明洞總店、蠶室、釜山總店、光復店。',
    expiresAt: '2026-12-31',
    url: 'https://www.kkday.com/zh-tw/product/809078',
    affiliateProvider: 'KKday',
    cities: ['busan', 'seoul']
  },
  {
    id: 'lotte-mart-tourist-card',
    store: '樂天超市 Lotte Mart',
    keywords: ['樂天超市', 'lotte mart', '롯데마트'],
    benefit: 'KKday 行動版優惠券：買滿 ₩100,000 折 ₩6,000，韓國所有樂天超市可用（MAXX 除外）。',
    howToUse: '先在 KKday 領券，結帳時出示條碼掃描。酒類、香菸等部分商品不適用。',
    expiresAt: '2026-12-31',
    url: 'https://www.kkday.com/zh-tw/product/531429',
    affiliateProvider: 'KKday',
    cities: ['busan', 'seoul']
  },
  {
    id: 'lotte-busan-kkday-exclusive',
    store: '樂天百貨釜山總店（KKday 獨家）',
    keywords: ['樂天百貨釜山', 'lotte department store busan', '롯데백화점 부산본점'],
    benefit:
      '辦退稅送冰淇淋券（每人一次）；購物滿 ₩600,000 起享 5% 禮券回饋。',
    howToUse:
      '先在 KKday 領券，帶電子憑證、護照和退稅收據到釜山總店 7 樓活動廳兌換。只限釜山總店。',
    expiresAt: '2026-12-31',
    url: 'https://www.kkday.com/zh-tw/product/547572',
    affiliateProvider: 'KKday',
    cities: ['busan']
  },
  {
    id: 'shinsegae-visitkorea-festa',
    store: '新世界百貨 Shinsegae',
    keywords: ['新世界', 'shinsegae', '신세계'],
    benefit:
      'VISITKOREA 優惠券冊：服飾／美妝等買滿 ₩100,000 折 ₩10,000、餐飲買滿 ₩30,000 折 ₩5,000 等。',
    howToUse:
      '先註冊 VISITKOREA 會員、把優惠券存下來，到店出示 My Page 裡的券給外國顧客服務中心（本店、江南、Centum City、Times Square）。',
    expiresAt: '2026-12-31',
    url: 'https://big5chinese.visitkorea.or.kr/svc/contents/contentsView.do?menuSn=654&vcontsId=1593305',
    cities: ['busan', 'seoul']
  },
  {
    id: 'olive-young-instant-tax-refund',
    store: 'Olive Young',
    keywords: ['olive young', 'oliveyoung', '올리브영'],
    label: '即時退稅',
    hintText: '這家可即時退稅，記得帶護照',
    ctaText: '看退稅說明',
    benefit:
      '不是折扣券，是退稅：參加即時退稅的店家，結帳時直接把稅退掉。退多少照消費金額的級距算，買越多退越多，實際金額看退稅單。',
    howToUse:
      '帶護照正本，單筆買滿 ₩15,000，結帳前先把護照給店員。不是每家分店都有即時退稅，結帳前先問店員。',
    note: '沒帶護照正本的話，拿退稅單到機場退稅櫃台退。衛生用品、購物袋、果乾類不能退稅。',
    expiresAt: null,
    url: 'https://myeongdongtown.oliveyoung.com/zh/',
    cities: ['busan', 'seoul']
  }
]

/** 優惠券連結：KKday 等經分潤 wrapper（帶使用者自己的 cid），其餘直連官方頁 */
export function couponHref(coupon: KoreaCoupon, source = 'korea_coupon'): string {
  return coupon.affiliateProvider
    ? buildAffiliateUrl(coupon.affiliateProvider, coupon.url, `${source}_${coupon.id}`)
    : coupon.url
}

function todayKey(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** 還沒過期的優惠券（expiresAt 早於今天就隱藏；null 視為未定、照常顯示） */
export function activeCoupons(now: Date = new Date()): KoreaCoupon[] {
  const today = todayKey(now)
  return [...KOREA_COUPONS, ...JAPAN_COUPONS].filter((coupon) => !coupon.expiresAt || coupon.expiresAt >= today)
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/\s+/g, '')
}

/** 站點名稱對到哪張優惠券；對不到或已過期回 null（關鍵字越長越優先，避免誤判） */
export function matchCouponForStop(
  name: string | null | undefined,
  now: Date = new Date()
): KoreaCoupon | null {
  if (!name) return null
  const normalized = normalizeName(name)
  let best: KoreaCoupon | null = null
  let bestLength = 0
  for (const coupon of activeCoupons(now)) {
    for (const keyword of coupon.keywords) {
      const normalizedKeyword = normalizeName(keyword)
      if (normalizedKeyword && normalized.includes(normalizedKeyword) && normalizedKeyword.length > bestLength) {
        best = coupon
        bestLength = normalizedKeyword.length
      }
    }
  }
  return best
}
