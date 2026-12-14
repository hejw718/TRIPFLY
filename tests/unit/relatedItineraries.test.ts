import { describe, expect, it } from 'vitest'
import { pickRelatedItineraries } from '../../utils/relatedItineraries'

const it_ = (slug: string, cityId: string, country: string) => ({ slug, cityId, country })
const all = [
  it_('busan-1', 'busan', '韓國'),
  it_('kansai-5', 'kansai', '日本'),
  it_('okinawa-4', 'okinawa', '日本'),
  it_('tokyo-5', 'tokyo', '日本'),
  it_('okinawa-3', 'okinawa', '日本'),
  it_('seoul-4', 'seoul', '韓國'),
]

describe('pickRelatedItineraries', () => {
  it('同城市優先、再同國家，排除自己，最多 3 篇', () => {
    expect(pickRelatedItineraries(all, all[2]).map((x) => x.slug)).toEqual(['okinawa-3', 'kansai-5', 'tokyo-5'])
  })
  it('同國家不夠時用其他國家補，順序照原清單', () => {
    expect(pickRelatedItineraries(all, all[0], 4).map((x) => x.slug)).toEqual(['seoul-4', 'kansai-5', 'okinawa-4', 'tokyo-5'])
  })
})
