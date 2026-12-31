import { describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, ref } from 'vue'
import { usePersonalTickets } from '~/composables/usePersonalTickets'
import { formatDayNumbers, usePlannerPasses, type PlannerPassSegment } from '~/composables/usePlannerPasses'
import type { Place, PlannerState } from '~/types/travel'
import type { PersonalTicket } from '~/utils/personalTickets'
import { passOwnedLabel, passOwnedWord } from '~/utils/ticketBinding'
import { makePlace, makeState } from './fixtures'

const VBP = 'pass-busan-vbp' // 景點周遊券；起價是 24H 版，所以 validDays=1
const WOW = 'pass-busan-wowpass' // 市區交通卡（1 日）

function setup(overrides: Partial<PlannerState> = {}, segments: Array<PlannerPassSegment | null> = []) {
  const places = [
    makePlace('a', 35.1, 129.0, { name: '海雲台' }),
    makePlace('b', 35.15, 129.05, { name: '廣安里' }),
    makePlace('c', 35.16, 129.06, { name: '咖啡店' }),
    makePlace('gimhae', 35.1795, 128.9382, { name: '金海國際機場' }), // 不排進預設行程，給機場接送測試用
  ]
  const state = ref<PlannerState>(
    makeState({
      days: [
        { dayNumber: 1, title: 'D1', placeIds: ['a', 'b', 'c'] },
        { dayNumber: 2, title: 'D2', placeIds: [] },
        { dayNumber: 3, title: 'D3', placeIds: [] },
      ],
      ...overrides,
    }),
  )
  const activeDayIndex = ref(0)
  const readonly = ref(false)
  const byId = new Map(places.map((p) => [p.id, p]))
  const links: Record<string, string> = {}
  const scope = effectScope()
  const api = scope.run(() =>
    usePlannerPasses({
      state,
      currentDay: computed(() => state.value.days[activeDayIndex.value]),
      currentDayPlaces: computed(() =>
        (state.value.days[activeDayIndex.value]?.placeIds || [])
          .map((id) => byId.get(id))
          .filter((p): p is Place => !!p),
      ),
      activeDayIndex,
      isReadonly: computed(() => readonly.value),
      resolvePlaceById: (id) => byId.get(id),
      getSegmentBetween: (i) => segments[i] ?? null,
      getStopDisplayName: (place) => place.name,
      getStopNote: () => '',
      isHotelNode: () => false,
      getOwnedPassLink: (id) => links[id] || '',
      getOwnedPassSource: () => '',
    }),
  )!
  return { api, state, activeDayIndex, readonly, links, scope }
}

const transit = (modeLabel: string, distanceKm = 3): PlannerPassSegment => ({
  displayMode: modeLabel === '步行' ? 'walk' : 'transit',
  modeLabel,
  distanceKm,
} as PlannerPassSegment)

