import type { FlightSchedule, Place, SegmentOverride } from '~/types/travel'
import { computeDayTimeline, type TimelineItem } from './routeMath'
import {
  buildBaseStopsFromTimeline,
  computeDelayedSchedule,
  loadDelayStateFromStorage,
  type ComputedDelayStop
} from './scheduleDelay'

/**
 * 一天的時間軸，以及套上固定行程鎖定之後的實際時間。
 * 這條鏈規劃器和首頁個人化帶都要用，只留一份，避免兩邊顯示不同時間。
 */
export function buildDayStops(input: {
  places: Place[]
  dayNumber: number
  transportMode: 'transit' | 'car' | 'taxi'
  flight?: FlightSchedule
  stayOverrides?: Record<number, number>
  startTime?: string
  stopStartOverrides?: Record<number, string>
  segmentOverrides?: Record<number, SegmentOverride>
  lockedStopIndices?: Iterable<number>
  manualDelays?: Record<number, number>
}): { timeline: TimelineItem[]; stops: ComputedDelayStop[] } {
  const timeline = computeDayTimeline(
    input.places,
    input.dayNumber,
    input.transportMode,
    input.flight,
    input.stayOverrides,
    input.startTime,
    input.stopStartOverrides,
    input.segmentOverrides
  )
  const baseStops = buildBaseStopsFromTimeline(
    input.places,
    timeline,
    input.transportMode,
    input.segmentOverrides
  )
  return {
    timeline,
    stops: computeDelayedSchedule(
      baseStops,
      new Set(input.lockedStopIndices || []),
      input.manualDelays || {}
    )
  }
}

/** 鎖定狀態的存放鍵：以站點 index 為鍵、每天一份 */
export function delayStorageKey(tripId: string, dayNumber: number): string {
  return `tripfly_delay_${tripId}_d${dayNumber}`
}

/** 讀某一天的固定行程鎖定 */
export function readLockedStopIndices(tripId: string, dayNumber: number): number[] {
  return loadDelayStateFromStorage(delayStorageKey(tripId, dayNumber)).lockedIndices
}
