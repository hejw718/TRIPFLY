import type { Place } from "~/types/travel";

export interface SampleCityHotel {
  /** 只拿座標與城市做住宿佔位卡，不是完整地點（沒有費用、標籤） */
  place: Omit<Place, "cityName" | "country" | "estimatedCostTwd" | "tags"> &
    Partial<Pick<Place, "cityName" | "country">>;
  areaNote: string;
}

/**
 * 各城市真實存在的交通樞紐飯店（供公開行程展示與新建行程草稿預設代入）
 */
export const SAMPLE_CITY_HOTELS: Record<string, SampleCityHotel> = {
  busan: {
    place: {
      id: "hotel-sample-busan-lotte",
      cityId: "busan",
      name: "釜山樂天飯店（Lotte Hotel Busan）",
      category: "住宿區域",
      lat: 35.1568,
      lng: 129.0558,
      stayMinutes: 30,
      openHours: "15:00 入住 / 11:00 退房",
      summary: "西面站 7 號出口步行 3 分鐘，地鐵 1・2 號線交會，往返海雲台與甘川洞都免轉車。",
    },
    areaNote: "西面站步行 3 分・1・2 號線交會，往返東西釜山最省時",
  },
  seoul: {
    place: {
      id: "hotel-sample-seoul-solaria",
      cityId: "seoul",
      name: "明洞索拉利亞西鐵飯店（Solaria Nishitetsu Hotel）",
      category: "住宿區域",
      lat: 37.5622,
      lng: 126.9852,
      stayMinutes: 30,
      openHours: "15:00 入住 / 12:00 退房",
      summary: "明洞站 8 號出口步行 3 分鐘，樓下就是商圈與機場巴士站。",
    },
    areaNote: "明洞站步行 3 分・逛街換錢與搭機場巴士都方便",
  },
  kansai: {
    place: {
      id: "hotel-sample-kansai-namba",
      cityId: "kansai",
      name: "難波東方飯店（Namba Oriental Hotel）",
      category: "住宿區域",
      lat: 34.6656,
      lng: 135.5034,
      stayMinutes: 30,
      openHours: "15:00 入住 / 11:00 退房",
      summary: "南海難波站步行 3 分鐘，關西機場 Rapi:t 直達，去道頓堀、黑門市場與京都都很順。",
    },
    areaNote: "南海難波站步行 3 分・免換飯店玩遍京阪神",
  },
  tokyo: {
    place: {
      id: "hotel-sample-tokyo-ueno",
      cityId: "tokyo",
      name: "上野三井花園飯店（Mitsui Garden Hotel Ueno）",
      category: "住宿區域",
      lat: 35.7124,
      lng: 139.7785,
      stayMinutes: 30,
      openHours: "15:00 入住 / 11:00 退房",
      summary: "JR 上野站淺草口步行 2 分鐘，京成 Skyliner 41 分直達成田機場。",
    },
    areaNote: "上野站步行 2 分・Skyliner 直達機場、銀座線去淺草澀谷免轉車",
  },
  okinawa: {
    place: {
      id: "hotel-sample-okinawa-gracery",
      cityId: "okinawa",
      name: "那霸格拉斯麗飯店（Hotel Gracery Naha）",
      category: "住宿區域",
      lat: 26.2148,
      lng: 127.6808,
      stayMinutes: 30,
      openHours: "14:00 入住 / 11:00 退房",
      summary: "國際通正門口、單軌縣廳前站步行 5 分鐘，搭單軌 15 分就到那霸機場。",
    },
    areaNote: "國際通正門口・縣廳前站步行 5 分，逛街與搭機都順路",
  },
  shikoku: {
    place: {
      id: "hotel-sample-shikoku-clement",
      cityId: "shikoku",
      name: "JR 高松克雷緬特飯店（JR Hotel Clement Takamatsu）",
      category: "住宿區域",
      lat: 34.3516,
      lng: 134.0485,
      stayMinutes: 30,
      openHours: "14:00 入住 / 12:00 退房",
      summary: "JR 高松站步行 1 分鐘、對面就是高松港渡輪碼頭，跳島直島小豆島零銜接。",
    },
    areaNote: "JR 高松站步行 1 分・對面即高松港，跳島與搭 JR 最省力",
  },
  hokkaido: {
    place: {
      id: "hotel-sample-hokkaido-jr-tower",
      cityId: "hokkaido",
      name: "JR 札幌日航飯店（JR Tower Hotel Nikko Sapporo）",
      category: "住宿區域",
      lat: 43.0686,
      lng: 141.3507,
      stayMinutes: 30,
      openHours: "15:00 入住 / 11:00 退房",
      summary: "就在 JR 札幌站裡面，機場快速列車與往小樽、旭川、函館的特急都在同一棟樓下出發。",
    },
    areaNote: "JR 札幌站裡面・機場與跨城特急都從這裡出發",
  },
  jeju: {
    place: {
      id: "hotel-sample-jeju-maison-glad",
      cityId: "jeju",
      name: "濟州梅生格萊德飯店（Maison Glad Jeju）",
      category: "住宿區域",
      lat: 33.4858,
      lng: 126.4874,
      stayMinutes: 30,
      openHours: "15:00 入住 / 11:00 退房",
      summary: "濟州市蓮洞商圈，離機場開車約 10 分鐘，周邊餐廳與免稅店集中。",
    },
    areaNote: "蓮洞商圈・離機場近，第一晚與最後一晚最方便",
  },
};