describe('usePlannerPasses', () => {
  it('城市票券清單：大眾運輸不推租車，自駕不推交通卡，已購買的不藏', () => {
    const { api, state } = setup()
    expect(api.cityRecommendedPasses.value.map((p) => p.id)).toContain(WOW)
    state.value.transportMode = 'car'
    expect(api.cityRecommendedPasses.value.map((p) => p.id)).not.toContain(WOW)
    state.value.ownedPassIds = [WOW]
    expect(api.cityRecommendedPasses.value.map((p) => p.id)).toContain(WOW)
  })

  it('票券試算入口：全程自駕／計程車隱藏，有一天大眾運輸或已購券才顯示', () => {
    expect(setup().api.showTicketTrial.value).toBe(true)
    const car = setup({ transportMode: 'car' })
    car.state.value.days[0].transportMode = 'taxi'
    expect(car.api.showTicketTrial.value).toBe(false)
    expect(car.api.ticketTrialCount.value).toBe(0)
    car.state.value.days[1].transportMode = 'transit'
    car.state.value.days[1].passIds = [VBP]
    expect(car.api.showTicketTrial.value).toBe(false)
    const owned = setup({ transportMode: 'car', ownedPassIds: [WOW] })
    expect(owned.api.showTicketTrial.value).toBe(true)
  })

  it('我已購買：切換 ownedPassIds，唯讀時不動', () => {
    const { api, state, readonly } = setup()
    api.togglePassOwned(WOW)
    expect(state.value.ownedPassIds).toEqual([WOW])
    expect(api.isPassOwned(WOW)).toBe(true)
    readonly.value = true
    api.togglePassOwned(WOW)
    expect(state.value.ownedPassIds).toEqual([WOW])
    readonly.value = false
    api.togglePassOwned(WOW)
    expect(state.value.ownedPassIds).toEqual([])
  })

  it('交通卡只套到適用的路段（步行段不套），再點一次整天移除', () => {
    const { api, state } = setup({}, [transit('地鐵'), transit('步行', 0.3)])
    api.togglePassOnCurrentDay(WOW)
    expect(state.value.days[0].segmentPasses).toEqual({ 0: WOW })
    expect(api.isPassMarkedOnCurrentDay(WOW)).toBe(true)
    expect(api.getPassUsedSegmentCount(WOW)).toBe(1)
    expect(api.currentDayPasses.value.map((p) => p.id)).toEqual([WOW])
    expect(api.getSegmentPass(0)?.id).toBe(WOW)
    expect(api.eligiblePassesForSegment(1).map((p) => p.id)).not.toContain(WOW)
    api.togglePassOnCurrentDay(WOW)
    expect(state.value.days[0].segmentPasses).toEqual({})
    expect(api.isPassMarkedOnCurrentDay(WOW)).toBe(false)
  })

  it('票券試算：大眾運輸日把某段改成計程車，那段不算進交通卡回本', () => {
    const covered = (s: ReturnType<typeof setup>) =>
      s.api.ticketTrial.value.rows.find((r) => r.pass.id === WOW)?.coveredSegments.map((seg) => seg.index) || []
    expect(covered(setup())).toEqual([0, 1])
    const withTaxi = setup()
    withTaxi.state.value.days[0].segmentOverrides = { 0: { mode: 'taxi' } }
    expect(covered(withTaxi)).toEqual([1])
  })

  it('票券試算：機場接送券只算機場進出的計程車段，市區計程車不算', () => {
    const AIRPORT = 'pass-busan-airport-transfer'
    const row = (s: ReturnType<typeof setup>) => s.api.ticketTrial.value.rows.find((r) => r.pass.id === AIRPORT)
    // 全程計程車、都在市區：接送券用不到
    const city = setup({ transportMode: 'taxi' })
    expect(row(city)?.coveredSegments).toEqual([])
    expect(row(city)?.status).toBe('unused')
    // 第一站換成機場：只有機場→市區那段算
    const withAirport = setup({ transportMode: 'taxi' })
    withAirport.state.value.days[0].placeIds = ['gimhae', 'b', 'c']
    expect(row(withAirport)?.coveredSegments.map((s) => `${s.fromName}→${s.toName}`)).toEqual(['金海國際機場→廣安里'])
  })

  it('景點券不綁路段，改記在當日 passIds', () => {
    const { api, state } = setup({}, [transit('地鐵'), transit('地鐵')])
    api.togglePassOnCurrentDay(VBP)
    expect(state.value.days[0].passIds).toEqual([VBP])
    expect(state.value.days[0].segmentPasses).toEqual({})
    api.togglePassOnCurrentDay(VBP)
    expect(state.value.days[0].passIds).toEqual([])
  })

  it('路段手動指定票券後關閉選單；傳 null 清除', () => {
    const { api, state } = setup({}, [transit('地鐵')])
    api.openSegmentPickerIdx.value = 0
    api.setSegmentPass(0, WOW)
    expect(state.value.days[0].segmentPasses).toEqual({ 0: WOW })
    expect(api.openSegmentPickerIdx.value).toBeNull()
    api.setSegmentPass(0, null)
    expect(state.value.days[0].segmentPasses).toEqual({})
  })

  it('多日券一鍵排入連續天數，再點一次整趟取消', () => {
    const { api, state } = setup()
    const vbp = api.cityRecommendedPasses.value.find((p) => p.id === VBP)!
    expect(api.passRangeButtonLabel({ pass: vbp, suggestedDayNumbers: [] })).toBe('＋ 排入 D1 使用')
    const pass = { ...vbp, validDays: 2 }
    const row = { pass, suggestedDayNumbers: [] }
    expect(api.passRangeButtonLabel(row)).toBe('＋ 排入 D1–D2 使用')
    api.togglePassRange(row)
    expect(state.value.days.map((d) => d.passIds || [])).toEqual([[VBP], [VBP], []])
    expect(api.passMarkedDayNumbers(VBP)).toEqual([1, 2])
    expect(api.passRangeButtonLabel(row)).toBe('✓ D1–D2 使用中 ×')
    state.value.days[2].segmentPasses = { 0: VBP }
    api.togglePassRange(row)
    expect(api.passMarkedDayNumbers(VBP)).toEqual([])
    expect(state.value.days[2].segmentPasses).toEqual({})
  })

  it('站點門票：開編輯器建立已購票、更新、清除；換天會關閉編輯器', async () => {
    const { api, state, activeDayIndex } = setup()
    api.toggleStopTicketEditor(1)
    expect(api.editingTicketIdx.value).toBe(1)
    expect(api.getStopTicket(1)).toEqual({ purchased: true, entryTime: '', note: '', ticketUrl: '' })
    api.updateStopTicket(1, { entryTime: '10:00' })
    expect(state.value.days[0].tickets?.[1]?.entryTime).toBe('10:00')
    expect(api.ownedTicketsSummary.value.map((t) => t.key)).toEqual(['d1-1'])
    api.clearStopTicket(1)
    expect(api.getStopTicket(1)).toBeUndefined()
    expect(api.editingTicketIdx.value).toBeNull()
    api.toggleStopTicketEditor(0)
    activeDayIndex.value = 1
    await nextTick()
    expect(api.editingTicketIdx.value).toBeNull()
  })

  it('已購套票出現在票券夾，連結只用使用者自己貼的', () => {
    const { api, state, links } = setup()
    state.value.ownedPassIds = [WOW]
    links[WOW] = 'https://example.com/my-ticket'
    const item = api.ownedTicketsSummary.value.find((t) => t.passId === WOW)
    expect(item?.ticketUrl).toBe('https://example.com/my-ticket')
    const pass = api.cityRecommendedPasses.value.find((p) => p.id === WOW)!
    expect(api.ownedPassTicketUrl(pass)).toBe('https://example.com/my-ticket')
  })

  it('Step 4 摘要文字以句號結尾，已購數量會寫出來', () => {
    const { api, state } = setup()
    expect(api.step4SummaryText.value.endsWith('。')).toBe(true)
    state.value.ownedPassIds = [WOW]
    expect(api.step4SummaryText.value).toContain('已購買 1 張票券')
  })

  it('Step 4 摘要：自駕行程要跟下面「建議買」的租車對得上，不寫「單買車票就好」', () => {
    const drive = { displayMode: 'car', modeLabel: '自駕', distanceKm: 12 } as PlannerPassSegment
    const { api } = setup({ cityId: 'okinawa', transportMode: 'car' }, [drive, drive])
    expect(api.ticketTrial.value.rows.some((r) => r.kind === 'rental-car' && r.coveredCount > 0)).toBe(true)
    expect(api.step4SummaryText.value).toContain('先訂好租車')
    expect(api.step4SummaryText.value).not.toContain('車票')
  })
})

