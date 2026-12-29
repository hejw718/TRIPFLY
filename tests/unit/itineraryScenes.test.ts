import { describe, expect, it } from 'vitest'
import { PUBLIC_ITINERARIES } from '../../data/itineraries'
import { itineraryPitch, itineraryScenes } from '../../utils/itineraryScenes'
import { DEFAULT_ITINERARY_FILTERS, filterItineraries, hasActiveItineraryFilters, itineraryFilterOptions } from '../../utils/itineraryFilters'
import type { PublicItinerary } from '../../types/travel'


describe('itineraryScenes', () => {
  it('作者寫「新手」的路線算首次出發', () => {
    const kansai = PUBLIC_ITINERARIES.find((t) => t.title.includes('新手不迷路'))!
    expect(itineraryScenes(kansai).has('first')).toBe(true)
  })

  it('寫「不趕路／慢旅」的算不趕路慢走', () => {
    const shikoku = PUBLIC_ITINERARIES.find((t) => t.title.includes('不趕路排法'))!
    expect(itineraryScenes(shikoku).has('slow')).toBe(true)
  })

  it('站數少但有整天樂園、或寫快閃的，不算不趕路', () => {
    const slugs = PUBLIC_ITINERARIES.filter((t) => itineraryScenes(t).has('slow')).map((t) => t.slug)
    expect(slugs).not.toContain('kansai-5-days-classic')
    expect(slugs).not.toContain('tokyo-3-days-weekend-sprint')
    expect(slugs).not.toContain('kansai-4-days-usj-kobe')
    expect(slugs).toContain('shikoku-3-days-family')
  })

  it('風格寫購物的算美食逛街', () => {
    const t = PUBLIC_ITINERARIES.find((x) => x.travelStyle.includes('購物'))!
    expect(itineraryScenes(t).has('food')).toBe(true)
  })

  it('順路不回頭只看算出來的分數：有一天折返就不算', () => {
    const base = PUBLIC_ITINERARIES[0]
    const place = (id: string, lng: number) => ({ id, name: id, cityId: base.cityId, cityName: '', country: '', category: '景點' as const, lat: 35.15, lng, stayMinutes: 60, openHours: '', summary: '', tags: [], estimatedCostTwd: 0 })
    const mk = (order: number[]): PublicItinerary => ({
      ...base,
      title: 'x',
      travelStyle: 'x',
      customPlaces: [place('a', 129.0), place('b', 129.05), place('c', 129.1), place('d', 129.15)],
      days: [{ ...base.days[0], stops: order.map((i) => ({ ...base.days[0].stops[0], placeId: 'abcd'[i] })) }]
    })
    expect(itineraryScenes(mk([0, 1, 2, 3])).has('smooth')).toBe(true)
    expect(itineraryScenes(mk([0, 3, 1, 2])).has('smooth')).toBe(false)
    expect(itineraryPitch(mk([0, 1, 2, 3]))).toMatch(/^每天動線都順路，/)
  })

  it('心得與站方說明擇一：有說明時卡片亮點用說明、不用心得', () => {
    const base = PUBLIC_ITINERARIES[0]
    const withBio = { ...base, authorBio: '站方說明短版', highlights: ['公開心得長版'] }
    expect(itineraryPitch(withBio)).toContain('站方說明短版')
    expect(itineraryPitch(withBio)).not.toContain('公開心得長版')
    const noBio = { ...base, authorBio: undefined, highlights: ['公開心得長版'] }
    expect(itineraryPitch(noBio)).toContain('公開心得長版')
  })
})

describe('情境篩選跟下拉一起用', () => {
  it('scene 跟地區 AND，且算進「有篩選」', () => {
    const filters = { ...DEFAULT_ITINERARY_FILTERS, scene: 'first' as const }
    const out = filterItineraries(PUBLIC_ITINERARIES, filters)
    expect(out.length).toBeGreaterThan(0)
    expect(out.every((t) => itineraryScenes(t).has('first'))).toBe(true)
    expect(hasActiveItineraryFilters(filters)).toBe(true)
    const japanOnly = filterItineraries(PUBLIC_ITINERARIES, { ...filters, region: '日本' })
    expect(japanOnly.every((t) => t.country === '日本')).toBe(true)
  })

  it('選項帶各情境的數量（0 的由元件隱藏）', () => {
    const opts = itineraryFilterOptions(PUBLIC_ITINERARIES, DEFAULT_ITINERARY_FILTERS)
    expect(opts.scene.map((o) => o.id)).toEqual(['first', 'slow', 'food', 'smooth'])
    expect(opts.scene.find((o) => o.id === 'first')!.count).toBe(filterItineraries(PUBLIC_ITINERARIES, { ...DEFAULT_ITINERARY_FILTERS, scene: 'first' }).length)
  })
})

