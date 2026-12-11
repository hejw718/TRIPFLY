// 韓國購物觀光客優惠券（2026-12-11 查證；只寫查證到的內容，過期自動隱藏）
// 來源備註：
// - 樂天：官方頁面未被搜尋索引，連結先指向整理報導；優惠內容經多篇引用樂天指南的報導查證
//   （Tourist Membership Card 效期 2026-01-02 至 2026-12-31；樂天超市最高折 ₩10,000，
//   媒體報導為 7%）。找到官方頁後請換掉 url。
// - 新世界：VISITKOREA 官方活動頁（GLOBAL SHOPPING FESTA 優惠券冊），至 2026-12-31。
// - Olive Young：官方活動頁未寫到期日與門檻／上限，expiresAt 用 null，畫面顯示「以官方頁面為準」；
//   退稅門檻（單張收據 ₩15,000、即時退稅）經多個來源查證。
export interface KoreaCoupon {
  id: string
  store: string
  keywords: string[]
  benefit: string
  howToUse: string
  note?: string
  /** YYYY-MM-DD；null = 官方未寫到期日 */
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
    url: 'https://thesmartlocal.com/read/lotte-tourist-membership-card-korea/',
    cities: ['busan', 'seoul']
  },
  {
    id: 'lotte-mart-tourist-card',
    store: '樂天超市 Lotte Mart',
    keywords: ['樂天超市', 'lotte mart', '롯데마트'],
    benefit: '同一張 LOTTE Tourist Membership Card，在樂天超市最高可折 ₩10,000。',
    howToUse: '先帶護照到樂天百貨的退稅櫃台辦卡，再到樂天超市結帳時使用。',
    expiresAt: '2026-12-31',
    url: 'https://thesmartlocal.com/read/lotte-tourist-membership-card-korea/',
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
    url: 'https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=1593302',
    cities: ['busan', 'seoul']
  },
  {
    id: 'olive-young-global-follow',
    store: 'Olive Young',
    keywords: ['olive young', 'oliveyoung', '올리브영'],
    benefit:
      '追蹤 Olive Young Global 社群帳號，出示追蹤畫面給店員，享 5% 折扣（限參加的分店，每人一次，不能和其他優惠一起用）。',
    howToUse: '結帳前把追蹤畫面給店員看就可以。',
    note: '退稅：帶護照，單張收據買滿 ₩15,000，參加的店家可以即時退稅。',
    expiresAt: null,
    url: 'https://global.oliveyoung.com/event/detail?eventNo=EV250400330',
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
