// 首頁「機場與交通票券懶人包」的城市插畫入口用：只放連結要的三個欄位（label 是卡片上的短名），
// 不把整份 CITY_GUIDES（data/guides.ts，內文很長）拉進首頁的程式包。
// 跟 CITY_GUIDES 對不上會被 tests/unit/guideLinks.test.ts 抓到。
import type { CityId } from '~/types/travel'

export const CITY_GUIDE_LINKS: ReadonlyArray<{ citySlug: string; cityId: CityId; label: string }> = [
  { citySlug: 'busan', cityId: 'busan', label: '釜山' },
  { citySlug: 'seoul', cityId: 'seoul', label: '首爾' },
  { citySlug: 'osaka-kyoto', cityId: 'kansai', label: '京阪神' },
  { citySlug: 'tokyo', cityId: 'tokyo', label: '東京' },
  { citySlug: 'okinawa', cityId: 'okinawa', label: '沖繩' },
  { citySlug: 'shikoku', cityId: 'shikoku', label: '四國' }
]
