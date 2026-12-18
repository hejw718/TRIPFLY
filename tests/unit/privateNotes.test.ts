import { describe, expect, it } from 'vitest'
import type { H3Event } from 'h3'
import { createCloudTrip, getCloudTrip, updateCloudTrip, verifyCloudTripEditKey } from '~/server/utils/tripStore'
import { PRIVATE_NOTE_MAX_CHARS, sanitizePrivateNotes, tripReadHeaders, withoutPrivateNotes } from '~/utils/privateNotes'
import { decodePlannerSharePayload, encodePlannerSharePayload } from '~/utils/routeMath'
import { buildCommunityItinerary, type PublishPayload } from '~/utils/publishItinerary'
import { describePlanDifferences } from '~/utils/planDiff'
import type { PlannerState } from '~/types/travel'
import { makePlace, makeState } from './fixtures'

const SECRET = '飯店 ¥32,000 小明刷卡 訂單 ZX-9981'

/** 假的 Cloudflare KV：存原始 JSON 字串，才能檢查實際寫進去的內容 */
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

const planWithNote = (note = SECRET): PlannerState =>
  makeState({
    title: '北九州',
    days: [{ dayNumber: 1, title: 'D1', placeIds: ['a'] }],
    customPlaces: [makePlace('a', 33.8, 130.8)],
    privateNotes: { note, updatedAt: '2026-12-18T01:00:00Z' },
  } as Partial<PlannerState>)

describe('sanitizePrivateNotes', () => {
  it('不是物件＝沒送（undefined）；空白＝清空（{}）', () => {
    expect(sanitizePrivateNotes(undefined)).toBeUndefined()
    expect(sanitizePrivateNotes('x')).toBeUndefined()
    expect(sanitizePrivateNotes([])).toBeUndefined()
    expect(sanitizePrivateNotes({ note: '   \n ' , updatedAt: '2026-12-18T01:00:00Z' })).toEqual({})
  })

  it('換行統一、超過上限截斷、時間轉 ISO、壞時間丟掉', () => {
    const out = sanitizePrivateNotes({ note: 'a\r\nb' + 'x'.repeat(PRIVATE_NOTE_MAX_CHARS), updatedAt: '2026-12-18T09:00:00+08:00' })!
    expect(out.note!.length).toBe(PRIVATE_NOTE_MAX_CHARS)
    expect(out.note!.startsWith('a\nb')).toBe(true)
    expect(out.updatedAt).toBe('2026-12-18T01:00:00.000Z')
    expect(sanitizePrivateNotes({ note: 'ok', updatedAt: 'nope' })).toEqual({ note: 'ok' })
  })

  it('讀取標頭：有金鑰才帶', () => {
    expect(tripReadHeaders('')).toBeUndefined()
    expect(tripReadHeaders('K')).toEqual({ 'x-trip-edit-key': 'K' })
  })
})

