// 雲端行程 id 的字元集：伺服器產生 id／共編金鑰用（server/utils/tripStore.ts），
// 前端也用它判斷網址上的 id 可不可能是雲端行程。兩邊共用同一份，改格式時一起變。
// 排除容易看錯的 i、l、o、0、1；沒有「-」。本機草稿 id 是 trip-xxx／fork-xxx，一定有字元不在這裡面。
export const CLOUD_TRIP_ID_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789'

const CLOUD_ID_PATTERN = new RegExp(`^[${CLOUD_TRIP_ID_CHARS}]+$`)

/**
 * 這個 id 有沒有可能是雲端行程（不看長度：早期是 6 碼、現在 10 碼）。
 * false＝一定是本機草稿，開頁不用先問伺服器（問了也是 404）。
 */
export function mayBeCloudTripId(id: string): boolean {
  return CLOUD_ID_PATTERN.test(id)
}
