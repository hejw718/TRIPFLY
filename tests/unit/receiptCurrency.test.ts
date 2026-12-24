import { describe, expect, it } from 'vitest'
import { convertReceiptToTwd, fitReceiptCurrency, type ReceiptExtract } from '~/utils/receiptImport'

const rates = [
  { code: 'TWD', label: '台幣', rateToTwd: 1 },
  { code: 'KRW', label: '韓幣', rateToTwd: 0.0235 },
  { code: 'JPY', label: '日幣', rateToTwd: 0.21 },
]
const krw: ReceiptExtract = { currency: 'KRW', total: 68000, items: [{ name: '豬五花', amount: 36000 }, { name: '燒酒', amount: 32000 }] }

describe('fitReceiptCurrency', () => {
  it('收據幣別跟帳本當地幣一樣：用當地幣、不換算', () => {
    const r = fitReceiptCurrency(krw, 'KRW', rates)
    expect(r.currency).toBe('local')
    expect(r.extract).toBe(krw)
    expect(r.note).toBe('')
  })

  it('台幣收據：用台幣', () => {
    expect(fitReceiptCurrency({ ...krw, currency: 'TWD' }, 'KRW', rates).currency).toBe('TWD')
  })

  it('台幣帳本拍到韓幣收據：換成台幣並說明，不能把 68000 當台幣', () => {
    const r = fitReceiptCurrency(krw, 'TWD', rates)
    expect(r.currency).toBe('TWD')
    expect(r.extract.total).toBe(1598)
    expect(r.extract.items.map((i) => i.amount)).toEqual([846, 752])
    expect(r.fx).toEqual({ label: '韓幣', rateToTwd: 0.0235 })
    expect(r.note).toBe('')
  })

  it('韓幣帳本拍到日幣收據：換成台幣', () => {
    const r = fitReceiptCurrency({ currency: 'JPY', items: [{ name: '拉麵', amount: 1200 }] }, 'KRW', rates)
    expect(r.currency).toBe('TWD')
    expect(r.extract.items[0].amount).toBe(252)
    expect(r.extract.total).toBeUndefined()
  })

  it('查不到匯率：不換算、提醒確認', () => {
    const ex = { ...krw, currency: 'BRL' }
    const r = fitReceiptCurrency(ex, 'TWD', rates)
    expect(r.currency).toBeUndefined()
    expect(r.extract).toBe(ex)
    expect(r.note).toContain('BRL')
  })

  it('看不出幣別：維持表單原本的幣別', () => {
    const r = fitReceiptCurrency({ ...krw, currency: undefined }, 'TWD', rates)
    expect(r.currency).toBeUndefined()
    expect(r.note).toBe('')
  })

  it('改匯率重算：1 台幣 = 40 韓幣', () => {
    const ex = convertReceiptToTwd(krw, 1 / 40)
    expect(ex.total).toBe(1700)
    expect(ex.items.map((i) => i.amount)).toEqual([900, 800])
  })
})
