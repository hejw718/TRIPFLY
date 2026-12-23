import { describe, expect, it } from 'vitest'
import { checkNicknameModeration } from '~/server/utils/contentModeration'

describe('checkNicknameModeration 站方作者白名單', () => {
  it('一般使用者用直直走小隊仍被擋（冒充站方）', () => {
    expect(checkNicknameModeration('直直走小隊').ok).toBe(false)
    expect(checkNicknameModeration('直直走編輯部').ok).toBe(false)
    expect(checkNicknameModeration('直直走官方').ok).toBe(false)
  })

  it('站方上稿／管理員路徑可用直直走小隊與舊名', () => {
    expect(checkNicknameModeration('直直走小隊', { allowReserved: true }).ok).toBe(true)
    expect(checkNicknameModeration('直直走編輯部', { allowReserved: true }).ok).toBe(true)
  })

  it('allowReserved 不全放開：其他冒充名照擋', () => {
    for (const name of ['官方客服', 'admin', '直直走小隊長', '我是直直走小隊', 'SmoothWay官方']) {
      expect(checkNicknameModeration(name, { allowReserved: true }).ok).toBe(false)
    }
  })

  it('一般暱稱不受影響', () => {
    expect(checkNicknameModeration('小葵一家').ok).toBe(true)
    expect(checkNicknameModeration('JJJ').ok).toBe(true)
  })
})
