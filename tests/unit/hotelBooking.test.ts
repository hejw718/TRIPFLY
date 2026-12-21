import { describe, expect, it } from 'vitest'
import type { H3Event } from 'h3'
import { createCloudTrip, getCloudTrip, updateCloudTrip, verifyCloudTripEditKey } from '~/server/utils/tripStore'
import {
  HOTEL_BOOKING_MAX_STAYS,
  HOTEL_BOOKING_TEXT_MAX,
  cancelDeadlineStatus,
  cleanPhone,
  hotelBookingSummary,
  sanitizeHotelBooking,
  sanitizeHotelBookings,
  telHref,
} from '~/utils/hotelBooking'
import { hasPrivateNote, sanitizePrivateNotes, withoutPrivateNotes } from '~/utils/privateNotes'
import { decodePlannerSharePayload, encodePlannerSharePayload } from '~/utils/routeMath'
import { buildCommunityItinerary, type PublishPayload } from '~/utils/publishItinerary'
import { buildTripExportModel, formatTripAsLineText } from '~/utils/tripExportModel'
import { describePlanDifferences } from '~/utils/planDiff'
import type { PlannerState } from '~/types/travel'
import { makePlace, makeState } from './fixtures'

const BOOKING = {
  roomType: '雙人房 ROOMSECRET',
  amount: '¥32,000',
  booker: '小明',
  payment: '到店付款',
  cancelDate: '2027-03-08',
  cancelTime: '18:00',
  phone: '+81 6-1234-5678',
}

function fakeKvEvent() {
  const map = new Map<string, string>()
  const kv = {
    get: async (key: string, type?: string) => {
      const raw = map.get(key)
      if (raw === undefined) return null
      return type === 'json' ? JSON.parse(raw) : raw
    },
    put: async (key: string, value: string) => { map.set(key, value) },
  }
  const event = { context: { cloudflare: { env: { TRIPS_KV: kv } } } } as unknown as H3Event
  return { event, map }
}

const hotel = makePlace('h1', 34.66, 135.5, { name: 'Hotel K' })
const planWithBooking = (booking: Record<string, unknown> = BOOKING): PlannerState =>
  makeState({
    title: '京阪神',
    customPlaces: [makePlace('a', 34.67, 135.5)],
    days: [
      { dayNumber: 1, title: 'D1', placeIds: ['a'] },
      { dayNumber: 2, title: 'D2', placeIds: ['a'] },
    ],
    hotels: [{ id: 'stay-1', place: hotel, checkInDay: 1, checkOutDay: 2 }],
    privateNotes: { hotelBookings: { 'stay-1': booking }, updatedAt: '2026-12-21T01:00:00Z' },
  } as Partial<PlannerState>)

describe('sanitizeHotelBooking', () => {
  it('合法欄位保留、空白收斂', () => {
    expect(sanitizeHotelBooking({ ...BOOKING, roomType: '  雙人房   2 床 ' })).toEqual({ ...BOOKING, roomType: '雙人房 2 床' })
  })
  it('全部空白 → undefined；不是物件 → undefined', () => {
    expect(sanitizeHotelBooking({ roomType: ' ', phone: 'abc' })).toBeUndefined()
    expect(sanitizeHotelBooking(null)).toBeUndefined()
    expect(sanitizeHotelBooking([BOOKING])).toBeUndefined()
  })
  it('日期格式不對丟掉；沒有日期時時間也丟掉', () => {
    expect(sanitizeHotelBooking({ cancelDate: '2027/03/08', cancelTime: '18:00', booker: 'A' })).toEqual({ booker: 'A' })
    expect(sanitizeHotelBooking({ cancelDate: '2027-13-01', booker: 'A' })).toEqual({ booker: 'A' })
    expect(sanitizeHotelBooking({ cancelDate: '2027-03-08', cancelTime: '25:00' })).toEqual({ cancelDate: '2027-03-08' })
  })
  it('文字超過上限截斷；電話只留數字與符號', () => {
    expect(sanitizeHotelBooking({ amount: '1'.repeat(200) })!.amount!.length).toBe(HOTEL_BOOKING_TEXT_MAX)
    expect(cleanPhone('電話：+81 (6) 1234-5678 <script>')).toBe('+81 (6) 1234-5678')
  })
  it('整份：壞的拿掉，最多 30 間', () => {
    const many = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`s${i}`, { booker: 'A' }]))
    expect(Object.keys(sanitizeHotelBookings(many)).length).toBe(HOTEL_BOOKING_MAX_STAYS)
    expect(sanitizeHotelBookings({ a: {}, b: { booker: 'B' }, '': { booker: 'C' } })).toEqual({ b: { booker: 'B' } })
    expect(sanitizeHotelBookings('x')).toEqual({})
  })
  it('私人備註整理時一起整理；只有訂房資料也算有私人內容', () => {
    const out = sanitizePrivateNotes({ hotelBookings: { 'stay-1': { ...BOOKING, junk: 1 }, bad: {} }, updatedAt: '2026-12-21T01:00:00Z' })!
    expect(out.hotelBookings).toEqual({ 'stay-1': BOOKING })
    expect(out.updatedAt).toBe('2026-12-21T01:00:00.000Z')
    expect(hasPrivateNote(out)).toBe(true)
  })
})

