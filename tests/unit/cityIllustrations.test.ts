import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CITY_ILLUSTRATIONS, OTHER_DESTINATION_ILLUSTRATION } from '~/data/cityIllustrations'

describe('城市插畫清單', () => {
  it('每一張都真的在 public/ 底下（少一張就會變破圖）', () => {
    for (const src of [...Object.values(CITY_ILLUSTRATIONS), OTHER_DESTINATION_ILLUSTRATION]) {
      expect(existsSync(resolve('public', `.${src}`)), src).toBe(true)
    }
  })
})
