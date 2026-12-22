import { describe, expect, it } from 'vitest'
import { blankPlannerPath } from '~/utils/myTrips'

describe('空白開始的網址', () => {
  it('有純空白草稿就重用', () => {
    expect(blankPlannerPath('trip-abc')).toBe('/planner/trip-abc')
  })

  it('沒有就開全新 id，不落到 /planner/new（會載入同名的舊草稿）', () => {
    expect(blankPlannerPath(null, 1_700_000_000_000)).toBe(`/planner/trip-${(1_700_000_000_000).toString(36)}`)
    expect(blankPlannerPath(null)).not.toBe('/planner/new')
  })
})
