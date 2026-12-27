import { describe, expect, it } from 'vitest'
import { allPoolPlaces } from '~/utils/poolBrowse'
import { hasFreeAdmissionSignal, isPaidAttractionStop } from '~/utils/ticketBinding'

const ALL = allPoolPlaces()
const stopOf = (p: (typeof ALL)[number]) => ({
  placeId: p.id,
  name: p.name,
  category: p.category,
  tags: p.tags,
  estimatedCostTwd: p.estimatedCostTwd,
})
const byId = (id: string) => {
  const place = ALL.find((p) => p.id === id)
  if (!place) throw new Error(`池子裡找不到 ${id}`)
  return place
}

// 2026-12-27 使用者截圖：高松 Symbol Tower 29 樓展望空間（免費）卻標需購票。
// 根源是判定只用展望台／溫泉／博物館關鍵字猜，資料裡寫明的免費全被忽略。
describe('需購票標籤不跟免費打架', () => {
  it('全站：花費估 0、標了免費、或名稱寫免費的地點，不標需購票', () => {
    const wrong = ALL.filter(
      (p) =>
        (p.estimatedCostTwd === 0 ||
          (p.tags || []).some((t) => t === '免費' || t === '免費景點') ||
          /免費|無料/.test(p.name)) &&
        isPaidAttractionStop(stopOf(p)),
    )
    expect(wrong.map((p) => `${p.id} ${p.name}`)).toEqual([])
  })

  it('免費展望台、溫泉街、常設展免費的博物館不標需購票', () => {
    for (const id of [
      'shikoku-takamatsu-symbol-tower', // 名稱就寫（免費）
      'tokyo-asakusa-culture-center', // 淺草文化觀光中心 8F 展望台免費
      'ginzan-onsen-street', // 溫泉街散步免費
      'seoul-national-museum', // 常設展免費
      'kyushu-tenkaiho', // 展海峰入場無料
      'hokkaido-asahikawa-otokoyama', // 入館免費、試飲另計
    ]) {
      expect(isPaidAttractionStop(stopOf(byId(id))), id).toBe(false)
      expect(hasFreeAdmissionSignal(stopOf(byId(id))), id).toBe(true)
    }
  })

  it('真的收費的展望台、溫泉、博物館照標需購票', () => {
    for (const id of [
      'kansai-umeda-sky', // 空中庭園大人 ¥2,000
      'kansai-arima-onsen', // 金之湯・銀之湯入浴費
      'hokkaido-beer-museum', // 2026-07 起入館 ¥1,000
      'kansai-osaka-castle',
      'tokyo-fuji-fujiq', // 入園免費但設施要票，照標
    ]) {
      expect(isPaidAttractionStop(stopOf(byId(id))), id).toBe(true)
    }
  })

  it('自訂站花費 0 是未知，不當免費訊號', () => {
    expect(
      isPaidAttractionStop({ placeId: 'custom-tokyo-abc', name: '大阪城', category: '文化古蹟', estimatedCostTwd: 0 }),
    ).toBe(true)
  })
})
