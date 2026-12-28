/** tips 拆成短句條列：資料用「；」「。」分隔，卡片逐行顯示，手機才好讀。
 *  不要把一坨細節塞成一段（銀山溫泉 257 字那種）。
 *  單段還是太長時再用「，」拆，避免一行塞滿。 */
export function tipLines(tips?: string | null): string[] {
  if (!tips) return []
  const lines: string[] = []
  for (const seg of tips.split(/[；。\n]/)) {
    const s = seg.trim()
    if (!s) continue
    if (s.length <= 45) {
      lines.push(s)
    } else {
      for (const part of s.split(/[，、]/)) {
        const p = part.trim()
        if (p) lines.push(p)
      }
    }
  }
  return lines
}

/** 站點備註顯示：一句一行；交通段已寫移動方式，備註裡重複的「移動：…」整句拿掉。
 *  只切到「；」會留下後半句斷句（例：「移動：搭 Skyliner 約40分鐘；出站步行到飯店」
 *  只剩「出站步行到飯店」掛在機場站下，時間軸與內文對不上），所以切到句號為止。
 *  planner 站卡、公開行程頁、手冊共用同一邏輯，不要各寫一份。 */
export function noteLines(note?: string | null): string[] {
  if (!note) return []
  const cleaned = note.replace(/移動[:：][^。\n]*。?/g, '').trim()
  return tipLines(cleaned)
}