describe('formatDayNumbers', () => {
  it('連續天數寫區間，不連續用頓號', () => {
    expect(formatDayNumbers([])).toBe('')
    expect(formatDayNumbers([2])).toBe('D2')
    expect(formatDayNumbers([1, 2, 3])).toBe('D1–D3')
    expect(formatDayNumbers([1, 3])).toBe('D1、D3')
  })
})

describe('usePersonalTickets', () => {
  function setupTickets(
    stored: Record<string, PersonalTicket>,
    account: Record<string, PersonalTicket> | null,
    overrides: Partial<PlannerState> = {},
  ) {
    const state = ref<PlannerState>(makeState(overrides))
    const io = {
      load: vi.fn(() => ({ ...stored })),
      save: vi.fn(),
      fetchAccount: vi.fn(async () => account),
      pushAccount: vi.fn(),
    }
    const api = usePersonalTickets({ state, tripKey: () => 'trip-1', io })
    return { api, io }
  }

  it('舊版存在行程裡的連結與來源搬到本機', async () => {
    const { api, io } = setupTickets(
      { p2: { link: 'https://local' } },
      null,
      {
        ownedPassLinks: { p1: 'https://old', p2: 'https://ignored' },
        ownedPassSources: { p1: 'Klook' },
      } as Partial<PlannerState>,
    )
    await api.initPersonalTickets()
    expect(api.getOwnedPassLink('p1')).toBe('https://old')
    expect(api.getOwnedPassSource('p1')).toBe('Klook')
    expect(api.getOwnedPassLink('p2')).toBe('https://local')
    expect(io.save).toHaveBeenCalledTimes(1)
    expect(io.save.mock.calls[0][0]).toBe('trip-1')
    expect(io.pushAccount).not.toHaveBeenCalled()
  })

  it('沒有要搬的就不寫本機；帳號有資料則合併後存回並同步', async () => {
    const { api, io } = setupTickets({ p1: { link: 'https://local' } }, { p2: { source: 'KKday' } })
    await api.initPersonalTickets()
    expect(api.personalTickets.value).toEqual({
      p1: { link: 'https://local', source: undefined },
      p2: { source: 'KKday' },
    })
    expect(io.save).toHaveBeenCalledTimes(1)
    expect(io.pushAccount).toHaveBeenCalledTimes(1)
  })

  it('改連結或來源都會存本機並同步帳號', () => {
    const { api, io } = setupTickets({}, null)
    api.updateOwnedPassLink('p1', 'https://x')
    api.updateOwnedPassSource('p1', 'Klook')
    expect(api.personalTickets.value).toEqual({ p1: { link: 'https://x', source: 'Klook' } })
    expect(io.save).toHaveBeenCalledTimes(2)
    expect(io.pushAccount).toHaveBeenCalledTimes(2)
    expect(io.pushAccount.mock.calls[1]).toEqual(['trip-1', { p1: { link: 'https://x', source: 'Klook' } }])
  })
})

describe('passOwnedLabel', () => {
  it('租車寫「已訂好」，其他票券寫「已買」；第 3、4 步共用', () => {
    expect(passOwnedLabel('rental-car', false)).toBe('已訂好')
    expect(passOwnedLabel('rental-car', true)).toBe('✓ 已訂好')
    expect(passOwnedLabel('transport-pass', true)).toBe('✓ 已買')
    expect(passOwnedWord('attraction-pass')).toBe('已買')
  })
})
