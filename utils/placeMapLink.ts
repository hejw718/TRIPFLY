// 站點地圖外連：韓國用 Naver Map（當地資料最準），其他國家用 Google Maps。
export interface PlaceMapLink {
  /** 網頁版連結（桌機與 Excel 匯出用） */
  url: string
  label: 'Google Maps' | 'Naver Map'
  /** 手機 Naver App 圖釘連結（nmap://place），韓國站有座標時才有 */
  appUrl?: string
  /** Android intent 連結（帶網頁版 fallback），韓國站有座標時才有 */
  androidIntentUrl?: string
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
 * 手機 Naver App 圖釘連結（官方 URL Scheme，guide.ncloud-docs.com Maps URL Scheme）：
 * 網頁版座標中心（/p/?c=...）手機點開沒有圖釘/地點卡（使用者 2026-12-18 實測「沒東西」），
 * nmap://place 會在 App 顯示圖釘。appname 依官方規定 mobile web 用網頁 URL。
 * 沒座標回傳 null（退回網頁版搜尋）。
 */
export function buildNaverAppUrl(place: PlaceLike): string | null {
  if (!hasCoords(place)) return null
  const name = (place.localName || '').trim() || (place.name || '').trim()
  const params = new URLSearchParams({
    lat: String(place.lat),
    lng: String(place.lng),
    appname: 'https://tripfly.pages.dev',
  })
  if (name) params.set('name', name)
  return `nmap://place?${params.toString()}`
}

/** Android intent 連結：沒裝 Naver App 時自動 fallback 到網頁版，不卡空白頁。 */
export function buildNaverAndroidIntentUrl(place: PlaceLike): string | null {
  if (!hasCoords(place)) return null
  const name = (place.localName || '').trim() || (place.name || '').trim()
  const params = new URLSearchParams({
    lat: String(place.lat),
    lng: String(place.lng),
    appname: 'https://tripfly.pages.dev',
  })
  if (name) params.set('name', name)
  const fallback = encodeURIComponent(buildNaverPlaceUrl(place))
  return `intent://place?${params.toString()}#Intent;scheme=nmap;package=com.nhn.android.nmap;S.browser_fallback_url=${fallback};end`
}

/**
 * 膠囊點擊開啟：手機韓國站優先開 Naver App 圖釘，桌機/其他維持網頁版新分頁。
 * Android 用 intent（自帶 fallback）；iOS 開 nmap://，1.5 秒後頁面仍可見（沒裝 App）
 * 才跳網頁版，visibilitychange 偵測已切到 App 就取消 fallback，避免雙跳。
 * 回傳 true 表示已接管開啟（呼叫端 preventDefault）。
 */
export function openPlaceMapLink(link: PlaceMapLink | null | undefined): boolean {
  if (!link || typeof window === 'undefined') return false
  if (!link.appUrl) return false
  const ua = window.navigator.userAgent || ''
  if (/Android/i.test(ua) && link.androidIntentUrl) {
    window.location.href = link.androidIntentUrl
    return true
  }
  if (/iPhone|iPad|iPod/i.test(ua)) {
    let appOpened = false
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') appOpened = true
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.location.href = link.appUrl
    window.setTimeout(() => {
      document.removeEventListener('visibilitychange', onVisibility)
      if (!appOpened && document.visibilityState === 'visible') {
        window.location.href = link.url
      }
    }, 1500)
    return true
  }
  return false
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
    return {
      url: buildNaverPlaceUrl(place),
      label: 'Naver Map',
      appUrl: buildNaverAppUrl(place) || undefined,
      androidIntentUrl: buildNaverAndroidIntentUrl(place) || undefined,
    }
  }
  // Google Maps 查詢優先用當地語言名稱＋地址（查證過才填，最準）；
  // 中文名帶括號註記（如「橋立大丸本店（海鮮丼）」）再加座標常查不到/查錯
  // （使用者 2026-12-28 實測橋立大丸、志野松門兩家），退回時先去掉括號註記。
  const localName = (place.localName || '').trim()
  const localAddress = (place.localAddress || '').trim()
  const cleanName = name.replace(/[（(【\[][^）)】\]]*[）)】\]]/g, '').replace(/\s+/g, ' ').trim() || name
  // 有當地名沒地址時也要用當地名查：中文名＋座標常查不到
  // （使用者 2026-12-31 實測「小雞布丁 Piyorin 35.1702,136.883」找不到ぴよりんshop）
  const query =
    localName && localAddress
      ? `${localName} ${localAddress}`
      : localName
        ? hasCoords(place)
          ? `${localName} ${place.lat},${place.lng}`
          : localName
        : localAddress || (hasCoords(place) ? `${cleanName} ${place.lat},${place.lng}` : cleanName)
  return {
    url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
    label: 'Google Maps',
  }
}

/**
 * 只用站名＋城市搜尋的地圖連結（不帶座標）：還沒定位的站座標是暫借前一站的，
 * 帶上去會搜到錯的地方。補定位時讓使用者先找到店、複製連結貼回來，出門手冊也用這個。
 */
export function buildPlaceSearchLink(name: string, cityLabel?: string | null, countryHint?: string | null): PlaceMapLink | null {
  const base = (name || '').trim()
  if (!base) return null
  const city = (cityLabel || '').trim()
  const query = city && !base.startsWith(city) ? `${base} ${city}` : base
  return buildPlaceMapLink({ name: query }, countryHint)
}
