import { describe, expect, it } from 'vitest'
import {
  buildAsciiSearchQuery,
  decodeCountryQuery,
  encodeCountryQuery,
  readSearchQuery
} from '~/utils/asciiQuery'

describe('asciiQuery', () => {
  it('keeps pure ASCII keywords in ?q= and encodes Chinese or spaced keywords into ?sq=', () => {
    expect(buildAsciiSearchQuery('WASSIA')).toEqual({ q: 'WASSIA' })
    expect(buildAsciiSearchQuery('  ')).toEqual({})

    const zh = buildAsciiSearchQuery('三木烤肉')
    expect(zh.q).toBeUndefined()
    expect(zh.sq).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(readSearchQuery(zh)).toBe('三木烤肉')

    const spaced = buildAsciiSearchQuery('Soup Curry')
    expect(spaced.sq).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(readSearchQuery(spaced)).toBe('Soup Curry')
  })

  it('remains backward-compatible with legacy ?q= Chinese URLs', () => {
    expect(readSearchQuery({ q: '湯咖哩' })).toBe('湯咖哩')
    expect(readSearchQuery({ q: 'Suage' })).toBe('Suage')
  })

  it('encodes and decodes country query parameters as ASCII while supporting legacy Chinese values', () => {
    expect(encodeCountryQuery('all')).toBeUndefined()
    expect(encodeCountryQuery('日本')).toBe('jp')
    expect(encodeCountryQuery('韓國')).toBe('kr')
    expect(decodeCountryQuery('jp')).toBe('日本')
    expect(decodeCountryQuery('日本')).toBe('日本')
    expect(decodeCountryQuery(undefined)).toBe('all')
  })
})
