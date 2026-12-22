import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { makePlace } from './fixtures'
import { useTripWishes } from '~/composables/useTripWishes'
import type { TripWish } from '~/types/travel'
import {
  applyWishAction,
  sanitizeWishes,
  sanitizeWishPlace,
  sortWishes,
  suggestWishDay,
  WISH_MAX_ITEMS,
  wishToPlace,
} from '~/utils/tripWishes'

const A = 'voteraaaa1'
const B = 'voterbbbb2'
const place = (name: string, extra: Record<string, unknown> = {}) => ({ id: `p-${name}`, name, lat: 35.18, lng: 136.9, category: '景點', ...extra })

function add(wishes: TripWish[], name: string, voterId = A, extra: Record<string, unknown> = {}) {
  const r = applyWishAction(wishes, { action: 'add', place: place(name, extra), by: '小明', voterId })
  if (!r.ok) throw new Error(r.message)
  return r
}

describe('許願池動作', () => {
  it('新增：記下誰許的、自己先 +1', () => {
    const r = add([], '名古屋城')
    expect(r.wishes).toHaveLength(1)
    expect(r.wishes[0].by).toBe('小明')
    expect(r.wishes[0].voterIds).toEqual([A])
  })

  it('同一個地點再許一次（不同人）：不新增第二則，改成 +1', () => {
    const first = add([], '名古屋城').wishes
    const r = add(first, '名古屋城（天守閣）', B, { id: 'other-id' })
    expect(r.merged).toBe(true)
    expect(r.wishes).toHaveLength(1)
    expect(r.wishes[0].voterIds).toEqual([A, B])
  })

  it('同一台裝置重複 +1 只算一票，可以收回', () => {
    let wishes = add([], '熱田神宮').wishes
    const id = wishes[0].id
    for (let i = 0; i < 3; i++) {
      const r = applyWishAction(wishes, { action: 'vote', wishId: id, voterId: A })
      if (r.ok) wishes = r.wishes
    }
    expect(wishes[0].voterIds).toEqual([A])
    const r = applyWishAction(wishes, { action: 'unvote', wishId: id, voterId: A })
    expect(r.ok && r.wishes[0].voterIds).toEqual([])
  })

  it('刪除；刪掉的再操作回 404（不會復活）', () => {
    const wishes = add([], '大須觀音').wishes
    const id = wishes[0].id
    const r = applyWishAction(wishes, { action: 'remove', wishId: id })
    expect(r.ok && r.wishes).toEqual([])
    const again = applyWishAction(r.ok ? r.wishes : [], { action: 'vote', wishId: id, voterId: A })
    expect(again.ok).toBe(false)
    expect(!again.ok && again.status).toBe(404)
  })

  it('不接受亂來的輸入：空名稱、壞座標、假裝置代碼、超過上限', () => {
    expect(applyWishAction([], { action: 'add', place: place('   '), voterId: A }).ok).toBe(false)
    expect(applyWishAction([], { action: 'add', place: { name: 'x', lat: 999, lng: 0 }, voterId: A }).ok).toBe(false)
    expect(applyWishAction([], { action: 'add', place: place('x'), voterId: 'BAD ID!' }).ok).toBe(false)
    let wishes: TripWish[] = []
    for (let i = 0; i < WISH_MAX_ITEMS; i++) wishes = add(wishes, `景點${i}`).wishes
    const over = applyWishAction(wishes, { action: 'add', place: place('再一個'), voterId: A })
    expect(over.ok).toBe(false)
  })

  it('不會被注入 HTML、名稱與暱稱有長度上限、暱稱空白用「旅伴」', () => {
    const r = applyWishAction([], { action: 'add', place: place('<script>alert(1)</script>' + '很長'.repeat(50)), by: '   ', voterId: A })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.wishes[0].place.name).not.toMatch(/[<>]/)
    expect(r.wishes[0].place.name.length).toBeLessThanOrEqual(60)
    expect(r.wishes[0].by).toBe('旅伴')
  })

  it('只寫名稱沒定位（manual-）標成還沒定位', () => {
    const p = sanitizeWishPlace({ id: 'manual-123', name: '某家咖啡', lat: 0, lng: 0 })
    expect(p?.unlocated).toBe(true)
  })
})

describe('清單整理', () => {
  it('去掉重複 id、壞資料、假投票', () => {
    const good = add([], '綠洲 21').wishes[0]
    const cleaned = sanitizeWishes([good, { ...good }, { id: 'x', place: null }, { ...good, id: 'w2', voterIds: [A, A, 'NOPE', B] }])
    expect(cleaned.map((w) => w.id)).toEqual([good.id, 'w2'])
    expect(cleaned[1].voterIds).toEqual([A, B])
  })

  it('票多的排前面，同票先許的在前', () => {
    let wishes = add([], '一').wishes
    wishes = add(wishes, '二').wishes
    wishes = add(wishes, '三').wishes
    const r = applyWishAction(wishes, { action: 'vote', wishId: wishes[2].id, voterId: B })
    const sorted = sortWishes(r.ok ? r.wishes : [])
    expect(sorted.map((w) => w.place.name)).toEqual(['三', '一', '二'])
  })
})