/** 各城市主要交通樞紐（佔位住宿的出發錨點名稱） */
export const CITY_HUB_NAMES: Record<string, string> = {
  busan: "西面站",
  seoul: "明洞站",
  kansai: "難波站",
  tokyo: "上野站",
  okinawa: "縣廳前站",
  shikoku: "高松站",
  jeju: "濟州市中心",
  hokkaido: "札幌站",
};

export function isPlaceholderHotelId(id: string | undefined | null): boolean {
  return !!id && id.startsWith("hotel-placeholder-");
}

/**
 * 未填住宿佔位卡的唯一判斷：id 前綴或名稱格式任一成立。
 * 佔位卡被拆成單站複本後 id 會變（stop-xxx），只看 id 會漏判，
 * 站數／匯出／手冊一律用這個，不要各寫一套。
 */
export function isPlaceholderHotelPlace(
  place?: { id?: string; name?: string } | null
): boolean {
  if (!place) return false;
  return (
    isPlaceholderHotelId(place.id) ||
    /^住宿（暫以.+出發）$/.test((place.name || "").trim())
  );
}

/**
 * 未填住宿時的佔位卡：座標用交通樞紐（順路計算正常），
 * 但不顯示真實飯店名稱，避免誤以為已訂房。
 */
export function buildPlaceholderHotel(cityId: string, fallback?: { lat: number; lng: number }): Place | null {
  const sample = SAMPLE_CITY_HOTELS[cityId]?.place;
  const lat = sample?.lat ?? fallback?.lat;
  const lng = sample?.lng ?? fallback?.lng;
  if (lat == null || lng == null) return null;
  const hub = CITY_HUB_NAMES[cityId];
  return {
    id: `hotel-placeholder-${cityId}`,
    cityId: (sample?.cityId || cityId) as Place["cityId"],
    cityName: sample?.cityName || "",
    country: sample?.country || "",
    name: hub ? `住宿（暫以${hub}出發）` : "住宿（暫以市中心出發）",
    // 佔位住宿座標就在樞紐站旁：交通段上下車站以樞紐站為準，
    // 不要住宿出發的第一段只剩「下車站」、沒寫哪裡上車（濟州市中心不是車站，不填）
    ...(hub?.endsWith("站") ? { nearestStation: hub } : {}),
    category: "住宿區域",
    lat,
    lng,
    stayMinutes: 30,
    openHours: "",
    summary: "點此填入你的飯店，路線與時間會更準",
    estimatedCostTwd: 0,
    tags: ["住宿"],
  };
}
