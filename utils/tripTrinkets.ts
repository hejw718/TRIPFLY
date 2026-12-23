// 「小物標本 Bento」風格的 2×2 小物格：從這趟（或這一天）的站點挑四樣代表物，不寫死任何城市。
//   #01 美食：第一個有餐別的站
//   #02 交通：用到的交通套票名；沒有就看主要交通方式（自駕畫車鑰匙，其餘畫票卡）
//   #03 景點：第一個非用餐／住宿／機場的站
//   #04 拍照：剩下的景點裡停留最久的
import type { TripExportDay, TripExportStop } from '~/utils/tripExportModel'

export type TrinketKind = 'food' | 'ticket' | 'car' | 'sight' | 'camera'

export interface Trinket {
  kind: TrinketKind
  label: string
}

/** 小物對應的插圖（ThemeSticker 的 name） */
export const TRINKET_STICKER = {
  food: 'bowl',
  ticket: 'ticket',
  car: 'car',
  sight: 'landmark',
  camera: 'camera'
} as const satisfies Record<TrinketKind, string>

const MAX_LABEL = 10

/** 站名去掉括號裡的分店／原文，太長截斷 */
export function shortTrinketLabel(name: string): string {
  const base = name.replace(/[（(][^）)]*[）)]/g, '').trim() || name.trim()
  return base.length > MAX_LABEL ? `${base.slice(0, MAX_LABEL - 1)}…` : base
}

function isSightStop(stop: TripExportStop): boolean {
  return !stop.mealLabel && !stop.isHotel && !stop.isPlaceholderHotel && !stop.isAirport
}

export function pickTripTrinkets(days: TripExportDay[], transportModeLabel: string): Trinket[] {
  const stops = days.flatMap((d) => d.exportStops)

  const food = stops.find((s) => s.mealLabel && !s.isAirport)
  const pass = stops.find((s) => s.segmentPass)?.segmentPass
  const isCar = transportModeLabel.includes('自駕')
  const sights = stops.filter(isSightStop)
  const sight = sights[0]
  const photo = sights
    .slice(1)
    .reduce<TripExportStop | undefined>((best, s) => (!best || s.stayMinutes > best.stayMinutes ? s : best), undefined)

  return [
    { kind: 'food', label: food ? shortTrinketLabel(food.displayName) : '在地美食' },
    pass
      ? { kind: 'ticket', label: shortTrinketLabel(pass.name.split('（')[0] || pass.name) }
      : isCar
        ? { kind: 'car', label: '租車自駕' }
        : { kind: 'ticket', label: '交通票卡' },
    { kind: 'sight', label: sight ? shortTrinketLabel(sight.displayName) : '城市散步' },
    { kind: 'camera', label: photo ? shortTrinketLabel(photo.displayName) : '拍照留念' }
  ]
}
