import { describe, expect, it } from 'vitest'
import { createCommunityD1Backend } from '~/server/utils/communityStoreD1'
import { saveCommunityItinerary, getAllPublicItineraries, findPublicItineraryBySlug } from '~/server/utils/communityStore'
import { normalizeNickname } from '~/server/utils/adminModeration'
import type { PublicItinerary } from '~/types/travel'

// 假 D1：只看得懂 communityStoreD1 會送出的那幾種 SQL，照語意改記憶體裡的列。
// 欄位順序與 schema.sql 的 INSERT 一致。
const COLUMNS = [
  'slug',
  'hidden',
  'updated_at',
  'published_at',
  'source_planner_id',
  'owner_user_id',
  'author_name',
  'slug_aliases',
  'data'
] as const

type FakeRow = Record<(typeof COLUMNS)[number], string>

function createFakeD1(options: { withBatch?: boolean } = {}) {
  const rows = new Map<string, FakeRow>()

  const exec = (rawSql: string, binds: unknown[]): Record<string, unknown>[] => {
    const sql = rawSql.replace(/\s+/g, ' ').trim()
    if (sql.startsWith('INSERT INTO community_itineraries')) {
      const row = Object.fromEntries(COLUMNS.map((c, i) => [c, binds[i]])) as FakeRow
      rows.set(String(row.slug), row)
      return []
    }
    if (sql.startsWith('DELETE FROM community_itineraries WHERE slug <> ?')) {
      const [keep, ...rest] = binds.map((v) => (v === null ? null : String(v)))
      const aliasCount = sql.includes('slug IN (')
        ? (sql.match(/slug IN \(([^)]*)\)/)?.[1].split(',').length ?? 0)
        : 0
      const aliases = rest.slice(0, aliasCount)
      const sourceId = sql.includes('source_planner_id = ?') ? rest[aliasCount] : null
      for (const [slug, row] of [...rows]) {
        if (slug === keep) continue
        if (aliases.includes(slug) || (sourceId && row.source_planner_id === sourceId)) rows.delete(slug)
      }
      return []
    }
    if (sql.startsWith('DELETE FROM community_itineraries WHERE slug = ?')) {
      const slug = String(binds[0])
      return rows.delete(slug) ? [{ slug }] : []
    }
    if (sql.startsWith('DELETE FROM community_itineraries WHERE slug IN')) {
      for (const slug of binds) rows.delete(String(slug))
      return []
    }
    if (sql.startsWith('SELECT slug, author_name')) {
      return [...rows.values()].map((r) => ({ slug: r.slug, author_name: r.author_name }))
    }
    if (sql.startsWith('SELECT data FROM community_itineraries')) {
      let list = [...rows.values()]
      if (sql.includes('hidden = 0')) list = list.filter((r) => !Number(r.hidden))
      if (sql.includes('slug = ?')) list = list.filter((r) => r.slug === String(binds[0]))
      if (sql.includes('json_each')) {
        list = list.filter((r) => (JSON.parse(r.slug_aliases) as string[]).includes(String(binds[0])))
      }
      if (sql.includes('ORDER BY updated_at DESC')) {
        list = [...list].sort(
          (a, b) => b.updated_at.localeCompare(a.updated_at) || a.slug.localeCompare(b.slug)
        )
      }
      return list.map((r) => ({ data: r.data }))
    }
    throw new Error(`假 D1 看不懂的 SQL：${sql}`)
  }

  const prepare = (sql: string) => {
    let binds: unknown[] = []
    const stmt = {
      bind: (...values: unknown[]) => {
        binds = values
        return stmt
      },
      all: async () => ({ results: exec(sql, binds) }),
      run: async () => exec(sql, binds)
    }
    return stmt
  }

  const db: Record<string, unknown> = { prepare }
  if (options.withBatch !== false) {
    db.batch = async (statements: Array<{ run: () => Promise<unknown> }>) => {
      const out = []
      for (const statement of statements) out.push(await statement.run())
      return out
    }
  }
  return { db: db as never, rows }
}