describe('顯示文字', () => {
  it('摘要依序串起來，缺的跳過', () => {
    expect(hotelBookingSummary(BOOKING)).toBe('雙人房 ROOMSECRET・¥32,000・小明訂・到店付款')
    expect(hotelBookingSummary({ amount: '¥1' })).toBe('¥1')
    expect(hotelBookingSummary(undefined)).toBe('')
  })
  it('取消期限：還早／3 天內／當天／已過', () => {
    const now = new Date(2027, 2, 1, 12, 0)
    expect(cancelDeadlineStatus({ cancelDate: '2027-03-20' }, now)).toEqual({ text: '3/20 前可免費取消', tone: 'ok' })
    expect(cancelDeadlineStatus({ cancelDate: '2027-03-03', cancelTime: '18:00' }, now)).toEqual({ text: '3/3 18:00 前可免費取消・剩 2 天', tone: 'soon' })
    expect(cancelDeadlineStatus({ cancelDate: '2027-03-01', cancelTime: '18:00' }, now)).toEqual({ text: '今天 18:00 前可免費取消', tone: 'soon' })
    expect(cancelDeadlineStatus({ cancelDate: '2027-03-01', cancelTime: '09:00' }, now)?.tone).toBe('past')
    expect(cancelDeadlineStatus({ cancelDate: '2027-03-01' }, now)?.text).toBe('今天前可免費取消')
    expect(cancelDeadlineStatus({ cancelDate: '2027-02-27' }, now)).toEqual({ text: '免費取消期限已過（2/27）', tone: 'past' })
    expect(cancelDeadlineStatus({}, now)).toBeNull()
  })
  it('撥號連結', () => {
    expect(telHref('+81 6-1234-5678')).toBe('tel:+81612345678')
    expect(telHref('12')).toBe('')
    expect(telHref(undefined)).toBe('')
  })
})

describe('雲端行程：訂房資料只給有共編金鑰的人', () => {
  it('存在 plan 之外；沒金鑰、金鑰錯、驗證用的都拿不到；金鑰對拿得到', async () => {
    const { event, map } = fakeKvEvent()
    const { record } = await createCloudTrip(planWithBooking(), event)
    const raw = JSON.parse(map.get(`cloud-trip:${record.id}`)!)
    expect(JSON.stringify(raw.plan)).not.toContain('ROOMSECRET')
    expect(raw.privateNotes.hotelBookings['stay-1'].roomType).toBe(BOOKING.roomType)
    for (const key of [undefined, '', 'WRONG']) {
      expect(JSON.stringify(await getCloudTrip(record.id, event, key))).not.toContain('ROOMSECRET')
    }
    expect(JSON.stringify(await verifyCloudTripEditKey(record.id, record.editKey, event))).not.toContain('ROOMSECRET')
    const mine = await getCloudTrip(record.id, event, record.editKey)
    expect(mine!.plan.privateNotes?.hotelBookings?.['stay-1']).toEqual(BOOKING)
  })

  it('沒送私人資料的回存保留；清空後不會被舊資料救回來', async () => {
    const { event, map } = fakeKvEvent()
    const { record } = await createCloudTrip(planWithBooking(), event)
    const shared = withoutPrivateNotes(planWithBooking()) as PlannerState
    const r1 = await updateCloudTrip(record.id, record.editKey, 1, shared, event)
    expect(r1.status === 'ok' && r1.trip.plan.privateNotes?.hotelBookings?.['stay-1']?.booker).toBe('小明')
    const r2 = await updateCloudTrip(record.id, record.editKey, 2, { ...shared, privateNotes: {} } as PlannerState, event)
    expect(r2.status).toBe('ok')
    expect(map.get(`cloud-trip:${record.id}`)).not.toContain('ROOMSECRET')
    await updateCloudTrip(record.id, record.editKey, 3, shared, event)
    expect((await getCloudTrip(record.id, event, record.editKey))!.plan.privateNotes).toBeUndefined()
  })
})

describe('其他出口都不含訂房資料', () => {
  it('分享網址', () => {
    const token = encodePlannerSharePayload(planWithBooking())
    expect(JSON.stringify(decodePlannerSharePayload(token, 'x'))).not.toContain('ROOMSECRET')
  })
  it('公開攻略：payload 夾帶也不會出現', () => {
    const body = {
      title: '京阪神', authorName: '旅人', cityId: 'kansai', transportMode: 'transit',
      days: [{ dayNumber: 1, title: 'D1', placeIds: ['a'] }],
      customPlaces: [makePlace('a', 34.67, 135.5)],
      privateNotes: { hotelBookings: { 'stay-1': BOOKING } },
    } as unknown as PublishPayload
    const out = JSON.stringify(buildCommunityItinerary(body, new Date('2026-12-21T00:00:00Z')))
    expect(out).not.toContain('ROOMSECRET')
    expect(out).not.toContain('1234-5678')
  })
  it('LINE 文字匯出不帶', () => {
    const text = formatTripAsLineText(buildTripExportModel(planWithBooking()))
    expect(text).not.toContain('ROOMSECRET')
    expect(text).not.toContain('1234-5678')
  })
  it('衝突比對：訂房資料不同列出「訂房資料」，修改時間不算', () => {
    const a = planWithBooking()
    const b = planWithBooking()
    b.privateNotes!.updatedAt = '2027-01-01T00:00:00Z'
    expect(describePlanDifferences(a, b)).toEqual([])
    expect(describePlanDifferences(a, planWithBooking({ ...BOOKING, amount: '¥1' }))).toEqual(['訂房資料'])
  })
})
