// 匯率照台灣人習慣的方向寫：1 外幣不到 0.1 台幣的（韓幣、越南盾、印尼盾）寫「1 台幣 = 40 韓幣」，
// 其他寫「1 日幣 = 0.21 台幣」。資料一律存 rateToTwd（1 外幣 = 幾台幣），只有顯示和輸入換方向。

/** 這個匯率要不要寫成「1 台幣 = N 外幣」 */
export function fxPerTwd(rateToTwd: number): boolean {
  return rateToTwd > 0 && rateToTwd <= 0.1
}

const trim = (n: number) => String(Math.round(n * 100) / 100)

/** 輸入框裡顯示的數字（照習慣方向） */
export function fxInputValue(rateToTwd: number): string {
  if (!(rateToTwd > 0)) return ''
  return fxPerTwd(rateToTwd) ? trim(1 / rateToTwd) : String(rateToTwd)
}

/** 使用者照習慣方向輸入的數字 → rateToTwd；不合法回 null */
export function fxFromInput(value: string | number, perTwd: boolean): number | null {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return null
  return perTwd ? 1 / n : n
}

/** 「1 台幣 = 40 韓幣」或「1 日幣 = 0.21 台幣」 */
export function fxLabel(rateToTwd: number, label: string): string {
  return fxPerTwd(rateToTwd) ? `1 台幣 = ${fxInputValue(rateToTwd)} ${label}` : `1 ${label} = ${rateToTwd} 台幣`
}
