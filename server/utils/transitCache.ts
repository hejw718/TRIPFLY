export interface CachedTransitResult {
  fromId: string
  toId: string
  mode: 'transit' | 'car'
  minutes: number
  distanceKm: number
  modeLabel: string
  source: 'verified' | 'google_routes' | 'odsay' | 'estimated'
  updatedAt: string
}

const STORAGE_PREFIX = 'transit-cache:'

function makeKey(fromId: string, toId: string, mode: 'transit' | 'car'): string {
  const sorted = [fromId, toId].sort()
  return `${STORAGE_PREFIX}${sorted[0]}__${sorted[1]}__${mode}`
}

export async function getCachedTransit(
  fromId: string,
  toId: string,
  mode: 'transit' | 'car'
): Promise<CachedTransitResult | undefined> {
  try {
    const storage = useStorage('data')
    const item = await storage.getItem<CachedTransitResult>(makeKey(fromId, toId, mode))
    return item || undefined
  } catch {
    return undefined
  }
}

export async function saveCachedTransit(entry: CachedTransitResult): Promise<void> {
  try {
    const storage = useStorage('data')
    await storage.setItem(makeKey(entry.fromId, entry.toId, entry.mode), entry)
  } catch {
    // 略過快取寫入失敗
  }
}