describe('雲端行程：私人備註只給有共編金鑰的人', () => {
  it('建立時存在 plan 之外；plan 的 JSON 完全不含備註', async () => {
    const { event, map } = fakeKvEvent()
    const { record } = await createCloudTrip(planWithNote(), event)
    const raw = JSON.parse(map.get(`cloud-trip:${record.id}`)!)
    expect(raw.privateNotes.note).toBe(SECRET)
    expect(JSON.stringify(raw.plan)).not.toContain('ZX-9981')
  })

  it('沒帶金鑰或金鑰錯：拿不到；金鑰對：拿得到', async () => {
    const { event } = fakeKvEvent()
    const { record } = await createCloudTrip(planWithNote(), event)
    for (const key of [undefined, '', 'WRONG']) {
      const trip = await getCloudTrip(record.id, event, key)
      expect(trip!.canEdit).toBe(false)
      expect(JSON.stringify(trip)).not.toContain('ZX-9981')
    }
    const mine = await getCloudTrip(record.id, event, record.editKey)
    expect(mine!.canEdit).toBe(true)
    expect(mine!.plan.privateNotes?.note).toBe(SECRET)
  })

  it('認領／公開驗證用的 verifyCloudTripEditKey 不含備註', async () => {
    const { event } = fakeKvEvent()
    const { record } = await createCloudTrip(planWithNote(), event)
    const trip = await verifyCloudTripEditKey(record.id, record.editKey, event)
    expect(trip).not.toBeNull()
    expect(JSON.stringify(trip)).not.toContain('ZX-9981')
  })

  it('更新沒送備註（手冊頁、舊版頁面回存）：保留原本的；送空的：清掉且不會復活', async () => {
    const { event, map } = fakeKvEvent()
    const { record } = await createCloudTrip(planWithNote(), event)

    const handbookSave = withoutPrivateNotes(planWithNote()) as PlannerState
    const r1 = await updateCloudTrip(record.id, record.editKey, 1, { ...handbookSave, handbookTheme: 'journal' } as PlannerState, event)
    expect(r1.status).toBe('ok')
    expect(r1.status === 'ok' && r1.trip.plan.privateNotes?.note).toBe(SECRET)

    const r2 = await updateCloudTrip(record.id, record.editKey, 2, { ...handbookSave, privateNotes: { note: '' } } as PlannerState, event)
    expect(r2.status === 'ok' && r2.trip.plan.privateNotes).toBeUndefined()
    expect(map.get(`cloud-trip:${record.id}`)).not.toContain('ZX-9981')

    // 再用沒帶備註的舊資料回存，也不會把清掉的備註救回來
    await updateCloudTrip(record.id, record.editKey, 3, handbookSave, event)
    const after = await getCloudTrip(record.id, event, record.editKey)
    expect(after!.plan.privateNotes).toBeUndefined()
  })

  it('版本衝突回傳的最新版含備註（已驗過金鑰），金鑰錯則直接拒絕', async () => {
    const { event } = fakeKvEvent()
    const { record } = await createCloudTrip(planWithNote(), event)
    const conflict = await updateCloudTrip(record.id, record.editKey, 99, planWithNote('別的'), event)
    expect(conflict.status).toBe('conflict')
    expect(conflict.status === 'conflict' && conflict.latest.plan.privateNotes?.note).toBe(SECRET)
    const denied = await updateCloudTrip(record.id, 'WRONG', 1, planWithNote('別的'), event)
    expect(denied).toEqual({ status: 'forbidden' })
  })
})

describe('其他出口都不含私人備註', () => {
  it('分享網址（含「另存我的版本」）不帶備註', () => {
    const token = encodePlannerSharePayload(planWithNote())
    expect(token).not.toContain('ZX-9981')
    const decoded = decodePlannerSharePayload(token, 'x')
    expect(JSON.stringify(decoded)).not.toContain('ZX-9981')
  })

  it('公開攻略：就算 payload 夾帶備註，產出的公開行程也沒有', () => {
    const body = {
      title: '北九州', authorName: '旅人', cityId: 'busan', transportMode: 'transit',
      days: [{ dayNumber: 1, title: 'D1', placeIds: ['a'] }],
      customPlaces: [makePlace('a', 33.8, 130.8)],
      privateNotes: { note: SECRET },
    } as unknown as PublishPayload
    const out = buildCommunityItinerary(body, new Date('2026-12-18T00:00:00Z'))
    expect(JSON.stringify(out)).not.toContain('ZX-9981')
  })

  it('衝突比對：備註內容不同會列出「私人備註」；只有時間不同不算', () => {
    const a = planWithNote()
    const b = planWithNote()
    b.privateNotes = { note: SECRET, updatedAt: '2026-12-19T00:00:00Z' }
    expect(describePlanDifferences(a, b)).toEqual([])
    b.privateNotes = { note: '改了' }
    expect(describePlanDifferences(a, b)).toContain('私人備註')
  })
})