function entry(slug: string, extra: Partial<PublicItinerary> = {}): PublicItinerary {
  return {
    slug,
    title: slug,
    seoTitle: slug,
    seoDescription: slug,
    cityId: 'busan',
    cityName: '釜山',
    country: '韓國',
    daysCount: 1,
    travelStyle: '悠閒',
    heroGradient: '',
    highlights: [],
    transportMode: 'transit',
    updatedAt: '2026-12-20T00:00:00.000Z',
    isCommunity: true,
    recommendedPasses: [],
    days: [],
    faqs: [],
    ...extra
  }
}

function fakeKv() {
  const store = new Map<string, string>()
  return {
    store,
    async get(key: string, type?: 'text' | 'json') {
      const raw = store.get(key)
      if (raw === undefined) return null
      return type === 'json' ? JSON.parse(raw) : raw
    },
    async put(key: string, value: string) {
      store.set(key, value)
    }
  }
}

const eventWith = (env: Record<string, unknown>) => ({ context: { cloudflare: { env } } }) as never

describe('社群投稿 D1 存取層', () => {
  it('兩篇同時發布不會互相蓋掉（單筆 upsert，不是讀整份寫回）', async () => {
    const { db } = createFakeD1()
    const backend = createCommunityD1Backend(db)
    const before = await backend.list()
    expect(before).toHaveLength(0)
    await Promise.all([backend.save(entry('a-trip')), backend.save(entry('b-trip'))])
    expect((await backend.list()).map((i) => i.slug).sort()).toEqual(['a-trip', 'b-trip'])
  })

  it('同一篇重新發布原地更新，不會變成兩篇', async () => {
    const { db } = createFakeD1()
    const backend = createCommunityD1Backend(db)
    await backend.save(entry('a-trip', { title: '舊標題' }))
    await backend.save(entry('a-trip', { title: '新標題', updatedAt: '2026-12-21T00:00:00.000Z' }))
    const list = await backend.list()
    expect(list).toHaveLength(1)
    expect(list[0].title).toBe('新標題')
  })

  it('改了 slug 重新公開：舊 slug 那列清掉，舊連結還打得開', async () => {
    const { db } = createFakeD1()
    const backend = createCommunityD1Backend(db)
    await backend.save(entry('busan-old', { sourcePlannerId: 'p1' }))
    await backend.save(entry('busan-new', { sourcePlannerId: 'p1', slugAliases: ['busan-old'] }))
    expect((await backend.list()).map((i) => i.slug)).toEqual(['busan-new'])
    expect((await backend.findByAlias('busan-old'))?.slug).toBe('busan-new')
    expect(await backend.findBySlug('busan-old')).toBeUndefined()
  })

  it('同一份行程換了 slug 又沒留別名：靠來源規劃器 id 清掉舊篇', async () => {
    const { db } = createFakeD1()
    const backend = createCommunityD1Backend(db)
    await backend.save(entry('old-one', { sourcePlannerId: 'p9' }))
    await backend.save(entry('new-one', { sourcePlannerId: 'p9' }))
    expect((await backend.list()).map((i) => i.slug)).toEqual(['new-one'])
  })

  it('管理員隱藏的不進公開列表，資料還在', async () => {
    const { db } = createFakeD1()
    const backend = createCommunityD1Backend(db)
    await backend.save(entry('shown'))
    await backend.save(entry('masked', { hidden: true }))
    expect((await backend.listVisible()).map((i) => i.slug)).toEqual(['shown'])
    expect((await backend.list()).map((i) => i.slug).sort()).toEqual(['masked', 'shown'])
    expect(await backend.findBySlug('masked')).toBeUndefined()
    expect((await backend.update('masked', { hidden: false }))?.hidden).toBe(false)
    expect((await backend.listVisible()).map((i) => i.slug).sort()).toEqual(['masked', 'shown'])
  })

  it('列表照更新時間新到舊', async () => {
    const { db } = createFakeD1()
    const backend = createCommunityD1Backend(db)
    await backend.save(entry('older', { updatedAt: '2026-12-01T00:00:00.000Z' }))
    await backend.save(entry('newer', { updatedAt: '2026-12-25T00:00:00.000Z' }))
    expect((await backend.listVisible()).map((i) => i.slug)).toEqual(['newer', 'older'])
  })

  it('下架一篇只刪那一列，找不到時回 false', async () => {
    const { db } = createFakeD1()
    const backend = createCommunityD1Backend(db)
    await backend.save(entry('keep'))
    await backend.save(entry('drop'))
    expect(await backend.remove('drop')).toBe(true)
    expect(await backend.remove('drop')).toBe(false)
    expect((await backend.list()).map((i) => i.slug)).toEqual(['keep'])
  })

  it('封鎖暱稱：全半形與符號差異視為同一暱稱，一起下架', async () => {
    const { db } = createFakeD1()
    const backend = createCommunityD1Backend(db)
    await backend.save(entry('t1', { authorName: '小明' }))
    await backend.save(entry('t2', { authorName: '小 明' }))
    await backend.save(entry('t3', { authorName: '別人' }))
    const removed = await backend.removeByAuthor(normalizeNickname('小明'), normalizeNickname)
    expect(removed).toBe(2)
    expect((await backend.list()).map((i) => i.slug)).toEqual(['t3'])
  })

  it('沒有 batch 的 D1 也能寫（退回逐句執行）', async () => {
    const { db } = createFakeD1({ withBatch: false })
    const backend = createCommunityD1Backend(db)
    await backend.save(entry('old-one', { sourcePlannerId: 'p1' }))
    await backend.save(entry('new-one', { sourcePlannerId: 'p1', slugAliases: ['old-one'] }))
    expect((await backend.list()).map((i) => i.slug)).toEqual(['new-one'])
  })

  it('搬家用的 upsertMany 可以重跑，不會重複灌', async () => {
    const { db } = createFakeD1()
    const backend = createCommunityD1Backend(db)
    const kvList = [entry('a'), entry('b'), entry('c')]
    await backend.upsertMany(kvList)
    await backend.upsertMany(kvList)
    expect(await backend.list()).toHaveLength(3)
  })
})

