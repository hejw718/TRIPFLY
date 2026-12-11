import { getPlaceById } from '~/data/places'
import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import { saveCommunityItinerary } from '~/server/utils/communityStore'
import {
  checkPublicTextModeration,
  checkSimpleRateLimit,
} from '~/server/utils/contentModeration'
import type { CityId, PlannerDayData, PublicItinerary } from '~/types/travel'

interface PublishPayload {
  title: string
  authorName: string
  summaryNote: string
  travelStyle: string
  cityId: CityId
  transportMode: 'transit' | 'car'
  days: PlannerDayData[]
}

const CITY_META: Record<CityId, { cityName: string; country: string }> = {
  busan: { cityName: '釜山', country: '韓國' },
  seoul: { cityName: '首爾', country: '韓國' },
  kansai: { cityName: '京阪神', country: '日本' },
  tokyo: { cityName: '東京', country: '日本' },
  okinawa: { cityName: '沖繩', country: '日本' },
  shikoku: { cityName: '四國', country: '日本' }
}

// 接收作者公開分享的行程，自動補齊預算、時間軸與交通套票後刊登至公開行程誌
export default defineEventHandler(async (event) => {
  const body = await readBody<PublishPayload>(event)

  const title = String(body?.title || '').trim()
  const authorName = String(body?.authorName || '').trim()
  const summaryNote = String(body?.summaryNote || '').trim()
  // 標籤可多個（、，,・分隔），去重後以「、」串接，如 一日快閃、醫美、購物、西面南浦
  const travelStyleTags = [
    ...new Set(
      String(body?.travelStyle || '')
        .split(/[、，,・/]/)
        .map((tag) => tag.trim())
        .filter(Boolean)
    )
  ].slice(0, 6)
  const cityId: CityId = body?.cityId && CITY_META[body.cityId] ? body.cityId : 'busan'

  if (!authorName) {
    throw createError({
      statusCode: 400,
      statusMessage: '請填寫作者署名（暱稱），公開頁會顯示這個名字。'
    })
  }
  if (!title || !Array.isArray(body?.days)) {
    throw createError({ statusCode: 400, statusMessage: '請填寫行程標題並至少安排 1 個景點' })
  }

  // 防洗版頻率限制：同來源每 10 分鐘最多公開投稿 3 筆
  const allowedByRate = await checkSimpleRateLimit(event, 'publish-itinerary', 3, 10 * 60 * 1000)
  if (!allowedByRate) {
    throw createError({
      statusCode: 429,
      statusMessage: '短時間內投稿次數過多，請稍候 10 分鐘後再試。',
    })
  }

  // 不雅字詞、外部廣告網址與字數上限檢查
  const fieldsToCheck: Array<{ label: string; value: string; maxLength: number }> = [
    { label: '行程標題', value: title, maxLength: 60 },
    { label: '作者署名', value: authorName, maxLength: 20 },
    { label: '旅遊風格標籤', value: travelStyleTags.join('、'), maxLength: 60 },
    { label: '推薦心得', value: summaryNote, maxLength: 180 },
    ...body.days.slice(0, 14).map((d, idx) => ({
      label: `第 ${idx + 1} 天標題`,
      value: String(d?.title || ''),
      maxLength: 50,
    })),
  ]
  const moderation = checkPublicTextModeration(fieldsToCheck)
  if (!moderation.ok) {
    throw createError({
      statusCode: 400,
      statusMessage: moderation.reason || '內容包含不適當字詞，請修改後再試。',
    })
  }

  const nonEmptyDays = body.days.filter(
    (d) => Array.isArray(d.placeIds) && d.placeIds.length > 0
  )
  if (nonEmptyDays.length === 0) {
    throw createError({ statusCode: 400, statusMessage: '請至少安排 1 個景點再公開分享' })
  }

  // 沒填標籤時依天數給預設，不要把一日快閃標成家族慢旅
  const travelStyle =
    travelStyleTags.join('、') ||
    (nonEmptyDays.length === 1
      ? '一日快閃'
      : nonEmptyDays.length === 2
        ? '週末小旅行'
        : '順路實測')

  const meta = CITY_META[cityId]
  const now = new Date()
  const slug = `community-${cityId}-${nonEmptyDays.length}d-${now.getTime().toString(36)}`
  // 公開日期以台灣日期為準，避免凌晨投稿被 UTC 算成前一天
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now)

  let totalCostTwd = 0

  const formattedDays = nonEmptyDays.map((day, dIdx) => {
    let dayFoodTicket = 0
    const stops = day.placeIds
      .map((placeId, sIdx) => {
        const place = getPlaceById(placeId)
        if (!place) return null
        dayFoodTicket += place.estimatedCostTwd
        const startHour = Math.min(20, 9 + sIdx * 2)
        return {
          placeId: place.id,
          startTime: `${String(startHour).padStart(2, '0')}:00`,
          note: place.summary
        }
      })
      .filter((s): s is NonNullable<typeof s> => Boolean(s))

    const dayTransport = body.transportMode === 'car' ? 500 : 280
    totalCostTwd += dayFoodTicket + dayTransport

    return {
      dayNumber: dIdx + 1,
      title: day.title || `第 ${dIdx + 1} 天順路路線`,
      summary: `由 ${authorName} 分享的 ${meta.cityName} 第 ${dIdx + 1} 天實戰動線。`,
      estimatedTransportTwd: dayTransport,
      estimatedFoodTicketTwd: dayFoodTicket,
      stops
    }
  })

  // 自動繼承同城市精選行程的建議交通套票
  const referenceTrip = PUBLIC_ITINERARIES.find((item) => item.cityId === cityId)
  const recommendedPasses = referenceTrip?.recommendedPasses || []

  const entry: PublicItinerary = {
    slug,
    title,
    seoTitle: `${title}｜${authorName} 分享的 ${meta.cityName} ${nonEmptyDays.length} 日行程`,
    seoDescription:
      summaryNote ||
      `由旅人 ${authorName} 公開分享的 ${meta.cityName} ${nonEmptyDays.length} 日自由行順路攻略，附完整逐日動線與地圖預覽。`,
    cityId,
    cityName: meta.cityName,
    country: meta.country,
    daysCount: nonEmptyDays.length,
    travelStyle,
    heroGradient: 'from-stone-800 to-stone-700',
    highlights: [
      summaryNote || `${authorName} 實測排程分享`,
      `共 ${nonEmptyDays.length} 天・${formattedDays.reduce((acc, d) => acc + d.stops.length, 0)} 個精選站點`,
      '可一鍵複製到你的排程工作台微調'
    ],
    totalBudgetTwd: `約 NT$ ${Math.max(1500, totalCostTwd).toLocaleString()} / 人（不含機票住宿）`,
    bestSeason: '全年皆宜',
    transportMode: body.transportMode === 'car' ? '自駕為主' : '大眾運輸',
    updatedAt: today,
    publishedAt: now.toISOString(),
    authorName,
    isCommunity: true,
    recommendedPasses,
    days: formattedDays,
    faqs: [
      {
        question: '這份旅人分享的行程可以直接修改成我的版本嗎？',
        answer:
          '可以！點擊頁面上方的「複製到我的排程工作台修改」，免登入即可自由增減景點、調整順序並重新計算移動時間。'
      }
    ]
  }

  const { storageMode } = await saveCommunityItinerary(entry, event)
  return { ok: true, itinerary: entry, storageMode }
})
