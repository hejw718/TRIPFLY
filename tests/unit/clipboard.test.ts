import { describe, expect, it, vi } from 'vitest'
import { copyText } from '~/utils/clipboard'

function fakeDoc(execResult: boolean | 'throw') {
  const children: unknown[] = []
  const area = { value: '', style: {} as Record<string, string>, setAttribute: vi.fn(), select: vi.fn(), setSelectionRange: vi.fn() }
  const doc = {
    body: { appendChild: (n: unknown) => children.push(n), removeChild: (n: unknown) => children.splice(children.indexOf(n), 1) },
    activeElement: null,
    createElement: () => area,
    execCommand: vi.fn(() => {
      if (execResult === 'throw') throw new Error('nope')
      return execResult
    }),
  }
  return { doc: doc as unknown as Document, children, area }
}

describe('copyText：複製到剪貼簿', () => {
  it('Clipboard API 可用：直接成功，不動 DOM', async () => {
    const writeText = vi.fn(async () => {})
    const { doc } = fakeDoc(true)
    expect(await copyText('https://x', { clipboard: { writeText }, doc })).toBe(true)
    expect(writeText).toHaveBeenCalledWith('https://x')
    expect(doc.execCommand).not.toHaveBeenCalled()
  })

  it('Clipboard API 被擋（LINE 內建瀏覽器等）：退回 execCommand，用完把 textarea 拿掉', async () => {
    const writeText = vi.fn(async () => { throw new DOMException('denied', 'NotAllowedError') })
    const { doc, children, area } = fakeDoc(true)
    expect(await copyText('https://x', { clipboard: { writeText }, doc })).toBe(true)
    expect(area.value).toBe('https://x')
    expect(children).toHaveLength(0)
  })

  it('沒有 Clipboard API 也能退回 execCommand', async () => {
    const { doc } = fakeDoc(true)
    expect(await copyText('abc', { clipboard: null, doc })).toBe(true)
  })

  it('兩種都失敗回 false（呼叫端要改開手動複製）', async () => {
    const writeText = vi.fn(async () => { throw new Error('denied') })
    expect(await copyText('abc', { clipboard: { writeText }, doc: fakeDoc(false).doc })).toBe(false)
    const thrown = fakeDoc('throw')
    expect(await copyText('abc', { clipboard: null, doc: thrown.doc })).toBe(false)
    expect(thrown.children).toHaveLength(0)
  })

  it('空字串、沒有 document：回 false', async () => {
    expect(await copyText('', { clipboard: null, doc: fakeDoc(true).doc })).toBe(false)
    expect(await copyText('abc', { clipboard: null, doc: null })).toBe(false)
  })
})
