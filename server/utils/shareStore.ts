import type { PlannerState } from '~/types/travel'

export interface SharedPlanRecord {
  code: string
  createdAt: string
  plan: PlannerState
}

const STORAGE_PREFIX = 'shared-plan:'

function generateShortCode(length = 6): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789'
  let result = ''
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)]
  }
  return result
}

export async function createSharedPlan(plan: PlannerState): Promise<SharedPlanRecord> {
  const storage = useStorage('data')

  let code = generateShortCode(6)
  while (await storage.getItem<SharedPlanRecord>(`${STORAGE_PREFIX}${code}`)) {
    code = generateShortCode(6)
  }

  const record: SharedPlanRecord = {
    code,
    createdAt: new Date().toISOString(),
    plan
  }

  await storage.setItem(`${STORAGE_PREFIX}${code}`, record)
  return record
}

export async function findSharedPlan(code: string): Promise<SharedPlanRecord | undefined> {
  try {
    const storage = useStorage('data')
    const record = await storage.getItem<SharedPlanRecord>(`${STORAGE_PREFIX}${code}`)
    return record || undefined
  } catch {
    return undefined
  }
}
