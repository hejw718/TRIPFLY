// 站點地圖外連：韓國用 Naver Map（當地資料最準），其他國家用 Google Maps。
export interface PlaceMapLink {
  url: string
  label: 'Google Maps' | 'Naver Map'
}

interface PlaceLike {
  name?: string | null
  country?: string | null
  lat?: number | null
  lng?: number | null
  /** 當地語言名稱（韓國站為韓文名）：Naver 搜尋用，中文名常查無結果 */
  localName?: string | null
  localAddress?: string | null
}

function hasCoords(place: PlaceLike): place is PlaceLike & { lat: number; lng: number } {
  return (
    typeof place.lat === 'number' &&
    typeof place.lng === 'number' &&
    Number.isFinite(place.lat) &&
    Number.isFinite(place.lng) &&
    !(place.lat === 0 && place.lng === 0)
  )
}

function isKoreaPlace(place: PlaceLike, countryHint?: string | null): boolean {
  const country = `${place.country || ''} ${countryHint || ''}`
  if (/韓國|韩国|Korea|한국/i.test(country)) return true
  // 國家欄位缺失時用座標範圍判斷（韓國本土約北緯 33–39.5、東經 124.5–132）
  if (!place.country && !countryHint && hasCoords(place)) {
    return place.lat >= 33 && place.lat <= 39.5 && place.lng >= 124.5 && place.lng <= 132
  }
  return false
}

/**
 * Naver Map 站點連結：中文站名搜尋在 Naver 常查無結果（使用者 2026-12-17 釜山實測找不到點），
 * 改以座標定位為主——有韓文名時搜韓文名並把地圖中心釘在站點座標（搜尋結果落在正確位置），
 * 只有座標時直接開座標中心（c=經度,緯度,縮放），沒座標才退回名稱搜尋（優先韓文名/地址）。
 */
export function buildNaverPlaceUrl(place: PlaceLike): string {
  const localName = (place.localName || '').trim()
  const center = hasCoords(place) ? `c=${place.lng},${place.lat},17,0,0,0,dh` : ''
  if (localName && center) {
    return `https://map.naver.com/p/search/${encodeURIComponent(localName)}?${center}`
  }
  if (center) return `https://map.naver.com/p/?${center}`
  const query = localName || (place.localAddress || '').trim() || (place.name || '').trim()
  return `https://map.naver.com/p/search/${encodeURIComponent(query)}`
}

/**
 * 產生站點地圖外連。名稱是空位／待定這類佔位字時回傳 null，不顯示連結。
 * countryHint 傳行程目的地國家，站點本身沒標國家時用來判斷韓國。
 */
export function buildPlaceMapLink(
  place: PlaceLike,
  countryHint?: string | null,
): PlaceMapLink | null {
  const name = (place.name || '').trim()
  if (!name || /空位|待定|自訂站點/.test(name)) return null

  if (isKoreaPlace(place, countryHint)) {
    return { url: buildNaverPlaceUrl(place), label: 'Naver Map' }
  }
  const query = hasCoords(place) ? `${name} ${place.lat},${place.lng}` : name
  return {
    url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
    label: 'Google Maps',
  }
}
