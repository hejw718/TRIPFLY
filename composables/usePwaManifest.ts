// 加入主畫面（PWA）時要打開哪份行程：全站只輸出一個 manifest 連結（app.vue），由頁面告訴它目前是哪份行程。
// - 出門手冊、已存到雲端的規劃頁 → 這份行程的專屬 manifest（打開就是這份手冊）
// - 其他頁、還只在這台裝置的草稿 → 全站 manifest（打開首頁）
// 加到主畫面的 App 和瀏覽器的本機資料不互通（iPhone 尤其如此），草稿與共編金鑰帶不過去，
// 所以一律打開「出門手冊」：不用金鑰、離線也能看。
import { getCurrentInstance, onBeforeUnmount, watch, type WatchSource } from 'vue'

interface PwaManifestOwner {
  owner: number
  tripId: string
}

let nextOwner = 1

export const usePwaManifestState = () => useState<PwaManifestOwner>('tripfly_pwa_manifest', () => ({ owner: 0, tripId: '' }))

export function pwaManifestHref(tripId: string): string {
  return tripId ? `/trip-manifest/${encodeURIComponent(tripId)}` : '/manifest.json'
}

/**
 * 頁面呼叫：這頁加入主畫面時打開 tripId 這份行程（空字串＝首頁）。
 * 換頁時新頁先設好、舊頁才卸載，所以只清掉自己設的，不動新頁的。
 */
export function useTripPwaManifest(tripId: WatchSource<string>): { release: () => void } {
  const state = usePwaManifestState()
  const owner = nextOwner++
  const stop = watch(
    tripId,
    (id) => {
      state.value = { owner, tripId: id || '' }
    },
    { immediate: true },
  )
  const release = () => {
    stop()
    if (state.value.owner === owner) state.value = { owner: 0, tripId: '' }
  }
  if (getCurrentInstance()) onBeforeUnmount(release)
  return { release }
}
