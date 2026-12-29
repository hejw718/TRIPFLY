/**
 * 貼紙手帳風格的站卡貼圖：依站點名稱／分類／標籤關鍵字配 public/illustrations/stickers/ 的 AI 貼圖。
 * 配不到回 null（不顯示、不破圖）；順序由具體到泛用，先命中的算。
 */
import { isPlaceAreaName } from '~/utils/placeAreaName'

/** 已換成新版 Q 版粗圓線條插畫的貼紙，帶 ?v=2 避開瀏覽器／CDN 舊圖快取 */
const V2_STICKERS = new Set([
  'airplane',
  'hotel',
  'train',
  'bus',
  'taxi',
  'suitcase',
  'theme-park',
  'castle',
  'aquarium',
  'cable-car',
  'torii',
  'onsen',
  'spa',
  'beach',
  'night-city',
  'shopping',
  'gift-shop',
  'camera',
  'coffee',
  'ramen',
  'sushi',
  'yakiniku',
  'bakery',
  'ice-cream',
  'pork-soup',
  'cold-noodle',
  'market',
  'bubble-tea',
  'fried-chicken',
  'katsu',
  'pancake',
  'matcha'
])

function stickerPath(name: string): string {
  return `/illustrations/stickers/${name}.webp${V2_STICKERS.has(name) ? '?v=2' : ''}`
}

const RULES: Array<[string, RegExp]> = [
  ['airplane', /機場|空港|airport/i],
  ['theme-park', /樂天世界|環球影城|迪士尼|主題樂園|遊樂園|樂園|摩天輪|lotter? ?world|universal|disney/i],
  ['castle', /城堡|天守|姬路城|大阪城|熊本城|松山城|首里城/],
  ['aquarium', /水族館|海洋館|aquarium/i],
  ['cable-car', /纜車|空中纜車|ropeway|cable ?car/i],
  ['torii', /神社|鳥居|神宮|大社/],
  ['onsen', /溫泉|湯屋|足湯|onsen/i],
  ['spa', /汗蒸|桑拿|三溫暖|spa|찜질/i],
  ['beach', /海灘|沙灘|海水浴場|海邊|beach/i],
  ['night-city', /夜景|展望台|觀景台|塔$|skytree|晴空塔|東京鐵塔|南山塔/i],
  // 具體料理排在市場之前：「壽司大（豐洲市場）」應配壽司，不是市場攤位；
  // 甜點小吃排在海鮮之前：「丸燒章魚仙貝」應配點心，不是壽司
  ['pancake', /糖餅|綠豆煎餅|煎餅|蔥餅|海鮮煎餅|호떡|빈대떡|鬆餅/i],
  ['matcha', /抹茶|茶寮|聖代|白玉|蕨餅|和菓子|大福|麻糬|紅豆/i],
  ['bakery', /麵包|烘焙|可頌|吐司|貝果|bagel|pie|蛋糕|糯米糕|仙貝|餅乾|泡芙|布丁|鯛魚燒|可麗餅|甜點|bakery|パン/i],
  ['ice-cream', /冰淇淋|霜淇淋|雪糕|gelato|優格|oat|ice ?cream/i],
  ['bubble-tea', /珍珠奶茶|手搖|奶茶|bubble ?tea/i],
  ['coffee', /咖啡|cafe|coffee|喫茶|烘焙行宮/i],
  ['pork-soup', /豬肉湯飯|湯飯|雪濃湯|牛肉湯|蔘雞湯|一隻雞|馬鈴薯湯|辣雞湯|釜飯|關東煮|麵疙瘩|돼지국밥|국밥/],
  ['cold-noodle', /冷麵|냉면|밀면|蕎麥|そば|烏龍|うどん/],
  ['ramen', /拉麵|ラーメン|ramen|刀削麵|炸醬麵|麵線|餃子|湯麵|拌麵/i],
  ['sushi', /壽司|寿司|sushi|刺身|生魚片|醬蟹|烤貝|章魚|鰻魚|海鮮/],
  ['fried-chicken', /炸雞|치킨|辣雞腳/],
  ['katsu', /炸豬排|炸牛排|豬排|とんかつ|かつ|katsu/i],
  ['yakiniku', /燒肉|焼肉|烤肉|烤腸|牛腸|곱창|막창|壽喜燒|すき焼き|排骨|豬腳|菜包肉|白切肉|炭烤|辣炒雞排|里脊|黑豚/],
  ['market', /市場|夜市|屋台|攤販/],
  ['shopping', /商圈|商店街|地下街|百貨|購物|outlet|免稅|唐吉訶德|donki/i],
  ['gift-shop', /伴手禮|紀念品|禮品|雜貨/],
  ['train', /車站|地鐵|電車|火車|輕軌|站前/],
  ['bus', /巴士|公車|客運/],
  ['taxi', /計程車|taxi/i],
  ['hotel', /飯店|酒店|旅館|民宿|住宿|hotel|inn/i],
  ['laser-tag', /雷射|laser|射擊|電玩|遊戲場|arcade/i],
  ['camera', /拍照|攝影|打卡牆/],
  ['christmas-tree', /聖誕|christmas/i],
  ['penguin', /企鵝|penguin/i],
  ['snowman', /雪人|滑雪|雪場|ski/i],
  ['suitcase', /行李|寄放|置物櫃/],
  ['map', /遊客中心|觀光案內|資訊中心/],
  ['umbrella', /雨天|室內景點/]
]

export function stopStickerUrl(stop: {
  displayName: string
  isAirport?: boolean
  isHotel?: boolean
  place?: { name?: string; category?: string; tags?: string[]; summary?: string }
}): string | null {
  if (stop.isAirport) return stickerPath('airplane')
  if (stop.isHotel) return stickerPath('hotel')
  // 先看站名與分類，tags 只當補充：tags 是情境描述不是本業，
  // 星空圖書館 tags 有「咖啡」就配咖啡杯、海灘 tags 有「咖啡廳」也一樣，
  // 是 2026-12-27 全站盤點抓到的錯配。泛用情境標籤（雨天室內、伴手禮、
  // 購物、拍照）不從 tags 觸發；咖啡只給真的賣咖啡的店（餐廳／美食商圈／
  // 景點類的小店），街區、圖書館、公園這種「一區」不算。
  const nameText = [stop.displayName, stop.place?.name || '', stop.place?.category || ''].join(' ')
  for (const [name, re] of RULES) {
    if (re.test(nameText)) return stickerPath(name)
  }
  const TAG_SKIP = new Set(['umbrella', 'gift-shop', 'camera', 'shopping'])
  const isAreaName = isPlaceAreaName(nameText)
  const tagText = (stop.place?.tags || []).join(' ')
  for (const [name, re] of RULES) {
    if (TAG_SKIP.has(name)) continue
    if (name === 'coffee' && (isAreaName || !['知名餐廳', '美食商圈', '景點'].includes(stop.place?.category || ''))) continue
    if (re.test(tagText)) return stickerPath(name)
  }
  // 餐廳類配不到種類就用市場攤位當泛用美食貼圖；其他配不到不顯示
  if (stop.place?.category === '知名餐廳') return stickerPath('market')
  return null
}
