import { describe, expect, it } from 'vitest'
import { baseAirportOptions, hotelSwitchLabels, MULTI_BASE_CITIES, planBases, showsHotelSwitchOption } from '~/data/multiBaseCities'

// 2026-12-23 靖雯定案：換住宿看進出機場
const hokkaido = MULTI_BASE_CITIES.hokkaido!
const shikoku = MULTI_BASE_CITIES.shikoku!
const CTS = 'CTS'
const HKD = 'HKD'

describe('planBases：每天住哪一區', () => {
  it('同機場進出預設不換；不認得的機場或沒填當主據點', () => {
    expect(planBases(hokkaido, 7, { outboundToCode: CTS, returnFromCode: CTS }).switches).toBe(false)
    expect(planBases(hokkaido, 7, undefined).regionByDay).toEqual([0, 0, 0, 0, 0, 0, 0])
    expect(planBases(hokkaido, 7, { outboundToCode: 'XXX', returnFromCode: 'XXX' }).switches).toBe(false)
  })

  it('函館進出：住函館（進出的那一區）', () => {
    expect(planBases(hokkaido, 7, { outboundToCode: HKD, returnFromCode: HKD }).regionByDay).toEqual([1, 1, 1, 1, 1, 1, 1])
  })

  it('新千歲進、函館出：前段札幌、最後幾晚函館（7 日 札幌 4 晚＋函館 2 晚）', () => {
    const plan = planBases(hokkaido, 7, { outboundToCode: CTS, returnFromCode: HKD })
    expect(plan.switches).toBe(true)
    expect(plan.regionByDay).toEqual([0, 0, 0, 0, 0, 1, 1])
  })

  it('函館進、新千歲出：反過來，先函館再札幌', () => {
    const plan = planBases(hokkaido, 7, { outboundToCode: HKD, returnFromCode: CTS })
    expect(plan.regionByDay[0]).toBe(1)
    expect(plan.regionByDay[6]).toBe(0)
    expect(plan.regionByDay.filter((r, i) => i > 0 && r !== plan.regionByDay[i - 1]).length).toBe(1)
  })

  it('同機場進出選換住宿：北海道函館在中間、四國松山在最後一晚前（跟原本一樣）', () => {
    expect(planBases(hokkaido, 7, { outboundToCode: CTS, returnFromCode: CTS }, 'switch').regionByDay).toEqual([0, 0, 0, 1, 1, 0, 0])
    expect(planBases(shikoku, 5, undefined, 'switch').regionByDay).toEqual([0, 0, 1, 1, 0])
  })

  it('不同機場選都住一個地方：住進境那區', () => {
    expect(planBases(hokkaido, 7, { outboundToCode: CTS, returnFromCode: HKD }, 'single').switches).toBe(false)
  })

  it('4 天以下一律不換，選了也不換', () => {
    expect(planBases(hokkaido, 4, { outboundToCode: CTS, returnFromCode: HKD }).switches).toBe(false)
    expect(planBases(hokkaido, 4, undefined, 'switch').switches).toBe(false)
  })
})

describe('住宿選項顯示與文案', () => {
  it('多據點城市 5 天以上才問', () => {
    expect(showsHotelSwitchOption('hokkaido', 5)).toBe(true)
    expect(showsHotelSwitchOption('hokkaido', 4)).toBe(false)
    expect(showsHotelSwitchOption('shikoku', 7)).toBe(true)
    expect(showsHotelSwitchOption('tokyo', 7)).toBe(false)
  })

  it('文案照進出機場：同機場預設住一個地方、不同機場預設沿路換', () => {
    expect(hotelSwitchLabels(hokkaido, 7, { outboundToCode: CTS, returnFromCode: CTS })).toMatchObject({
      single: '都住札幌',
      singleDesc: '不用換飯店，函館太遠不排',
      switch: '札幌 → 函館 → 札幌',
      switchDesc: '中途換兩次飯店',
      autoChoice: 'single'
    })
    expect(hotelSwitchLabels(hokkaido, 7, { outboundToCode: CTS, returnFromCode: HKD })).toMatchObject({
      single: '都住札幌',
      singleDesc: '不用換飯店，回程當天要自己從札幌到函館機場',
      switch: '札幌 → 函館',
      switchDesc: '中途換一次飯店',
      autoChoice: 'switch'
    })
    expect(baseAirportOptions(hokkaido).map((a) => a.label)).toEqual(['新千歲（札幌）', '函館'])
  })
})

describe('建立流程編碼：進出機場跟著進規劃器', () => {
  it('抵達／回程機場代碼與名稱編碼後還在，舊格式沒帶就不出現', async () => {
    const { encodePlannerSharePayload, decodePlannerSharePayload } = await import('~/utils/routeMath')
    const base = { id: 't', title: 'x', cityId: 'hokkaido', transportMode: 'transit' as const, days: [{ dayNumber: 1, title: 'D1', placeIds: [] }] }
    const withAirports = decodePlannerSharePayload(
      encodePlannerSharePayload({
        ...base,
        flight: { arrivalTime: '14:00', departureTime: '14:00', outboundToCode: CTS, outboundToName: '新千歲', returnFromCode: HKD, returnFromName: '函館' }
      } as never),
      't'
    )
    expect(withAirports?.flight).toMatchObject({ outboundToCode: CTS, outboundToName: '新千歲', returnFromCode: HKD, returnFromName: '函館' })
    const plain = decodePlannerSharePayload(
      encodePlannerSharePayload({ ...base, flight: { arrivalTime: '14:00', departureTime: '15:00' } } as never),
      't'
    )
    expect(plain?.flight).toEqual({ arrivalTime: '14:00', departureTime: '15:00', outboundFlightNo: undefined, returnFlightNo: undefined })
  })
})
