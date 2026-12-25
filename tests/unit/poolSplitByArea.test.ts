import { describe, expect, it } from 'vitest'
import { allPoolPlaces, poolAreaLabel, splitPoolByArea } from '~/utils/poolBrowse'

const tokyo = () => allPoolPlaces().filter((p) => p.poolSlug === 'tokyo')

describe('splitPoolByArea：市區與近郊分開', () => {
  it('市區段不含任何有近郊標籤的站', () => {
    const { city } = splitPoolByArea(tokyo())
    expect(city.length).toBeGreaterThan(0)
    expect(city.every((p) => !poolAreaLabel(p))).toBe(true)
  })

  it('近郊段每一組的站都屬於該組的標籤', () => {
    const { areas } = splitPoolByArea(tokyo())
    expect(areas.length).toBeGreaterThan(0)
    for (const area of areas) {
      expect(area.rows.length).toBeGreaterThan(0)
      expect(area.rows.every((p) => poolAreaLabel(p) === area.label)).toBe(true)
    }
  })

  it('一站都不會漏掉，也不會重複', () => {
    const rows = tokyo()
    const { city, areas } = splitPoolByArea(rows)
    const out = [...city, ...areas.flatMap((a) => a.rows)]
    expect(out).toHaveLength(rows.length)
    expect(new Set(out.map((p) => p.id)).size).toBe(rows.length)
  })

  it('近郊組照站數由多到少排，站數相同照標籤排', () => {
    const { areas } = splitPoolByArea(tokyo())
    for (let i = 1; i < areas.length; i++) {
      const prev = areas[i - 1]
      const cur = areas[i]
      expect(prev.rows.length).toBeGreaterThanOrEqual(cur.rows.length)
      if (prev.rows.length === cur.rows.length) {
        expect(prev.label.localeCompare(cur.label)).toBeLessThanOrEqual(0)
      }
    }
  })

  it('沒有近郊站的城市只會有市區段', () => {
    const busan = allPoolPlaces().filter((p) => p.poolSlug === 'busan')
    const { city, areas } = splitPoolByArea(busan)
    expect(city).toHaveLength(busan.length)
    expect(areas).toHaveLength(0)
  })

  it('空清單不會壞', () => {
    expect(splitPoolByArea([])).toEqual({ city: [], areas: [] })
  })
})
