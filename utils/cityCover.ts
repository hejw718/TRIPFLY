import type { CityId } from '~/types/travel'

// 各城市精選旅遊氛圍封面圖（Unsplash 高畫質實景），首頁與行程攻略列表共用
export const CITY_COVER_IMAGES: Record<CityId, string> = {
  tokyo: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=900&q=80',
  kansai: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=900&q=80',
  busan: 'https://commons.wikimedia.org/wiki/Special:FilePath/Gamcheon_Culture_Village.jpg?width=1200',
  seoul: 'https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=900&q=80',
  okinawa: 'https://images.unsplash.com/photo-1590523741831-ab7e8b8f9c7f?auto=format&fit=crop&w=900&q=80',
  shikoku: 'https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=900&q=80'
}

export function getCityCover(cityId: CityId): string {
  return CITY_COVER_IMAGES[cityId] || CITY_COVER_IMAGES.tokyo
}
