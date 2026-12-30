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

/** 「其他國家」用地球儀＋護照圖（護照上原本拼錯的英文已塗掉） */
export const OTHER_DESTINATION_ILLUSTRATION = '/illustrations/home/globe.webp'
