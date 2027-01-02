import { describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  ;(globalThis as any).defineEventHandler = (fn: unknown) => fn
})

import {
  buildGeocodeQueryVariants,
  isJapaneseAddressLike,
  normalizeJapanGsiAddress,
  parseGeminiAddressLookup,
  scoreGeocodeMatch,
} from '~/server/api/geocode.get'

describe('geocode 雙語飯店名拆解、跨語言比對與日本地址正規化', () => {
  it('Agoda／Booking 常見的「中文名 (English Name)」會拆出英文名與中文名變體', () => {
    const variants = buildGeocodeQueryVariants(
      '大和Roynet飯店 - 松山 (Daiwa Roynet Hotel Matsuyama)',
      'Takamatsu',
    )
    expect(variants).toContain('Daiwa Roynet Hotel Matsuyama')
    expect(variants).toContain('大和Roynet飯店 松山')
  })

  it('全形括號也能拆出括號內的英文飯店名', () => {
    const variants = buildGeocodeQueryVariants('格拉斯麗新宿飯店（Hotel Gracery Shinjuku）', 'Tokyo')
    expect(variants).toContain('Hotel Gracery Shinjuku')
    expect(variants).toContain('格拉斯麗新宿飯店')
  })

  it('Nominatim 回中文 display_name 但 namedetails 有英文名時，不再誤殺', () => {
    const candidateWithNamedetails =
      '新宿格拉斯丽酒店 ホテルグレイスリー新宿 Hotel Gracery Shinjuku 新宿格拉斯丽酒店, 1, 歌舞伎町一丁目, 新宿区, 東京都, 日本'
    const score = scoreGeocodeMatch(
      'Hotel Gracery Shinjuku',
      'Tokyo Japan',
      candidateWithNamedetails,
      'tourism',
      'hotel',
    )
    expect(score).toBeGreaterThanOrEqual(40)
  })

  it('只有城市名命中、店名完全不符時仍會拒絕，不誤定到市中心', () => {
    const score = scoreGeocodeMatch(
      'Nonexistent Mystery Hotel',
      'Tokyo Japan',
      '東京都, 日本',
      'place',
      'city',
    )
    expect(score).toBe(-1)
  })

  it('日本地址正規化：繁中漢字轉日文並清掉郵遞區號，可交給 GSI 查詢', () => {
    const addr = normalizeJapanGsiAddress('〒790-0001 愛媛縣松山市一番町2-6-5 日本')
    expect(addr).toBe('愛媛県松山市一番町2-6-5')
    expect(isJapaneseAddressLike(addr)).toBe(true)
    expect(isJapaneseAddressLike('Daiwa Roynet Hotel Matsuyama')).toBe(false)
  })

  it('parseGeminiAddressLookup 只收有效官方名稱與地址（含英文地址），拒絕 found:false 與未知字樣', () => {
    expect(
      parseGeminiAddressLookup({
        found: true,
        localName: 'ダイワロイネットホテル松山',
        address: '愛媛県松山市一番町2-6-5',
        englishAddress: '2-6-5 Ichibancho, Matsuyama, Ehime, Japan',
      }),
    ).toEqual({
      localName: 'ダイワロイネットホテル松山',
      address: '愛媛県松山市一番町2-6-5',
      englishAddress: '2-6-5 Ichibancho, Matsuyama, Ehime, Japan',
    })
    expect(
      parseGeminiAddressLookup({
        found: true,
        englishAddress: '266 Haeundaehaebyeon-ro, Haeundae-gu, Busan, South Korea',
      }),
    ).toEqual({
      localName: undefined,
      address: undefined,
      englishAddress: '266 Haeundaehaebyeon-ro, Haeundae-gu, Busan, South Korea',
    })
    expect(parseGeminiAddressLookup({ found: false, address: '不確定' })).toBeNull()
    expect(parseGeminiAddressLookup({ found: true, localName: '未知', address: 'N/A' })).toBeNull()
    expect(parseGeminiAddressLookup(null)).toBeNull()
  })
})
