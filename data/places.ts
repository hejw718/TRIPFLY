import type { CityId, Place } from '~/types/travel'
import { comboParts } from '~/data/cityCombos'
import { LOCAL_INFO_BY_ID_JAPAN, RAW_PLACES_JAPAN, SCENE_TAGS_BY_ID_JAPAN } from '~/data/places-japan'
import { LOCAL_INFO_BY_ID_KOREA, RAW_PLACES_KOREA, SCENE_TAGS_BY_ID_KOREA } from '~/data/places-korea'

// 標準化本地地點資料庫（真實經緯度核心景點與商圈，免重複呼叫付費 API）
// 資料依國家拆在 data/places-japan.ts 與 data/places-korea.ts，這裡只負責合併匯出；
// 新增地點加到對應國家檔，不要直接加在這裡。
// 場景標籤（統一定義，只標確定者，不確定不標）：
// - 雨天室內：室內設施／博物館／百貨，下雨天能整站躲室內
// - 一人友善：吧台座或一人份菜單（拉麵、湯飯、麵食），一人吃不尷尬
// - 長輩好走：平坦無階梯或有纜車／電梯，不用爬坡爬樓梯
// - 推車友善：室內平坦、電梯可達，推嬰兒車能進
export const SCENE_TAGS = ['雨天室內', '一人友善', '長輩好走', '推車友善'] as const

const RAW_PLACES: Place[] = [...RAW_PLACES_JAPAN, ...RAW_PLACES_KOREA]
const SCENE_TAGS_BY_ID: Record<string, string[]> = { ...SCENE_TAGS_BY_ID_JAPAN, ...SCENE_TAGS_BY_ID_KOREA }
const LOCAL_INFO_BY_ID: Record<string, { localName: string; localAddress?: string; checkedAt?: string }> = {
  ...LOCAL_INFO_BY_ID_JAPAN,
  ...LOCAL_INFO_BY_ID_KOREA
}

export const PLACES: Place[] = RAW_PLACES.map((p) => {
  const scene = SCENE_TAGS_BY_ID[p.id] || []
  const local = LOCAL_INFO_BY_ID[p.id]
  return {
    ...p,
    tags: [...p.tags, ...scene.filter((t) => !p.tags.includes(t))],
    ...(local ? { localName: local.localName, localAddress: local.localAddress } : {}),
    ...(local?.localAddress
      ? { checkedAt: [p.checkedAt, local.checkedAt || '2026-12-14'].filter(Boolean).sort().at(-1) }
      : {})
  }
})

export function getPlaceById(id: string): Place | undefined {
  return PLACES.find((place) => place.id === id)
}

export function getPlacesByCity(cityId: CityId): Place[] {
  // 多城市組合（tokyo-kansai）：兩城的站都算，先去的城市在前
  const parts = comboParts(cityId)
  if (parts) return [...getPlacesByCity(parts[0]), ...getPlacesByCity(parts[1])]
  return PLACES.filter((place) => place.cityId === cityId)
}
