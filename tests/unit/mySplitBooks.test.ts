import { describe, expect, it } from 'vitest'
import { isSameMySplitBook, mySettlement, upsertMySplitBook, MY_SPLIT_BOOKS_LIMIT, type MySplitBook } from '~/utils/mySplitBooks'

const book = (id: string, extra: Partial<MySplitBook> = {}): MySplitBook => ({ id, editKey: 'k', title: id, updatedAt: '2026-01-01T00:00:00.000Z', ...extra })

describe('upsertMySplitBook', () => {
  it('新帳本放最前面，同一本不重複', () => {
    const list = upsertMySplitBook([book('a'), book('b')], { id: 'b', editKey: 'k', title: 'B2' }, 'now')
    expect(list.map((b) => b.id)).toEqual(['b', 'a'])
    expect(list[0]).toMatchObject({ title: 'B2', updatedAt: 'now' })
  })
  it('沒帶 memberId 保留原本的認領；空字串取消認領', () => {
    const kept = upsertMySplitBook([book('a', { memberId: 'm1' })], { id: 'a', editKey: 'k', title: 'a' })
    expect(kept[0].memberId).toBe('m1')
    const cleared = upsertMySplitBook(kept, { id: 'a', editKey: 'k', title: 'a', memberId: '' })
    expect(cleared[0].memberId).toBeUndefined()
  })
  it('最多留 50 本', () => {
    const many = Array.from({ length: MY_SPLIT_BOOKS_LIMIT }, (_, i) => book(`b${i}`))
    expect(upsertMySplitBook(many, { id: 'new', editKey: 'k', title: 'n' })).toHaveLength(MY_SPLIT_BOOKS_LIMIT)
  })
})

describe('isSameMySplitBook', () => {
  it('只是打開看看（內容一樣）不用再寫', () => {
    const prev = book('a', { memberId: 'm1' })
    expect(isSameMySplitBook(prev, { editKey: 'k', title: 'a' })).toBe(true)
    expect(isSameMySplitBook(prev, { editKey: 'k', title: 'a', memberId: 'm1' })).toBe(true)
    expect(isSameMySplitBook(prev, { editKey: 'k', title: 'a', memberId: 'm2' })).toBe(false)
    expect(isSameMySplitBook(prev, { editKey: 'k', title: '改名' })).toBe(false)
    expect(isSameMySplitBook(undefined, { editKey: 'k', title: 'a' })).toBe(false)
  })
})

describe('mySettlement', () => {
  it('挑出我要給誰、誰要給我', () => {
    const transfers = [
      { from: 'b', to: 'a', fromName: '大雄', toName: '小明', amountTwd: 805 },
      { from: 'c', to: 'a', fromName: '阿花', toName: '小明', amountTwd: 505 },
    ]
    expect(mySettlement(transfers, 'a')).toEqual({ pay: [], receive: [{ name: '大雄', amountTwd: 805 }, { name: '阿花', amountTwd: 505 }] })
    expect(mySettlement(transfers, 'c')).toEqual({ pay: [{ name: '小明', amountTwd: 505 }], receive: [] })
    expect(mySettlement(transfers, 'z')).toEqual({ pay: [], receive: [] })
  })
})
