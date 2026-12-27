import type { CityId } from '~/types/travel'
import { withCombos, type BaseCityId } from '~/data/cityCombos'

// 各城市封面：2026-12-28 全面換近年明亮實景（Wikimedia Commons，CC0/CC BY/
// CC BY-SA，逐張目視確認地標），壓 960px WebP 放 public/covers/pool-<slug>.webp，
// 首頁、攻略列表與景點餐廳清單共用。出處檔名見 DESTINATION_COVERS 各行註解與
// git 歷史；作者署名：東京 Alexkom000、京阪神 Don Ramey Logan、釜山 Brit in Seoul、
// 首爾 Basile Morin、沖繩 Kugel~commonswiki、四國 Wei-Te Wong、濟州 David Lee、
// 北海道/熊本/名古屋 ノボホショコロトソ 等（完整清單在 commit 說明）。
const BASE_COVER_IMAGES: Record<BaseCityId, string> = {
  tokyo: '/covers/pool-tokyo.webp',
  kansai: '/covers/pool-kansai.webp',
  busan: '/covers/pool-busan.webp',
  seoul: '/covers/pool-seoul.webp',
  okinawa: '/covers/pool-okinawa.webp',
  shikoku: '/covers/pool-shikoku.webp',
  jeju: '/covers/pool-jeju.webp',
  hokkaido: '/covers/pool-hokkaido.webp'
}
// 多城市組合用第一個城市的封面
export const CITY_COVER_IMAGES: Record<CityId, string> = withCombos(BASE_COVER_IMAGES, (first) => first)

export function getCityCover(cityId: CityId): string {
  return CITY_COVER_IMAGES[cityId] || CITY_COVER_IMAGES.tokyo
}

// 自訂目的地不能只看 cityId：舊資料常把 cityId 留在預設值（例如紐西蘭
// 行程仍是 busan），只用 cityId 會把紐西蘭卡片套成釜山甘川洞。
// 先依目的地／標題文字找封面；找不到就用品牌色佔位圖，不拿別的城市充數。
const DESTINATION_COVERS: [RegExp, string, string][] = [
  [/紐西蘭|纽西兰|new\s*zealand|queenstown|皇后鎮|christchurch|基督城|wellington|威靈頓|tekapo|蒂卡波/i,
    '/covers/pool-hobbiton-waitomo.webp', '紐西蘭'],
  [/北海道|札幌|函館|小樽|旭川|富良野|美瑛|登別|洞爺|hokkaido|sapporo|hakodate|otaru/i, CITY_COVER_IMAGES.hokkaido, '北海道'],
  [/濟州|jeju/i, CITY_COVER_IMAGES.jeju, '濟州島'],
  [/釜山|busan/i, CITY_COVER_IMAGES.busan, '釜山'],
  [/首爾|seoul/i, CITY_COVER_IMAGES.seoul, '首爾'],
  [/沖繩|okinawa/i, CITY_COVER_IMAGES.okinawa, '沖繩'],
  [/四國|高松|松山|道後|shikoku/i, CITY_COVER_IMAGES.shikoku, '四國'],
  // 推薦池城市各自的封面（2026-12-28 換近年明亮實景，本地 WebP；沒補的走品牌色佔位）
  [/名古屋|犬山|nagoya|inuyama/i,
    '/covers/pool-nagoya.webp', '名古屋'],
  [/橫濱|yokohama/i,
    '/covers/pool-yokohama.webp', '橫濱'],
  [/岡山|倉敷|廣島|宮島|尾道|福山|okayama|kurashiki|hiroshima|miyajima|onomichi|fukuyama/i,
    '/covers/pool-okayama.webp', '岡山・倉敷'],
  [/銀山溫泉|ginzan/i,
    '/covers/pool-ginzan.webp', '銀山溫泉'],
  [/別府|由布院|beppu|yufuin/i,
    '/covers/pool-beppu-yufuin.webp', '別府・由布院'],
  [/鹿兒島|櫻島|kagoshima|sakurajima/i,
    '/covers/pool-kagoshima.webp', '鹿兒島'],
  [/熊本|kumamoto/i,
    '/covers/pool-kumamoto.webp', '熊本'],
  [/長崎|nagasaki/i,
    '/covers/pool-nagasaki.webp', '長崎'],
  [/佐世保|sasebo/i,
    '/covers/pool-sasebo.webp', '佐世保'],
  [/奧克蘭|auckland/i,
    '/covers/pool-auckland.webp', '奧克蘭'],
  [/羅托魯瓦|rotorua/i,
    '/covers/pool-rotorua.webp', '羅托魯瓦'],
  [/哈比村|懷托摩|hobbiton|waitomo/i,
    '/covers/pool-hobbiton-waitomo.webp', '哈比村・懷托摩'],
  [/北九州|門司港|小倉|kitakyushu|mojiko|kokura/i,
    '/covers/pool-kitakyushu.webp', '北九州'],
  [/春日部|kasukabe/i,
    '/covers/pool-kasukabe.webp', '春日部'],
  [/福岡|博多|fukuoka|hakata/i,
    '/covers/pool-fukuoka.webp', '福岡'],
  [/九州|kyushu/i,
    '/covers/pool-fukuoka.webp', '北九州'],
  [/京都|大阪|神戶|京阪神|關西|kyoto|osaka|kobe|kansai/i, CITY_COVER_IMAGES.kansai, '京阪神'],
  [/東京|tokyo/i, CITY_COVER_IMAGES.tokyo, '東京'],
  [/台灣|台北|台中|台南|高雄|澎湖|宜蘭|台東|花蓮|墾丁|taiwan|taipei/i,
    'https://commons.wikimedia.org/wiki/Special:FilePath/Taipei_101_from_Xiangshan.jpg?width=1200', '台灣']
]

