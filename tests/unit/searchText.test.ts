import { describe, expect, it } from 'vitest'
import { matchesSearch } from '~/utils/searchText'
import { filterPool, allPoolPlaces } from '~/utils/poolBrowse'

describe('搜尋正規化', () => {
  it('空格大小寫不敏感', () => {
    expect(matchesSearch('Abebe Bakery（東門市場）', 'Abebe Bakery')).toBe(true)
    expect(matchesSearch('Abebe Bakery', 'abebebakery')).toBe(true)
    expect(matchesSearch('AbebeBakery', 'ABEBE  BAKERY')).toBe(true)
    expect(matchesSearch('Abebe Bakery', 'Ａｂｅｂｅ　Bakery')).toBe(true)
    expect(matchesSearch('Abebe Bakery', 'bakery abebe')).toBe(true)
    expect(matchesSearch('Abebe Bakery', 'pizza')).toBe(false)
  })
  it('清單搜 Abebe Bakery 找得到', () => {
    const rows = filterPool(allPoolPlaces(), { slug: 'jeju', kind: 'all', query: 'Abebe Bakery' })
    expect(rows.some((r) => r.id === 'jeju-abebe-bakery')).toBe(true)
  })
})
