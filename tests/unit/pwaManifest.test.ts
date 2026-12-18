import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'

// useState 是 Nuxt 自動匯入的全域函式；單元測試不啟動 Nuxt，用同 key 共用的 ref 代替
const states = new Map<string, ReturnType<typeof ref>>()
;(globalThis as any).useState = (key: string, init: () => unknown) => {
  if (!states.has(key)) states.set(key, ref(init()))
  return states.get(key)
}

const { pwaManifestHref, usePwaManifestState, useTripPwaManifest } = await import('~/composables/usePwaManifest')

beforeEach(() => states.clear())

describe('加入主畫面要打開哪份行程（manifest）', () => {
  it('有行程 id 用這份行程的 manifest，沒有用全站的（打開首頁）', () => {
    expect(pwaManifestHref('abc234defg')).toBe('/trip-manifest/abc234defg')
    expect(pwaManifestHref('')).toBe('/manifest.json')
  })

  it('頁面指定的行程 id 會跟著變（規劃頁草稿升級成雲端行程後換成那份）', async () => {
    const id = ref('')
    useTripPwaManifest(() => id.value)
    expect(usePwaManifestState().value.tripId).toBe('')
    id.value = 'abc234defg'
    await nextTick()
    expect(usePwaManifestState().value.tripId).toBe('abc234defg')
  })

  it('換頁：新頁先設好、舊頁才卸載，舊頁不會把新頁的清掉', () => {
    const planner = useTripPwaManifest(() => 'abc234defg')
    const handbook = useTripPwaManifest(() => 'abc234defg')
    planner.release()
    expect(usePwaManifestState().value.tripId).toBe('abc234defg')
    handbook.release()
    expect(usePwaManifestState().value.tripId).toBe('')
  })

  it('離開手冊回到沒指定的頁面（首頁、我的行程）：回到全站 manifest', () => {
    const handbook = useTripPwaManifest(() => 'abc234defg')
    handbook.release()
    expect(pwaManifestHref(usePwaManifestState().value.tripId)).toBe('/manifest.json')
  })
})