// 圖片載入失敗或目的地沒有對應封面時的最後備援：
// 品牌色漸層＋目的地字，不留破圖，也不誤用其他城市的照片。
export function coverPlaceholder(label: string): string {
  const cleaned = (label || '').replace(/^\d{4}\s*/, '').replace(/^\d{1,2}\s*月\s*/, '')
  const short = inferDestinationLabel(cleaned) || cleaned.split(/[（(・、,，\s]/).find((w) => w && !/^\d+$/.test(w)) || '直直走'
  const text = short.slice(0, 10)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='500'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#1E3240'/><stop offset='1' stop-color='#4A6B5D'/></linearGradient></defs><rect width='800' height='500' fill='url(#g)'/><text x='50%' y='52%' font-size='${Math.max(34, Math.min(64, Math.floor(620 / Math.max(4, text.length))))}' fill='#F4F7F9' text-anchor='middle' font-family='sans-serif' font-weight='700'>${text}</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

// 依文字中「最早出現」的地名判斷：呼叫端把標題放前面時，
// 本機舊資料 destination 還留著預設「釜山」、標題卻是紐西蘭，
// 標題的地名會先出現而勝出，不會再套錯封面／標籤。
function earliestCoverHit(text: string) {
  let best: { index: number; cover: string; label: string } | null = null
  for (const [re, cover, label] of DESTINATION_COVERS) {
    const m = re.exec(text)
    if (m && (!best || m.index < best.index)) best = { index: m.index, cover, label }
  }
  return best
}

export function inferDestinationLabel(text: string): string | null {
  return earliestCoverHit((text || '').trim())?.label ?? null
}

export function getDestinationCover(label: string, cityId?: CityId): string {
  const text = (label || '').trim()
  const hit = earliestCoverHit(text)
  if (hit) return hit.cover
  if (!text && cityId) return getCityCover(cityId)
  return coverPlaceholder(text || '直直走')
}

/**
 * 分享預覽（og:image）專用：一定要是 https 實景圖，爬蟲抓不到
 * coverPlaceholder 的 data URI SVG。沒設 og:image 時 Threads／Google
 * 會自己亂抓頁面上的圖（logo、第一張小圖），預覽看起來就很怪，
 * 所以每個可分享頁都要給一張。京阪神用伏見稻荷千本鳥居當代表圖
 * （與京阪神 5 天攻略封面同一張，已在線上用），寬度拉到 OG 建議的 1200。
 */
export const DEFAULT_OG_IMAGE =
  'https://commons.wikimedia.org/wiki/Special:FilePath/Fushimi_Inari_Taisha_Senbon_Torii.jpg?width=1200'

export function getOgCoverImage(label: string, slug?: string): string {
  if (slug === 'kansai') return DEFAULT_OG_IMAGE
  const cover = getDestinationCover(label)
  if (cover.startsWith('/covers/')) return `https://tripfly.pages.dev${cover}`
  if (!cover.startsWith('https://')) return DEFAULT_OG_IMAGE
  return cover.replace('w=900', 'w=1200')
}