describe('排進行程', () => {
  const day1 = [makePlace('hotel', 35.17, 136.88, { name: '住宿', category: '住宿區域' }), makePlace('castle', 35.185, 136.899, { name: '名古屋城' })]
  const day2 = [makePlace('hotel', 35.17, 136.88, { name: '住宿', category: '住宿區域' }), makePlace('atsuta', 35.127, 136.908, { name: '熱田神宮' })]

  it('建議離那天已排景點最近的一天（住宿不算）', () => {
    const near = sanitizeWishPlace(place('白鳥庭園', { lat: 35.13, lng: 136.9 }))!
    const s = suggestWishDay([day1, day2], near)
    expect(s?.dayIndex).toBe(1)
    expect(s?.nearestName).toBe('熱田神宮')
    expect(s!.km).toBeLessThan(1.5)
  })

  it('最近的那天排滿了（會超過營業時間）就建議下一個排得下的天；都排不下才回最近的', () => {
    const near = sanitizeWishPlace(place('白鳥庭園', { lat: 35.13, lng: 136.9 }))!
    expect(suggestWishDay([day1, day2], near, (d) => d !== 1)?.dayIndex).toBe(0)
    expect(suggestWishDay([day1, day2], near, () => false)?.dayIndex).toBe(1)
    expect(suggestWishDay([day1, day2], near, () => false)?.full).toBe(true)
    expect(suggestWishDay([day1, day2], near, () => true)?.full).toBeUndefined()
  })

  it('沒定位、或還沒排任何景點就不建議', () => {
    expect(suggestWishDay([day1], sanitizeWishPlace({ id: 'manual-1', name: 'x', lat: 0, lng: 0 })!)).toBeNull()
    expect(suggestWishDay([[day1[0]]], sanitizeWishPlace(place('x'))!)).toBeNull()
  })

  it('轉成行程站：帶城市、標「許願」，沒定位的有提醒', () => {
    const w = add([], '某家咖啡', A, { id: 'manual-9', lat: 0, lng: 0 }).wishes[0]
    const p = wishToPlace(w, { cityId: 'busan', cityName: '名古屋', country: '日本' })
    expect(p.cityName).toBe('名古屋')
    expect(p.tags).toContain('許願')
    expect(p.summary).toContain('還沒定位')
  })
})

describe('useTripWishes（前端）', () => {
  // 假伺服器：照 applyWishAction 處理，跟真的 API 一樣回整份清單
  function fakeServer() {
    let store: TripWish[] = []
    const calls: Array<{ method: string; headers?: Record<string, string> }> = []
    const fetcher = async (_url: string, opts: { method?: string; body?: unknown; headers?: Record<string, string> }) => {
      calls.push({ method: opts.method || 'GET', headers: opts.headers })
      if (opts.method === 'POST') {
        const r = applyWishAction(store, opts.body as never)
        if (!r.ok) throw { data: { statusMessage: r.message } }
        store = r.wishes
        return { wishes: store, wishId: r.wishId, merged: r.merged }
      }
      return { wishes: store }
    }
    return { fetcher, calls, get store() { return store }, set store(v: TripWish[]) { store = v } }
  }

  it('沒有共編金鑰就不能用、也不會打 API', async () => {
    const server = fakeServer()
    const w = useTripWishes({ tripId: ref('t1'), editKey: ref(''), fetcher: server.fetcher as never })
    expect(w.available.value).toBe(false)
    await w.refresh()
    expect(server.calls).toHaveLength(0)
  })

  it('許願、+1、重複許願合併；請求帶共編金鑰', async () => {
    const server = fakeServer()
    const w = useTripWishes({ tripId: ref('t1'), editKey: ref('k'.repeat(24)), fetcher: server.fetcher as never })
    const res = await w.addWish(makePlace('castle', 35.185, 136.899, { name: '名古屋城' }))
    expect(res?.merged).toBeFalsy()
    expect(res?.wishes).toHaveLength(1)
    const again = await w.addWish(makePlace('castle2', 35.185, 136.899, { name: '名古屋城' }))
    expect(again?.merged).toBe(true)
    expect(w.wishes.value).toHaveLength(1)
    expect(w.hasVoted(w.wishes.value[0])).toBe(true)
    await w.toggleVote(w.wishes.value[0])
    expect(w.wishes.value[0].voterIds).toHaveLength(0)
    expect(Object.values(server.calls[0].headers || {}).join()).toContain('k'.repeat(24))
  })

  it('旅伴刪掉的：重新抓清單後就不見，不會因為本機舊資料又跑回來', async () => {
    const server = fakeServer()
    const w = useTripWishes({ tripId: ref('t1'), editKey: ref('k'.repeat(24)), fetcher: server.fetcher as never })
    await w.addWish(makePlace('a', 35.1, 136.9, { name: '甲' }))
    await w.addWish(makePlace('b', 35.2, 136.9, { name: '乙' }))
    expect(w.wishes.value).toHaveLength(2)
    // 旅伴在別台刪掉「甲」
    server.store = server.store.filter((x) => x.place.name !== '甲')
    await w.refresh()
    expect(w.wishes.value.map((x) => x.place.name)).toEqual(['乙'])
    // 這台再對已刪的操作：顯示錯誤並重抓，仍然不會復活
    await w.toggleVote({ id: 'gone', place: { id: 'a', name: '甲', lat: 35.1, lng: 136.9, category: '景點' }, by: '旅伴', createdAt: new Date().toISOString(), voterIds: [] })
    expect(w.error.value).toContain('刪掉')
    await new Promise((r) => setTimeout(r, 0))
    expect(w.wishes.value.map((x) => x.place.name)).toEqual(['乙'])
  })
})
