import type { PlannerState } from '~/types/travel'
import { autoGenerateConditions, plannerDaysSignature, type AutoGenerateTripInput } from '~/utils/autoGenerateTrip'

// 同樣條件最近排過的幾組（存這台裝置）：建立行程、換一組都拿來避開，不要連續排出一樣的
const STORAGE_KEY = 'tripfly_recent_generations'
const PER_CONDITION = 6
const MAX_CONDITIONS = 20

type RecentMap = Record<string, { at: number; sigs: string[] }>

function conditionKey(conditions: Record<string, unknown>): string {
  const text = JSON.stringify(conditions)
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0
  return h.toString(36)
}

function readMap(): RecentMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return parsed && typeof parsed === 'object' ? (parsed as RecentMap) : {}
  } catch {
    return {}
  }
}

/** 這組條件最近排過的站序（傳生成輸入或 state.autoGenerate.input 都可以，整理方式一樣） */
export function recentGenerationSignatures(input: AutoGenerateTripInput | Record<string, unknown>): string[] {
  if (typeof localStorage === 'undefined') return []
  return readMap()[conditionKey(autoGenerateConditions(input))]?.sigs || []
}

/** 記下剛排好的這組（state.autoGenerate 帶著當時的條件） */
export function rememberGeneration(state: PlannerState): void {
  const conditions = state.autoGenerate?.input
  if (!conditions || typeof localStorage === 'undefined') return
  try {
    const map = readMap()
    const key = conditionKey(autoGenerateConditions(conditions))
    const sig = plannerDaysSignature(state)
    const sigs = [sig, ...(map[key]?.sigs || []).filter((s) => s !== sig)].slice(0, PER_CONDITION)
    map[key] = { at: Date.now(), sigs }
    const kept = Object.entries(map).sort((a, b) => b[1].at - a[1].at).slice(0, MAX_CONDITIONS)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(kept)))
  } catch {
    // 無痕模式或容量滿：只是少了避開重複，不影響排行程
  }
}