describe('沒綁 TRIPS_DB 時照舊走 KV', () => {
  it('只綁 TRIPS_KV：寫進 KV 的整份陣列，storageMode 回 cloudflare-kv', async () => {
    const kv = fakeKv()
    const event = eventWith({ TRIPS_KV: kv })
    const { storageMode } = await saveCommunityItinerary(entry('kv-trip'), event)
    expect(storageMode).toBe('cloudflare-kv')
    expect(JSON.parse(kv.store.get('community-itineraries') || '[]')).toHaveLength(1)
    expect((await findPublicItineraryBySlug('kv-trip', event))?.slug).toBe('kv-trip')
  })

  it('兩個都綁：走 D1，KV 不再被寫入', async () => {
    const kv = fakeKv()
    const { db } = createFakeD1()
    const event = eventWith({ TRIPS_KV: kv, TRIPS_DB: db })
    const { storageMode } = await saveCommunityItinerary(entry('d1-trip'), event)
    expect(storageMode).toBe('cloudflare-d1')
    expect(kv.store.has('community-itineraries')).toBe(false)
    expect((await findPublicItineraryBySlug('d1-trip', event))?.slug).toBe('d1-trip')
  })

  it('公開列表＝投稿（不含隱藏）＋站方精選，兩套儲存結果一致', async () => {
    const kv = fakeKv()
    const { db } = createFakeD1()
    const kvEvent = eventWith({ TRIPS_KV: kv })
    const d1Event = eventWith({ TRIPS_DB: db })
    for (const event of [kvEvent, d1Event]) {
      await saveCommunityItinerary(entry('open-one'), event)
      await saveCommunityItinerary(entry('masked-one', { hidden: true }), event)
    }
    const slugsOf = async (event: never) =>
      (await getAllPublicItineraries(event)).map((item) => item.slug)
    expect(await slugsOf(kvEvent)).toEqual(await slugsOf(d1Event))
    expect(await slugsOf(d1Event)).toContain('open-one')
    expect(await slugsOf(d1Event)).not.toContain('masked-one')
  })
})
