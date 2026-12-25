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
