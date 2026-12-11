// 韓國購物觀光客優惠券（2026-12-11 查證；只寫查證到的內容，過期自動隱藏）
// 來源備註：
// 連結優先中文頁（2026-12-11 實查可開、內容相同）：
// - 樂天：官方中文頁未被搜尋索引，連結指向繁中整理頁 hantabi.org/korea/coupons
//   （含樂天百貨觀光客會員卡與 LOTTE MART 立減，效期至 2026-12-31）。
//   找到樂天官方中文頁後請換掉 url。
// - 新世界：VISITKOREA 繁體中文官方活動頁（GLOBAL SHOPPING FESTA 優惠券冊），至 2026-12-31。
// - Olive Young：明洞店官方中文 FAQ（/zh/，簡體中文，官方無繁中版）。
// - Olive Young：只寫韓國實體店即時退稅（官方明洞店 FAQ：護照正本、單筆 ₩15,000 以上、
//   參加店家結帳時直接退，退稅率約 5–8%）。Olive Young Global 是全球線上商城，
//   其社群追蹤折扣不列入韓國當地優惠。退稅是長期制度、無到期日，expiresAt 用 null。
export interface KoreaCoupon {
  id: string
  store: string
  keywords: string[]
  benefit: string
  howToUse: string
  note?: string
  /** 卡片小標籤；預設「優惠券」，退稅類寫「即時退稅」 */
  label?: string
  /** 站點提示文字；預設「這家有觀光客優惠券 →」 */
  hintText?: string
  /** 指南卡按鈕文字；預設「看優惠券 ↗」 */
  ctaText?: string
  /** YYYY-MM-DD；null = 官方未寫到期日／長期制度 */
  expiresAt: string | null
  url: string
  cities: string[]
}

export const KOREA_COUPONS: KoreaCoupon[] = [
  {
    id: 'lotte-department-tourist-card',
    store: '樂天百貨 Lotte Department Store',
    keywords: ['樂天百貨', 'lotte department', '롯데백화점'],
    benefit:
      '外國觀光客辦 LOTTE Tourist Membership Card，買滿 ₩100,000 可用 5% 優惠券（數量有限，辦卡送的券 30 天內有效）。',
    howToUse:
      '帶護照到退稅櫃台辦卡（明洞本店 1F、蠶室、釜山本店 1F），填同意書和 email 就可以。',
    expiresAt: '2026-12-31',
    url: 'https://hantabi.org/korea/coupons',
    cities: ['busan', 'seoul']
  },
  {
    id: 'lotte-mart-tourist-card',
    store: '樂天超市 Lotte Mart',
    keywords: ['樂天超市', 'lotte mart', '롯데마트'],
    benefit: '同一張 LOTTE Tourist Membership Card，在樂天超市最高可折 ₩10,000。',
    howToUse: '先帶護照到樂天百貨的退稅櫃台辦卡，再到樂天超市結帳時使用。',
    expiresAt: '2026-12-31',
    url: 'https://hantabi.org/korea/coupons',
    cities: ['busan', 'seoul']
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
    hintText: '這家可即時退稅，記得帶護照 →',
    ctaText: '看退稅說明 ↗',
    benefit:
      '不是折扣券，是退稅：參加即時退稅的店家，結帳時直接把稅退掉，退稅率約 5–8%。',
    howToUse:
      '帶護照正本，單筆買滿 ₩15,000，結帳前先把護照給店員。不是每家分店都有即時退稅，結帳前先問店員。',
    note: '沒帶護照正本的話，拿退稅單到機場退稅櫃台退。衛生用品、購物袋、果乾類不能退稅。',
    expiresAt: null,
    url: 'https://myeongdongtown.oliveyoung.com/zh/',
    cities: ['busan', 'seoul']
  }
]

function todayKey(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** 還沒過期的優惠券（expiresAt 早於今天就隱藏；null 視為未定、照常顯示） */
export function activeCoupons(now: Date = new Date()): KoreaCoupon[] {
  const today = todayKey(now)
  return KOREA_COUPONS.filter((coupon) => !coupon.expiresAt || coupon.expiresAt >= today)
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
