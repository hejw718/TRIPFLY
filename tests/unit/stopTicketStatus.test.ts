import { describe, expect, it } from 'vitest'
import { getStopTicketStatus } from '~/utils/ticketBinding'
import { getRecommendedPassesFor } from '~/utils/destination'

const PASSES = getRecommendedPassesFor('kansai' as never, null)
const OSAKA_PASS = 'pass-kansai-osaka-amazing'
const castle = { placeId: 'kansai-osaka-castle', name: '大阪城公園與天守閣', category: '文化古蹟', tags: ['必去'] }
const ramen = { placeId: 'x', name: '一蘭拉麵', category: '知名餐廳', tags: ['午餐'] }

describe('站點購票狀態（規格：需購票是主狀態，周遊卡是補充提示）', () => {
  it('沒把卡算進行程：主標籤是需購票，周遊卡降成補充提示', () => {
    const status = getStopTicketStatus(castle, PASSES, [])
    expect(status.label).toBe('需購票')
    expect(status.hint).toBe('適用：大阪周遊卡')
  })
  it('把卡算進行程了：主標籤被蓋掉，不會叫人重複買票', () => {
    const status = getStopTicketStatus(castle, PASSES, [OSAKA_PASS])
    expect(status.label).toBe('已含於大阪周遊卡')
    expect(status.hint).toBeUndefined()
  })
  it('三個畫面同一組輸入要給一模一樣的結果', () => {
    // 指南頁與公開攻略固定傳空陣列，所以跟「規劃器但沒勾卡」必須完全相同
    const guide = getStopTicketStatus(castle, PASSES, [])
    const plannerUnchecked = getStopTicketStatus(castle, PASSES, ['pass-kansai-rail'])
    expect(plannerUnchecked.label).toBe(guide.label)
    expect(plannerUnchecked.hint).toBe(guide.hint)
  })
  it('沒有任何卡涵蓋時只有主標籤，沒有補充提示', () => {
    const status = getStopTicketStatus(castle, [], [])
    expect(status.label).toBe('需購票')
    expect(status.hint).toBeUndefined()
  })
  it('免費景點與餐廳不標需購票', () => {
    expect(getStopTicketStatus(ramen, PASSES, []).label).toBeNull()
  })
})
