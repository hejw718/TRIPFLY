import { describe, expect, it } from 'vitest'
import { flightTimeNoteForReader, resolveFlightLegs } from '../../data/sampleFlights'

describe('航班時間說明（給攻略讀者）', () => {
  it('只填抵達時間：去程標推算起飛，讀者版不叫他訂票', () => {
    const { outbound } = resolveFlightLegs('okinawa', { arrivalTime: '11:50', departureTime: '15:00' })
    expect(outbound.timeNoteKind).toBe('estimated-depart')
    expect(outbound.timeNote).toContain('訂好票再填')
    expect(flightTimeNoteForReader(outbound.timeNoteKind)).toBe('起飛時間依飛行時間往回推算')
  })
  it('只填回程起飛：回程標推算抵達', () => {
    const { returnLeg } = resolveFlightLegs('okinawa', { arrivalTime: '11:50', departureTime: '15:00' })
    expect(returnLeg.timeNoteKind).toBe('estimated-arrive')
    expect(flightTimeNoteForReader(returnLeg.timeNoteKind)).toBe('抵達時間依飛行時間推算')
  })
  it('沒填航班是示範；都填了就沒有說明', () => {
    expect(resolveFlightLegs('okinawa').outbound.timeNoteKind).toBe('sample')
    const full = resolveFlightLegs('okinawa', {
      arrivalTime: '11:50', departureTime: '15:00', outboundDepartTime: '09:10', returnArrivalTime: '17:30'
    } as never)
    expect(full.outbound.timeNoteKind).toBeUndefined()
    expect(flightTimeNoteForReader(undefined)).toBeUndefined()
  })
})

describe('讀者版說明只講時間來源，不講作者', () => {
  it('推算與缺漏的說明都不出現「作者」', () => {
    for (const kind of ['estimated-depart', 'estimated-arrive', 'missing'] as const) {
      expect(flightTimeNoteForReader(kind)).not.toContain('作者')
    }
    // 示範時間例外：重點就是「這不是作者的航班」，讀者必須知道
    expect(flightTimeNoteForReader('sample')).toContain('作者')
  })
})

describe('自己的航班只填一段（貼上行程只寫「晚上航班」）', () => {
  it('回程整段沒時間：規劃器也顯示「—」，不拿示範的 12:00 冒充', () => {
    const { returnLeg, outbound } = resolveFlightLegs('okinawa', { arrivalTime: '12:25' } as never)
    expect(returnLeg.departTime).toBe('—')
    expect(returnLeg.timeNoteKind).toBe('missing')
    expect(returnLeg.timeNote).toContain('還沒填')
    expect(outbound.arriveTime).toBe('12:25')
    expect(flightTimeNoteForReader('missing')).toBe('這段航班沒有時間')
  })
})

