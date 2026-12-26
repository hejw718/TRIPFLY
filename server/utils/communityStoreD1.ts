import { runD1Statements, type D1DatabaseLike, type D1StatementLike } from '~/server/utils/cloudflareD1'
import type { PublicItinerary } from '~/types/travel'
import { applyEditorialPatch, type EditorialPatch } from '~/utils/editorialItinerary'

/**
 * 社群投稿的 D1 存取層（綁了 TRIPS_DB 才走這裡，沒綁走 communityStoreKv）。
 * 一篇一列、以 slug upsert：發布不再讀整份寫回，兩人同時發布不會互相蓋掉。
 */

const TABLE = 'community_itineraries'
// 列表順序沿用 KV 時代的「最新的排最前面」；更新時間相同時用 slug 定序，列表才不會跳動
const ORDER_BY = 'ORDER BY updated_at DESC, slug ASC'
const COLUMNS =
  'slug, hidden, updated_at, published_at, source_planner_id, owner_user_id, author_name, slug_aliases, data'
// 一次送太多句會超過 D1 的 batch 上限，搬家時分批
const MIGRATE_CHUNK = 20

interface DataRow {
  data: string
}

function toItineraries(rows: DataRow[] | undefined): PublicItinerary[] {
  const out: PublicItinerary[] = []
  for (const row of rows || []) {
    try {
      out.push(JSON.parse(row.data) as PublicItinerary)
    } catch {
      // 單一列壞掉不要讓整個列表 500；其餘照常顯示
    }
  }
  return out
}

function upsertStatement(db: D1DatabaseLike, entry: PublicItinerary): D1StatementLike {
  return db
    .prepare(
      `INSERT INTO ${TABLE} (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ` +
        'ON CONFLICT(slug) DO UPDATE SET hidden = excluded.hidden, updated_at = excluded.updated_at, ' +
        'published_at = excluded.published_at, source_planner_id = excluded.source_planner_id, ' +
        'owner_user_id = excluded.owner_user_id, author_name = excluded.author_name, ' +
        'slug_aliases = excluded.slug_aliases, data = excluded.data'
    )
    .bind(
      entry.slug,
      entry.hidden ? 1 : 0,
      entry.updatedAt || '',
      entry.publishedAt || null,
      entry.sourcePlannerId || null,
      entry.ownerUserId || null,
      entry.authorName || null,
      JSON.stringify(entry.slugAliases || []),
      JSON.stringify(entry)
    )
}

/**
 * 重新公開改了 slug、或同一份行程換了來源 id 時，舊的那列要清掉，
 * 不然列表會出現同一篇兩次。用 SQL 一句解決，不用把整份讀回來比對。
 */
function cleanupStatement(db: D1DatabaseLike, entry: PublicItinerary): D1StatementLike | null {
  const aliases = (entry.slugAliases || []).filter(Boolean)
  const sourcePlannerId = entry.sourcePlannerId || ''
  const conditions: string[] = []
  const binds: unknown[] = [entry.slug]
  if (aliases.length) {
    conditions.push(`slug IN (${aliases.map(() => '?').join(', ')})`)
    binds.push(...aliases)
  }
  if (sourcePlannerId) {
    conditions.push('source_planner_id = ?')
    binds.push(sourcePlannerId)
  }
  if (!conditions.length) return null
  return db
    .prepare(`DELETE FROM ${TABLE} WHERE slug <> ? AND (${conditions.join(' OR ')})`)
    .bind(...binds)
}

export function createCommunityD1Backend(db: D1DatabaseLike) {
  const selectData = async (where: string, binds: unknown[] = []): Promise<PublicItinerary[]> => {
    const sql = `SELECT data FROM ${TABLE}${where}`
    const stmt = binds.length ? db.prepare(sql).bind(...binds) : db.prepare(sql)
    return toItineraries((await stmt.all<DataRow>()).results)
  }

  const readOne = async (slug: string): Promise<PublicItinerary | undefined> =>
    slug ? (await selectData(' WHERE slug = ?', [slug]))[0] : undefined

  return {
    mode: 'cloudflare-d1' as const,

    list: () => selectData(` ${ORDER_BY}`),

    listVisible: () => selectData(` WHERE hidden = 0 ${ORDER_BY}`),

    findBySlug: async (slug: string) =>
      slug ? (await selectData(' WHERE slug = ? AND hidden = 0', [slug]))[0] : undefined,

    // 舊 slug 別名存成 JSON 陣列字串，用 json_each 展開比對，不把整份撈回 JS 篩
    findByAlias: async (slug: string) =>
      slug
        ? (
            await selectData(
              ` WHERE hidden = 0 AND EXISTS (SELECT 1 FROM json_each(slug_aliases) WHERE value = ?) ${ORDER_BY}`,
              [slug]
            )
          )[0]
        : undefined,

    save: async (entry: PublicItinerary): Promise<void> => {
      const cleanup = cleanupStatement(db, entry)
      await runD1Statements(db, [...(cleanup ? [cleanup] : []), upsertStatement(db, entry)])
    },

    remove: async (slug: string): Promise<boolean> => {
      if (!slug) return false
      const res = await db
        .prepare(`DELETE FROM ${TABLE} WHERE slug = ? RETURNING slug`)
        .bind(slug)
        .all<{ slug: string }>()
      return Boolean(res.results?.length)
    },

    update: async (slug: string, patch: EditorialPatch): Promise<PublicItinerary | null> => {
      const current = await readOne(slug)
      if (!current) return null
      const updated = applyEditorialPatch(current, patch)
      await runD1Statements(db, [upsertStatement(db, updated)])
      return updated
    },

    removeByAuthor: async (
      normalizedNickname: string,
      normalize: (name: string) => string
    ): Promise<number> => {
      // 暱稱正規化是 JS 規則（全半形、符號），SQL 比不出來，只撈 slug 與暱稱兩欄回來比
      const res = await db
        .prepare(`SELECT slug, author_name FROM ${TABLE}`)
        .all<{ slug: string; author_name: string | null }>()
      const slugs = (res.results || [])
        .filter((row) => normalize(row.author_name || '') === normalizedNickname)
        .map((row) => row.slug)
      if (!slugs.length) return 0
      await db
        .prepare(`DELETE FROM ${TABLE} WHERE slug IN (${slugs.map(() => '?').join(', ')})`)
        .bind(...slugs)
        .run()
      return slugs.length
    },

    /** 搬家專用：純 upsert，不做別名／來源 id 清理（KV 那份本來就已經去過重） */
    upsertMany: async (entries: PublicItinerary[]): Promise<number> => {
      for (let i = 0; i < entries.length; i += MIGRATE_CHUNK) {
        await runD1Statements(
          db,
          entries.slice(i, i + MIGRATE_CHUNK).map((entry) => upsertStatement(db, entry))
        )
      }
      return entries.length
    }
  }
}
