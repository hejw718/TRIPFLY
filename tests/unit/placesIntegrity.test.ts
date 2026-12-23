import { describe, expect, it } from 'vitest'
import { PLACES, SCENE_TAGS } from '~/data/places'
import { PLACE_CATEGORIES } from '~/types/travel'

// 內建地點庫的資料完整性：新增或改地點時擋住常見手誤
describe('內建地點庫資料完整性', () => {
  it('id 不重複（重複的會兩筆都進景點池，同一個地方被排兩次）', () => {
    const seen = new Set<string>()
    const dup = PLACES.map((p) => p.id).filter((id) => (seen.has(id) ? true : (seen.add(id), false)))
    expect(dup).toEqual([])
  })

  it('分類都在白名單內（types/travel.ts 的 PLACE_CATEGORIES）', () => {
    const allowed = new Set<string>(PLACE_CATEGORIES)
    const bad = PLACES.filter((p) => !allowed.has(p.category)).map((p) => `${p.id}: ${p.category}`)
    expect(bad).toEqual([])
  })

  it('不用場景標籤的近義詞（統一用 雨天室內／一人友善／長輩好走／推車友善）', () => {
    const banned: Record<string, string> = { 長輩友善: '長輩好走', 室內: '雨天室內', 雨天備案: '雨天室內' }
    for (const target of Object.values(banned)) expect(SCENE_TAGS).toContain(target)
    const bad = PLACES.flatMap((p) => (p.tags || []).filter((t) => t in banned).map((t) => `${p.id}: ${t} → ${banned[t]}`))
    expect(bad).toEqual([])
  })

  it('經緯度有效，且落在該國範圍內（抓經緯度寫反、少一位數）', () => {
    const box: Record<string, { lat: [number, number]; lng: [number, number] }> = {
      日本: { lat: [24, 46], lng: [122, 146] },
      韓國: { lat: [33, 39], lng: [124, 132] }
    }
    const bad = PLACES.filter((p) => {
      if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return true
      const b = box[p.country]
      if (!b) return Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180 || (p.lat === 0 && p.lng === 0)
      return p.lat < b.lat[0] || p.lat > b.lat[1] || p.lng < b.lng[0] || p.lng > b.lng[1]
    }).map((p) => `${p.id}: ${p.lat}, ${p.lng}`)
    expect(bad).toEqual([])
  })

  it('同一個城市的顯示名稱一致（例如濟州一律寫濟州島）', () => {
    const names = new Map<string, Set<string>>()
    for (const p of PLACES) {
      if (!names.has(p.cityId)) names.set(p.cityId, new Set())
      names.get(p.cityId)!.add(p.cityName)
    }
    const bad = [...names].filter(([, set]) => set.size > 1).map(([id, set]) => `${id}: ${[...set].join('／')}`)
    expect(bad).toEqual([])
  })
})
