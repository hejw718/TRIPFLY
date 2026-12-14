import { describe, expect, it } from 'vitest'
import { geminiResponseText, parseAiJsonArray } from '~/utils/aiJson'

describe('parseAiJsonArray：Gemini 回傳的景點清單', () => {
  it('正常的 JSON 陣列', () => {
    expect(parseAiJsonArray('[{"name":"衛城"},{"name":"普拉卡"}]')).toEqual({
      items: [{ name: '衛城' }, { name: '普拉卡' }],
      truncated: false
    })
  })

  it('包在 ```json 區塊裡', () => {
    expect(parseAiJsonArray('```json\n[{"name":"衛城"}]\n```')?.items).toEqual([{ name: '衛城' }])
  })

  it('包成物件 {"places":[...]}', () => {
    expect(parseAiJsonArray('{"places":[{"name":"衛城"}]}')?.items).toEqual([{ name: '衛城' }])
  })

  it('輸出被截斷：保留完整的項目，丟掉最後半筆', () => {
    const text = '[{"name":"衛城","summary":"含 } 和 { 的字串"},{"name":"普拉卡","tips":"說 \\"排隊\\""},{"name":"國家考古博物'
    expect(parseAiJsonArray(text)).toEqual({
      items: [
        { name: '衛城', summary: '含 } 和 { 的字串' },
        { name: '普拉卡', tips: '說 "排隊"' }
      ],
      truncated: true
    })
  })

  it('完全解析不出來回 null', () => {
    expect(parseAiJsonArray('')).toBeNull()
    expect(parseAiJsonArray('抱歉，我無法回答')).toBeNull()
    expect(parseAiJsonArray('[{"name":')).toBeNull()
    expect(parseAiJsonArray('{"label":"x"}')).toBeNull()
  })
})

describe('geminiResponseText', () => {
  it('略過 thought 部分、多段串起來', () => {
    const data = {
      candidates: [{ content: { parts: [{ text: '想一想', thought: true }, { text: '[{"name":' }, { text: '"衛城"}]' }] } }]
    }
    expect(geminiResponseText(data)).toBe('[{"name":"衛城"}]')
  })

  it('沒有內容回空字串', () => {
    expect(geminiResponseText({})).toBe('')
  })
})
