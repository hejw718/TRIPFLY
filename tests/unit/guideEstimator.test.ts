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
