import { describe, expect, it } from 'vitest'
import {
  hasAuthorFlightInfo,
  resolveFlightLegs,
  shouldShowBoardingPass
} from '../../data/sampleFlights'
import type { FlightSchedule } from '../../types/travel'

const busanFlight = {
  arrivalTime: '06:10',
  departureTime: '22:00',
  outboundFlightNo: '7C6164',
  returnFlightNo: '7C6163',
  outboundDepartTime: '02:50',
  returnArrivalTime: '23:50'
} as FlightSchedule

describe('公開頁登機證顯示門檻', () => {
  it('社群行程有填航班就顯示（釜山一日快閃）', () => {
    expect(hasAuthorFlightInfo(busanFlight)).toBe(true)
    expect(shouldShowBoardingPass(true, busanFlight)).toBe(true)
  })

  it('社群行程沒填航班不顯示，不拿示範航班冒充', () => {
    expect(shouldShowBoardingPass(true, undefined)).toBe(false)
    expect(
      shouldShowBoardingPass(true, { arrivalTime: '', departureTime: '' } as FlightSchedule)
    ).toBe(false)
    expect(
      shouldShowBoardingPass(true, { arrivalTime: '  ', departureTime: '25:99' } as FlightSchedule)
    ).toBe(false)
  })

  it('只填班號或只填一個時間也算有填', () => {
    expect(hasAuthorFlightInfo({ outboundFlightNo: '7C6164' } as FlightSchedule)).toBe(true)
    expect(hasAuthorFlightInfo({ arrivalTime: '06:10' } as FlightSchedule)).toBe(true)
  })

  it('非社群攻略維持原行為：沒填航班也顯示（示範有標示）', () => {
    expect(shouldShowBoardingPass(false, undefined)).toBe(true)
    expect(shouldShowBoardingPass(undefined, undefined)).toBe(true)
  })
})

describe('社群行程登機證資料（authorOnly）', () => {
  it('釜山作者航班：班號、時間、時差正確，航廈未填不冒充示範航班', () => {
    const { outbound, returnLeg } = resolveFlightLegs('busan', busanFlight, undefined, {
      authorOnly: true
    })
    expect(outbound.flightNo).toBe('7C6164')
    expect(outbound.airline).toContain('濟州航空')
    expect(outbound.departTime).toBe('02:50')
    expect(outbound.arriveTime).toBe('06:10')
    expect(outbound.tzDiffLabel).toContain('+1h')
    expect(returnLeg.flightNo).toBe('7C6163')
    expect(returnLeg.departTime).toBe('22:00')
    expect(returnLeg.arriveTime).toBe('23:50')
    // 示範航班 CI188 的航廈 T1／國際航廈不可出現在作者登機證上
    expect(outbound.fromTerminal).toBe('—')
    expect(outbound.toTerminal).toBe('—')
    expect(returnLeg.fromTerminal).toBe('—')
    expect(returnLeg.toTerminal).toBe('—')
  })

  it('只填去程：回程不整段套示範航班（CI189 時間／航空公司都不出現）', () => {
    const { outbound, returnLeg } = resolveFlightLegs(
      'busan',
      { outboundFlightNo: '7C6164', outboundDepartTime: '02:50', arrivalTime: '06:10' } as FlightSchedule,
      undefined,
      { authorOnly: true }
    )
    expect(outbound.flightNo).toBe('7C6164')
    expect(returnLeg.flightNo).toBe('待補班號')
    expect(returnLeg.airline).not.toContain('中華航空')
    expect(returnLeg.airline).not.toContain('濟州航空') // 不跨段借用去程航空公司
    expect(returnLeg.departTime).toBe('—')
    expect(returnLeg.arriveTime).toBe('—')
    expect(returnLeg.durationLabel).toBe('—')
    expect(returnLeg.timeNoteKind).toBe('missing')
  })

  it('只填班號：時間不套示範航班，標作者沒填', () => {
    const { outbound } = resolveFlightLegs(
      'busan',
      { outboundFlightNo: '7C6164' } as FlightSchedule,
      undefined,
      { authorOnly: true }
    )
    expect(outbound.departTime).toBe('—')
    expect(outbound.arriveTime).toBe('—')
    expect(outbound.timeNoteKind).toBe('missing')
  })

  it('只填一邊時間：另一邊推算並標示，不冒充作者填的', () => {
    const { outbound } = resolveFlightLegs(
      'busan',
      { arrivalTime: '06:10', departureTime: '22:00' } as FlightSchedule,
      undefined,
      { authorOnly: true }
    )
    expect(outbound.arriveTime).toBe('06:10')
    expect(outbound.timeNoteKind).toBe('estimated-depart')
    expect(outbound.flightNo).toBe('待補班號')
    expect(outbound.airline).not.toContain('中華航空')
  })

  it('非 authorOnly（站方攻略／規劃器）維持原行為', () => {
    const { outbound } = resolveFlightLegs('busan', busanFlight)
    expect(outbound.fromTerminal).toBe('T1')
    expect(resolveFlightLegs('busan').outbound.flightNo).toBe('CI188')
  })
})
