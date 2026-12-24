import { describe, expect, it } from 'vitest'
import {
  MEETUP_PLACE_MAX_CHARS,
  meetupLabel,
  meetupPlaceSuggestions,
  sanitizeDayMeetups,
  sanitizeMeetup,
} from '~/utils/dayMeetup'
import { decodePlannerSharePayload, encodePlannerSharePayload } from '~/utils/routeMath'
import { validateAndSanitizePlan } from '~/server/utils/tripStore'
import { buildCommunityItinerary, type PublishPayload } from '~/utils/publishItinerary'
import { buildTripExportModel, formatTripAsLineText } from '~/utils/tripExportModel'
import { describePlanDifferences } from '~/utils/planDiff'
import type { PlannerState } from '~/types/travel'
import { makePlace, makeState } from './fixtures'

const planWithMeetup = (meetup: unknown = { time: '08:30', place: '飯店大廳' }): PlannerState =>
  makeState({
    title: '京阪神',
    customPlaces: [makePlace('a', 34.67, 135.5, { name: '道頓堀' })],
    days: [
      { dayNumber: 1, title: 'D1', placeIds: ['a'], meetup } as PlannerState['days'][number],
      { dayNumber: 2, title: 'D2', placeIds: ['a'] },
    ],
  })

describe('sanitizeMeetup', () => {
  it('合法的時間與地點原樣保留（地點去頭尾、收斂空白）', () => {
    expect(sanitizeMeetup({ time: '08:30', place: '  飯店   大廳 ' })).toEqual({ time: '08:30', place: '飯店 大廳' })
  })
  it('時間格式不對就丟掉時間，只留地點', () => {
    expect(sanitizeMeetup({ time: '8:30', place: 'A' })).toEqual({ place: 'A' })
    expect(sanitizeMeetup({ time: '24:00', place: 'A' })).toEqual({ place: 'A' })
    expect(sanitizeMeetup({ time: 830, place: 'A' })).toEqual({ place: 'A' })
  })
  it('兩者都空或不是物件 → undefined', () => {
    expect(sanitizeMeetup({ time: '', place: '   ' })).toBeUndefined()
    expect(sanitizeMeetup(null)).toBeUndefined()
    expect(sanitizeMeetup('08:30')).toBeUndefined()
  })
  it('地點超過上限截斷', () => {
    const m = sanitizeMeetup({ place: '站'.repeat(200) })
    expect(m?.place?.length).toBe(MEETUP_PLACE_MAX_CHARS)
  })
})

describe('sanitizeDayMeetups', () => {
  it('沒有任何一天帶 meetup 時回傳同一個物件', () => {
    const plan = makeState({ days: [{ dayNumber: 1, title: '', placeIds: [] }] })
    expect(sanitizeDayMeetups(plan)).toBe(plan)
  })
  it('空的、壞的 meetup 欄位整個拿掉；好的留下', () => {
    const plan = makeState({
      days: [
        { dayNumber: 1, title: '', placeIds: [], meetup: { time: '', place: '' } },
        { dayNumber: 2, title: '', placeIds: [], meetup: { time: '09:00', place: 'X', extra: 1 } as never },
      ],
    })
    const out = sanitizeDayMeetups(plan)
    expect('meetup' in out.days[0]).toBe(false)
    expect(out.days[1].meetup).toEqual({ time: '09:00', place: 'X' })
  })
})

describe('顯示文字、地點快選', () => {
  it('meetupLabel 三種組合', () => {
    expect(meetupLabel({ time: '08:30', place: '大廳' })).toBe('08:30 集合・大廳')
    expect(meetupLabel({ time: '08:30' })).toBe('08:30 集合')
    expect(meetupLabel({ place: '大廳' })).toBe('集合：大廳')
    expect(meetupLabel(undefined)).toBe('')
  })
  it('meetupLabel 沒存集合時間時用這天出發時間補；存過的舊時間優先', () => {
    expect(meetupLabel({ place: '大廳' }, '10:00')).toBe('10:00 集合・大廳')
    expect(meetupLabel({ time: '08:30', place: '大廳' }, '10:00')).toBe('08:30 集合・大廳')
    expect(meetupLabel(undefined, '10:00')).toBe('')
  })
  it('地點快選：飯店大廳、第一站，去重', () => {
    expect(meetupPlaceSuggestions({ hotelName: 'Hotel K', firstStopName: '伏見稻荷' })).toEqual(['Hotel K 大廳', '伏見稻荷'])
    expect(meetupPlaceSuggestions({})).toEqual(['飯店大廳'])
    expect(meetupPlaceSuggestions({ firstStopName: '飯店大廳' })).toEqual(['飯店大廳'])
    expect(meetupPlaceSuggestions({ firstStopName: '釜山樂天世界（Lotte World Adventure Busan）' })).toEqual([
      '飯店大廳',
      '釜山樂天世界',
    ])
  })
})

describe('集合資訊在各處的流向', () => {
  it('分享連結編碼／解碼來回不掉', () => {
    const decoded = decodePlannerSharePayload(encodePlannerSharePayload(planWithMeetup()), 'x')
    expect(decoded?.days[0].meetup).toEqual({ time: '08:30', place: '飯店大廳' })
    expect(decoded?.days[1].meetup).toBeUndefined()
  })

  it('雲端存檔：壞資料清掉、好資料保留', () => {
    const ok = validateAndSanitizePlan(planWithMeetup({ time: '99:99', place: '  ' }))
    expect(ok.ok).toBe(true)
    expect('meetup' in ok.sanitized!.days[0]).toBe(false)
    const good = validateAndSanitizePlan(planWithMeetup())
    expect(good.sanitized!.days[0].meetup).toEqual({ time: '08:30', place: '飯店大廳' })
  })

  it('公開攻略不帶集合資訊', () => {
    const body = {
      title: '京阪神', authorName: '旅人', cityId: 'osaka', transportMode: 'transit',
      days: [{ dayNumber: 1, title: 'D1', placeIds: ['a'], meetup: { time: '07:10', place: 'MEETSECRET 南口' } }],
      customPlaces: [makePlace('a', 34.67, 135.5)],
    } as unknown as PublishPayload
    const out = JSON.stringify(buildCommunityItinerary(body, new Date('2026-12-21T00:00:00Z')))
    expect(out).not.toContain('MEETSECRET')
    expect(out).not.toContain('07:10')
  })

  it('LINE 文字：有設定的那天在日標題下面出現一次', () => {
    const text = formatTripAsLineText(buildTripExportModel(planWithMeetup()))
    expect(text.split('📍 08:30 集合・飯店大廳').length - 1).toBe(1)
    const lines = text.split('\n')
    const i = lines.findIndex((l) => l.includes('第 1 天'))
    expect(lines[i + 1]).toBe('📍 08:30 集合・飯店大廳')
  })

  it('衝突比對：集合不同列出「D1 集合地點」', () => {
    expect(describePlanDifferences(planWithMeetup(), planWithMeetup({ time: '09:00', place: '飯店大廳' }))).toEqual([
      'D1 集合地點',
    ])
    expect(describePlanDifferences(planWithMeetup(), planWithMeetup())).toEqual([])
  })
})
