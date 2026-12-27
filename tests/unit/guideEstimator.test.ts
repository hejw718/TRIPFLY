import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { CITY_GUIDES } from '~/data/guides'
import { getPlaceById } from '~/data/places'

const vueFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return vueFiles(full)
    return full.endsWith('.vue') ? [full] : []
  })

describe('攻略頁移動時間試算', () => {
  it('不用 .select —— base-select 分支要 .select-option，全站沒有 option 掛那個 class', () => {
    const css = readFileSync('assets/css/master-ui-subset.css', 'utf-8')
    expect(css).toContain('@supports (appearance: base-select)')
    const hasSelectClass = (src: string) =>
      [...src.matchAll(/class="([^"]*)"/g)].some((m) => m[1].split(/\s+/).includes('select'))
    const offenders = [...vueFiles('pages'), ...vueFiles('components')].filter((f) =>
      hasSelectClass(readFileSync(f, 'utf-8')),
    )
    expect(offenders).toEqual([])
  })
  it('起點不是機場的 quickPair，不能照抄機場路線的分鐘數與票價', () => {
    const fareNumbers = (text: string) => (text.match(/[\d,]{3,}/g) || []).map((n) => n.replace(/,/g, ''))
    const copied: string[] = []
    for (const guide of CITY_GUIDES as any[]) {
      for (const pair of guide.quickPairs || []) {
        const from = getPlaceById(pair.fromPlaceId)
        if (/機場|airport/i.test(from?.name || '')) continue
        for (const route of guide.airportRoutes || []) {
          const sameMinutes = route.durationMinutes === pair.minutes
          const sharedFare = fareNumbers(route.costText).some((n) => fareNumbers(pair.fareText).includes(n))
          if (sameMinutes && sharedFare) copied.push(`${guide.cityName}: ${from?.name}`)
        }
      }
    }
    expect(copied).toEqual([])
  })
  it('quickPairs 的地點 id 都查得到', () => {
    const missing: string[] = []
    for (const guide of CITY_GUIDES as any[]) {
      for (const pair of guide.quickPairs || []) {
        for (const id of [pair.fromPlaceId, pair.toPlaceId]) {
          if (!getPlaceById(id)) missing.push(`${guide.cityName}: ${id}`)
        }
      }
    }
    expect(missing).toEqual([])
  })
})

describe('日本免稅新制（2026-11-01 先付後退）', () => {
  it('四篇日本懶人包都有免稅 FAQ，且不把機場領現金寫成保證', () => {
    const japan = (CITY_GUIDES as any[]).filter((g) => g.country === '日本')
    expect(japan.map((g) => g.citySlug).sort()).toEqual(['okinawa', 'osaka-kyoto', 'shikoku', 'tokyo'])
    for (const guide of japan) {
      const faq = (guide.faqs || []).find((f: any) => f.question.includes('免稅現在怎麼退'))
      expect(faq, guide.cityName).toBeTruthy()
      expect(faq.answer).toContain('先付後退')
      expect(faq.answer).toContain('託運行李之前')
      expect(faq.answer).toMatch(/不是每家|別預設機場能領現金/)
    }
    const shikoku = japan.find((g) => g.citySlug === 'shikoku')
    const shikokuFaq = shikoku.faqs.find((f: any) => f.question.includes('免稅'))
    expect(shikokuFaq.answer).toContain('不在 Visit Japan Web')
  })
})

import { getPlacesByCity } from '~/data/places'
import { estimatorPlaces, isEstimatorPlace, suggestedRoute } from '~/utils/guideEstimator'
import { estimateTravelMinutes } from '~/utils/routeMath'

describe('試算下拉只留景點與交通樞紐（六城）', () => {
  it('六個城市攻略的下拉都沒有餐廳與點心小店，機場車站保留', () => {
    for (const guide of CITY_GUIDES as any[]) {
      const list = estimatorPlaces(getPlacesByCity(guide.cityId))
      expect(list.length, guide.cityName).toBeGreaterThan(1)
      for (const place of list) {
        expect(place.category, `${guide.cityName} ${place.name}`).not.toBe('知名餐廳')
        expect(isEstimatorPlace(place)).toBe(true)
      }
    }
    expect(isEstimatorPlace({ category: '交通樞紐', tags: [], name: '關西國際機場（KIX）' })).toBe(true)
    expect(isEstimatorPlace({ category: '知名餐廳', tags: ['晚餐'], name: '某拉麵' })).toBe(false)
    expect(isEstimatorPlace({ category: '景點', tags: ['咖啡'], name: '某咖啡店' })).toBe(false)
    expect(isEstimatorPlace({ category: '文化古蹟', tags: [], name: '清水寺' })).toBe(true)
  })

  it('建議路線只給有依據的，沒有就回 null 走誠實說明', () => {
    expect(suggestedRoute({ recommendedLine: '南海電鐵 Rapi:t 特急', fareText: '數位票 ¥1,410' }, null))
      .toEqual({ label: '南海電鐵 Rapi:t 特急', fareText: '數位票 ¥1,410' })
    expect(suggestedRoute(null, { modeLabel: '地鐵 2 號線直達', isVerified: true }))
      .toEqual({ label: '地鐵 2 號線直達' })
    expect(suggestedRoute(null, { modeLabel: '大眾運輸', isVerified: false })).toBeNull()
    expect(suggestedRoute(null, { modeLabel: '大眾運輸', isVerified: true })).toBeNull()
    expect(suggestedRoute(undefined, undefined)).toBeNull()
  })

  it('涵蓋率盤點（印出，不擋）', () => {
    for (const guide of CITY_GUIDES as any[]) {
      const list = estimatorPlaces(getPlacesByCity(guide.cityId))
      const all = getPlacesByCity(guide.cityId)
      let total = 0
      let covered = 0
      for (const from of list) {
        for (const to of list) {
          if (from.id === to.id) continue
          total += 1
          const preset = (guide.quickPairs || []).find(
            (p: any) =>
              (p.fromPlaceId === from.id && p.toPlaceId === to.id) ||
              (p.fromPlaceId === to.id && p.toPlaceId === from.id)
          )
          if (suggestedRoute(preset, estimateTravelMinutes(from, to, 'transit'))) covered += 1
        }
      }
      console.log(
        `[coverage] ${guide.cityName}: 下拉 ${list.length}/${all.length} 個地點，組合 ${total}，有建議路線 ${covered}（${((covered / total) * 100).toFixed(1)}%）`
      )
      expect(total).toBeGreaterThan(0)
    }
  })
})
