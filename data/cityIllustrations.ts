// 城市 Q 版插畫（站方用 AI 生成、去背，2026-12-28 裁好，圖上不放字；收據上的亂碼已塗掉）。
// 建立行程問答的目的地卡、首頁懶人包城市卡、攻略列表共用這一份。之後新增城市還沒有圖時先不列，
// 卡片會只放城市名（不混用其他畫風），補圖後在這裡加一行即可。
import type { CityId } from '~/types/travel'

export const CITY_ILLUSTRATIONS: Partial<Record<CityId, string>> = {
  busan: '/illustrations/cities/busan.webp',
  seoul: '/illustrations/cities/seoul.webp',
  kansai: '/illustrations/cities/kansai.webp',
  tokyo: '/illustrations/cities/tokyo.webp',
  okinawa: '/illustrations/cities/okinawa.webp',
  shikoku: '/illustrations/cities/shikoku.webp',
  jeju: '/illustrations/cities/jeju.webp',
  hokkaido: '/illustrations/cities/hokkaido.webp'
}

/** /guides 懶人包列表卡片：無主角滿版全景（地標＋該城市交通工具），圖上不放字 */
export const GUIDE_COVER_ILLUSTRATIONS: Partial<Record<CityId, string>> = {
  busan: '/illustrations/guides/busan.webp',
  seoul: '/illustrations/guides/seoul.webp',
  kansai: '/illustrations/guides/kansai.webp',
  tokyo: '/illustrations/guides/tokyo.webp',
  okinawa: '/illustrations/guides/okinawa.webp',
  shikoku: '/illustrations/guides/shikoku.webp'
}

/** /pool 專屬城市插畫（2026-12-30 使用者核准）：單一主地標＋食物融入場景，
 *  一看就知道地區；總覽城市卡與首頁城市小卡共用，不與 guides 交通圖共用。
 *  key 是 pool slug（與 public/covers/pool-<slug>.webp 同名，og:image 仍用實景照）。 */
export const POOL_CITY_ILLUSTRATIONS: Record<string, string> = {
  tokyo: '/illustrations/pool/tokyo.webp',
  seoul: '/illustrations/pool/seoul.webp',
  kansai: '/illustrations/pool/kansai.webp',
  hokkaido: '/illustrations/pool/hokkaido.webp',
  shikoku: '/illustrations/pool/shikoku.webp',
  okinawa: '/illustrations/pool/okinawa.webp',
  busan: '/illustrations/pool/busan.webp',
  fukuoka: '/illustrations/pool/fukuoka.webp',
  okayama: '/illustrations/pool/okayama.webp',
  nagoya: '/illustrations/pool/nagoya.webp',
  jeju: '/illustrations/pool/jeju.webp',
  yokohama: '/illustrations/pool/yokohama.webp',
  'beppu-yufuin': '/illustrations/pool/beppu-yufuin.webp',
  nagasaki: '/illustrations/pool/nagasaki.webp',
  sasebo: '/illustrations/pool/sasebo.webp',
  kasukabe: '/illustrations/pool/kasukabe.webp',
  kumamoto: '/illustrations/pool/kumamoto.webp',
  kitakyushu: '/illustrations/pool/kitakyushu.webp',
  'hobbiton-waitomo': '/illustrations/pool/hobbiton-waitomo.webp',
  auckland: '/illustrations/pool/auckland.webp',
  rotorua: '/illustrations/pool/rotorua.webp',
  kagoshima: '/illustrations/pool/kagoshima.webp',
  ginzan: '/illustrations/pool/ginzan.webp'
}

/** /pool 內頁精選卡無實景照時的料理類別橫幅（同城市圖畫風，無主角無文字）。
 *  key 對應 utils/poolBrowse 的 PoolSubKind，外加 spot（景點）。 */
export const POOL_FOOD_ILLUSTRATIONS: Record<string, string> = {
  bbq: '/illustrations/pool-food/bbq.webp',
  noodle: '/illustrations/pool-food/noodle.webp',
  soup: '/illustrations/pool-food/soup.webp',
  seafood: '/illustrations/pool-food/seafood.webp',
  cafe: '/illustrations/pool-food/cafe.webp',
  dessert: '/illustrations/pool-food/dessert.webp',
  bakery: '/illustrations/pool-food/bakery.webp',
  spot: '/illustrations/pool-food/spot.webp'
}

/** 「其他國家」用地球儀＋護照圖（護照上原本拼錯的英文已塗掉） */
export const OTHER_DESTINATION_ILLUSTRATION = '/illustrations/home/globe.webp'
