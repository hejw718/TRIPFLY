// 解析 Gemini 回傳的 JSON 陣列。長清單偶爾會：包在 ```json 區塊裡、包成 {"places":[...]}、
// 或因輸出長度上限在中途被截斷。截斷時保留已經完整的項目，不要整批丟掉。

/**
 * 暫時性失敗（逾時、連線錯誤、Gemini 429/5xx、回傳 JSON 壞掉）自動重試一次再報錯：
 * 使用者貼好行程等了半分鐘，不該因為 AI 那邊抖一下就整段重來。
 * fn 回傳 { ok:true, value } 或 { ok:false, retryable }；第二次失敗就回第二次的結果。
 */
export async function withOneRetry<T>(
  fn: () => Promise<{ ok: true; value: T } | { ok: false; retryable: boolean; status?: number }>,
): Promise<{ ok: true; value: T } | { ok: false; retryable: boolean; status?: number }> {
  const first = await fn()
  if (first.ok || !first.retryable) return first
  return fn()
}

/** Gemini 常把 JSON 包在 ``` 圍籬裡，兩支 API 各自剝過一次，收成一份 */
export function stripCodeFence(text: string): string {
  return text.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')
}

/** 取出模型回應的文字（略過 thought 部分，多段串起來） */
export function geminiResponseText(data: any): string {
  const parts: any[] = data?.candidates?.[0]?.content?.parts || []
  return parts
    .filter((p) => typeof p?.text === 'string' && !p.thought)
    .map((p) => p.text)
    .join('')
}

function stripFence(text: string): string {
  const t = text.trim()
  const m = t.match(/^```(?:json)?\s*([\s\S]*?)\s*(?:```)?$/i)
  return m ? m[1] : t
}

/** 從陣列開頭逐一切出完整的 {...} 物件（字串裡的括號不算），截斷的最後一筆丟掉 */
function salvageObjects(text: string, start: number): unknown[] {
  const items: unknown[] = []
  let depth = 0
  let inString = false
  let escaped = false
  let objStart = -1
  for (let i = start; i < text.length; i++) {
    const ch = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === '{') {
      if (depth === 0) objStart = i
      depth++
    } else if (ch === '}') {
      depth--
      if (depth === 0 && objStart >= 0) {
        try {
          items.push(JSON.parse(text.slice(objStart, i + 1)))
        } catch {
          // 這筆壞掉就略過
        }
        objStart = -1
      }
    } else if (ch === ']' && depth === 0) break
  }
  return items
}

/**
 * 回傳陣列；完全解析不出來回 null。
 * truncated 表示是從截斷的回應中救回來的（呼叫端可記錄，不影響使用）。
 */
export function parseAiJsonArray(text: string): { items: unknown[]; truncated: boolean } | null {
  const body = stripFence(text || '')
  if (!body) return null
  try {
    const parsed = JSON.parse(body)
    if (Array.isArray(parsed)) return { items: parsed, truncated: false }
    if (parsed && typeof parsed === 'object') {
      const arr = Object.values(parsed).find((v) => Array.isArray(v))
      if (arr) return { items: arr as unknown[], truncated: false }
    }
    return null
  } catch {
    const start = body.indexOf('[')
    if (start < 0) return null
    const items = salvageObjects(body, start + 1)
    return items.length ? { items, truncated: true } : null
  }
}
