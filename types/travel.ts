// 旅遊排程與搜尋引擎內容飛輪核心資料型別定義

import type { AffiliateProvider } from '~/config/affiliates'

// A-B 是多城市組合（data/cityCombos.ts）：A 進 B 出
export type CityId = 'busan' | 'seoul' | 'kansai' | 'tokyo' | 'shikoku' | 'okinawa' | 'jeju' | 'hokkaido'
  | 'seoul-busan' | 'busan-seoul' | 'tokyo-kansai' | 'kansai-tokyo' | 'kansai-shikoku' | 'shikoku-kansai'

// 景點分類白名單：不要再發明「購物」「逛街」「親子景點」這類近義分類（親子、購物用標籤表達）
export const PLACE_CATEGORIES = ['景點', '交通樞紐', '美食商圈', '海景散步', '住宿區域', '文化古蹟', '知名餐廳', '自然景觀', '文化體驗'] as const
export type PlaceCategory = (typeof PLACE_CATEGORIES)[number]

export type TravelPreference = 'sightseeing' | 'balanced' | 'shopping'

export interface AffiliateOffer {
  id: string
  provider: AffiliateProvider
  badge: string
  title: string
  subtitle: string
  priceText: string
  ctaLabel: string
  url: string
}

export interface Place {
  id: string
  name: string
  cityId: CityId
  cityName: string
  country: string
  category: PlaceCategory
  lat: number
  lng: number
  stayMinutes: number
  openHours: string
  summary: string
  /** 現場注意事項（換票、預約、避開時段等實測提醒） */
  tips?: string
  bookingUrl?: string
  estimatedCostTwd: number
  tags: string[]
  /** 當地語言名稱（給司機看／貼地圖 App 用），查證過才填 */
  localName?: string
  /** 當地語言地址，查證過才填，查不到留空不編造 */
  localAddress?: string
  /** 營業時間查證日期 YYYY-MM-DD；不知查證日不填、不假裝 */
  checkedAt?: string
  /** AI 整理、未查證的站點（自訂城市 AI 池），與內建查證資料區分 */
  aiUnverified?: boolean
  /** 使用者貼的 Google Maps 連結（補營業時間／重新定位用） */
  mapsUrl?: string
  googlePlaceId?: string
  affiliate?: AffiliateOffer
  /**
   * 機場站專用：到市中心的常見交通門到門分鐘（目的地資料，例如名古屋名鐵 μ-SKY 約 50 分）。
   * 有填時大眾運輸估算用它，不用距離公式（機場快線比一般市區交通快很多）。
   */
  cityTransferMinutes?: number
  cityTransferLabel?: string
  /** 最近車站（含線路，如「澀谷站（JR 山手線）」），查證過才填，查不到留空不猜 */
  nearestStation?: string
  /** 只在特定月份開放（琉璃光院春夏秋特別拝観這類）；自動排避開閉院月份，口袋指定仍排、靠 tips 警告查日期 */
  openMonths?: number[]
  /** 適合的時段：morning（朝市，中午前收）、evening（夜景，天黑後才值得上山）；沒填＝什麼時段都行，見 utils/timeSlot.ts */
  bestTime?: 'morning' | 'evening'
  /**
   * 開門前幾分鐘就該到：排隊、領整理券、搶位。存「比開門早幾分」而不是絕對時間，
   * 因為開門時間會隨季節變（旭山動物園夏 09:30／冬 10:30），偏移才跟得上。
   * 只在早到能換到具體好處時才填；「賣完為止」是「當天早點去」，不是這個欄位。
   * 預約制／時段制（teamLab、展望台）早到沒用，留空。
   */
  arriveEarlyMin?: number
}

export interface ItineraryStop {
  placeId: string
  startTime: string
  note: string
  insiderTip?: string
  /** 需提前預約站點的官方預約連結（已知官網才填，不放整理文章） */
  officialBookingUrl?: string
  officialBookingLabel?: string
  transportHint?: string
  /** 旅人投稿快照：實際站名（自訂站不在內建地點庫也要原樣保留） */
  name?: string
  endTime?: string
  stayMinutes?: number
  category?: string
  openHours?: string
  /** 餐別標籤（早餐／午餐／下午茶／晚餐／宵夜），發布快照存入；舊快照無此欄位時公開頁自行推導 */
  mealLabel?: string | null // null = 作者手動選「無」，公開頁不要再推導
  /** 到下一站的實際交通段（方式／分鐘／空檔／用的套票），照作者排程 */
  transportToNext?: {
    mode: 'transit' | 'walk' | 'taxi' | 'car'
    modeLabel: string
    minutes: number
    gapMinutes: number
    /** 作者在規劃器為這段標記的套票 ID；沒標就是單程票 */
    passId?: string
  }
}

export interface ItineraryDay {
  dayNumber: number
  title: string
  summary: string
  /** 作者沒填預算就不顯示，絕不自動編數字 */
  estimatedTransportTwd?: number
  estimatedFoodTicketTwd?: number
  stayHotel?: {
    name: string
    areaNote: string
  }
  stops: ItineraryStop[]
}

export interface FaqItem {
  question: string
  answer: string
}

export type ItineraryPassKind =
  | 'transport-pass'
  | 'attraction-pass'
  | 'single-ticket'
  | 'rental-car'
  | 'airport-transfer'

/** 路段實際搭乘的營運商；票券試算只認白名單內的營運商，不跨公司混算 */
export type TransportOperator =
  | 'JR_KYUSHU'
  | 'JR_WEST_SHINKANSEN'
  | 'JR_WEST'
  | 'JR_EAST'
  | 'JR_HOKKAIDO'
  | 'JR_SHIKOKU'
  | 'JR'
  | 'FUKUOKA_SUBWAY'
  | 'NISHITETSU'
  | 'NAGASAKI_TRAM'
  | 'KUMAMOTO_TRAM'
  | 'HIGHWAY_BUS'
  | 'CITY_BUS'
  | 'SUBWAY'
  | 'PRIVATE_RAIL'
  | 'MONORAIL'
  | 'AIRPORT_RAIL'
  | 'RENTAL_CAR'
  | 'TAXI'
  | 'WALK'
  | 'UNKNOWN'

/** Step 4 分區：主力跨城（擇一）／單日補漏／必備行前工具 */
export type PassCategory = 'PRIMARY_PASS' | 'SUPPLEMENT_PASS' | 'ESSENTIAL'

export interface ItineraryPassItem {
  id: string
  name: string
  provider: AffiliateProvider
  tag: string
  useDays: string
  priceText: string
  reason: string
  url: string
  /** 票券類型；未填時依名稱推斷，文案與綁定方式依類型分流 */
  kind?: ItineraryPassKind
  /** 景點周遊券／單點門票精準涵蓋的站點，不以整天站點打包 */
  coveredPlaceIds?: string[]
  /** 交通票／租車精準涵蓋的路段，格式 Day:fromPlaceId->toPlaceId */
  coveredSegmentKeys?: string[]
  /** 試算用有效連續天數，對齊 priceText 起價對應的版本（例如 3 日券） */
  validDays?: number
  /** 試算用營運商白名單：只有這些營運商的路段能算進這張券 */
  validOperators?: TransportOperator[]
  /** 明確排除的路段 routeKey（例如 JR 九州券排除博多↔小倉山陽新幹線） */
  excludedRouteKeys?: string[]
  /** 互斥群組：同群組擇一購買（例如 KYUSHU_INTERCITY 的 JR 券 vs SUNQ） */
  mutualExclusionGroup?: string
  /** Step 4 分區分類；未填時依規則表推導 */
  category?: PassCategory
  extraProviders?: Array<{
    provider: AffiliateProvider
    url: string
  }>
}

// 同行成員（家庭角色）
export interface PartyMembers {
  adults: number
  seniors: number
  teens: number
  kids: number
  toddlers: number
}

export interface PublicItinerary {
  slug: string
  /** 舊 slug（重新公開時城市段更正過）：舊連結照樣打得開，canonical 指向新 slug */
  slugAliases?: string[]
  title: string
  seoTitle: string
  seoDescription: string
  cityId: CityId
  cityName: string
  country: string
  daysCount: number
  travelStyle: string
  heroGradient: string
  highlights: string[]
  totalBudgetTwd?: string
  transportMode: string
  updatedAt: string
  /** 旅人投稿公開刊登時間（ISO），刊登當下由 server 寫入；站方精選不填。 */
  publishedAt?: string
  visitedDate?: string
  authorName?: string
  /** 同行成員：旅人發布時存入；編輯行程未存時依標題推測顯示 */
  members?: PartyMembers
  authorBio?: string
  isCommunity?: boolean
  /**
   * 站方上稿：管理員從規劃器發布後在後台標記。作者可用「直直走小隊」這類站方名稱，
   * 說明（authorBio）與常見問題由後台填，重新發布會保留。只能由管理員 API 設定，投稿內容帶不進來。
   */
  editorial?: boolean
  /** 當地路線（一日遊、Pass 路線）：作者在規劃器選的，不排航班住宿；公開頁不顯示登機證、住宿、返程提示 */
  tripKind?: 'local'
  /** 票券路線（例如 Visit Busan Pass 24H／48H 怎麼排）：列表標「Pass 路線」並可篩選。只能由管理員 API 設定 */
  routeKind?: 'pass'
  /** 後台自訂封面（https 圖片網址）：列表卡片、攻略頁大圖與分享預覽圖都用它。只能由管理員 API 設定 */
  coverImageUrl?: string
  /** 投稿來源規劃器 id：重新投稿同一份行程時更新同一 slug，不產生重複篇 */
  sourcePlannerId?: string
  /** 發布者帳號 id（Google sub）：只有本人能更新／下架；公開 API 不外露此欄位 */
  ownerUserId?: string
  /** 管理員隱藏：不進公開列表與公開頁，資料保留可再顯示 */
  hidden?: boolean
  startDate?: string
  customDestination?: string
  /** 作者實際航班（有填才顯示，不拿示範航班充當） */
  flight?: FlightSchedule
  /** 投稿當下的地點快照（含自訂站），公開頁／地圖／複製都靠它解析 */
  customPlaces?: Place[]
  recommendedPasses: ItineraryPassItem[]
  days: ItineraryDay[]
  faqs: FaqItem[]
}

export interface TransportOption {
  name: string
  durationMinutes: number
  costText: string
  frequency: string
  bestFor: string
  affiliate?: AffiliateOffer
}

export interface PassComparison {
  name: string
  priceText: string
  coverage: string
  recommendedIf: string
  affiliateUrl: string
}

export interface CityGuide {
  citySlug: string
  cityId: CityId
  cityName: string
  country: string
  seoTitle: string
  seoDescription: string
  intro: string
  airportName: string
  airportRoutes: TransportOption[]
  /** 住宿／逛街區域簡介（選填，沒有就不顯示） */
  areas?: Array<{ name: string; note: string }>
  passes: PassComparison[]
  quickPairs: Array<{
    fromPlaceId: string
    toPlaceId: string
    recommendedLine: string
    minutes: number
    fareText: string
  }>
  faqs: FaqItem[]
}

export interface FlightSchedule {
  outboundFlightNo?: string // 去程航班編號（例如 "BR132"）
  returnFlightNo?: string // 回程航班編號（例如 "BR131"）
  arrivalTime: string // 去程當地落地時間（例如 "12:10"，當地時間）
  departureTime: string // 回程當地起飛時間（例如 "13:20"，當地時間）
  // 完整登機證細項（選填，未填時依城市自動帶入合理預設與時差）
  outboundAirline?: string
  outboundDepartTime?: string // 台灣出發時間（UTC+8）
  outboundFromCode?: string // 例如 "TPE"
  outboundFromName?: string // 例如 "台北桃園"
  outboundFromTerminal?: string // 例如 "T2"
  outboundToCode?: string // 例如 "KIX"
  outboundToName?: string // 例如 "大阪關西"
  outboundToTerminal?: string // 例如 "T1"
  returnAirline?: string
  returnArrivalTime?: string // 台灣抵達時間（UTC+8）
  returnFromCode?: string
  returnFromName?: string
  returnFromTerminal?: string
  returnToCode?: string
  returnToName?: string
  returnToTerminal?: string
  baggageNote?: string // 托運行李額度備註（例如 "去回程各 15kg"）
}

export interface CarRentalInfo {
  company: string // 租車公司（例如 "Toyota Rent a Car / OTS"）
  pickupLocation: string // 取車地點（例如 "那霸機場租車中心"）
  pickupTime: string // 取車時間（例如 "11:30"）
  returnTime: string // 還車時間（例如 "14:00"）
  note?: string // 車型或預約編號備註
}

export interface DayMeals {
  breakfast?: string
  lunch?: string
  dinner?: string
}

export interface PlaceTicketInfo {
  purchased: boolean // 是否已購票／已預約
  entryTime?: string // 入場／預約時段（例如 "16:30"）
  note?: string // 訂單編號或兌換備註（例如 "掃 QR 直接入場"）
  ticketUrl?: string // 購買／電子憑證網址（點擊直接開啟票券頁）
  priceLocal?: number // 選填：當地幣別已付金額（匯出 Excel 自動代入）
  movedFromDay?: number // 整天對調後原本在第幾天：還沒確認改好預約日期前，規劃器在這站提醒
}

export type StopMealTag = 'breakfast' | 'lunch' | 'tea' | 'dinner' | 'supper' | 'none'

export interface SegmentOverride {
  minutes?: number // 單獨覆寫此段移動分鐘數
  mode?: 'transit' | 'walk' | 'car' | 'taxi' // 單獨覆寫此段交通方式（地鐵大眾運輸 / 步行 / 計程車）
  bufferMinutes?: number // 此段移動後、下一站前的自由空檔／緩衝分鐘數（不計入停留時數）
  bufferLabel?: string // 空檔說明（選填，例如「自由空檔／等訂位」）
}

export interface PlannerDayData {
  dayNumber: number
  title: string
  startTime?: string // 當日自訂出發時間（HH:MM，精準到 1 分鐘）
  placeIds: string[]
  passIds?: string[]
  segmentPasses?: Record<number, string> // 標記第 idx 段移動（站點 idx → idx+1）使用的套票 ID
  segmentOverrides?: Record<number, SegmentOverride> // 覆寫第 idx → idx+1 段的交通方式、移動分鐘或空檔緩衝
  stayOverrides?: Record<number, number> // 覆寫第 idx 站的停留分鐘數
  stopStartOverrides?: Record<number, string> // 指定第 idx 站的開始時間（HH:MM），自動在站間產生留白空檔
  stopNameOverrides?: Record<number, string> // 覆寫第 idx 站的顯示名稱（將韓文／英文改為中文別名）
  stopNotes?: Record<number, string> // 第 idx 站的地點備註（地址、出口、午休、退稅提醒）
  stopMealOverrides?: Record<number, StopMealTag> // 手動覆寫或隱藏第 idx 站的餐別標籤
  tickets?: Record<number, PlaceTicketInfo> // 標記第 idx 站的已購票／預約與票券連結
  meals?: DayMeals // 每日早、午、晚餐規劃
  meetup?: DayMeetup // 每日集合時間＋地點（手冊顯示給旅伴，公開攻略不帶）
  transportMode?: 'transit' | 'car' | 'taxi' // 這天的主要移動方式（沒填跟整趟預設）
}

/** 每日集合：幾點在哪裡碰面（兩者至少填一個） */
export interface DayMeetup {
  time?: string // HH:MM（24 小時制）
  place?: string
}

export interface HotelStayItem {
  id: string
  place: Place
  checkInDay: number // 第幾天入住（1-based）
  checkOutDay: number // 第幾天退房（1-based）
  note?: string // 房型／訂房確認碼備註
}

/**
 * 內建目的地名單查不到時，由伺服器請 AI 查得的基本資料（時區／機場／國家／幣別）。
 * 存在行程裡，重新整理、換裝置、共編的人打開都不用再查；query 是當時查的目的地文字，
 * 目的地改掉後就不再套用。
 */
export interface DestinationLookup {
  query: string
  label: string
  country: string
  /** IANA 時區（已用 Intl 驗證過） */
  iana: string
  /** IATA 機場代碼；查不到為空字串 */
  airportCode: string
  airportName: string
  currencyCode?: string
  currencyLabel?: string
  /** 1 單位當地幣約等於多少台幣（概估） */
  rateToTwd?: number
}

/**
 * 私人備註：只有擁有者與共編者（帶共編金鑰）看得到。
 * 雲端另外存、不放在 plan 裡；公開頁、唯讀手冊、分享網址、OG 圖都拿不到。
 */
export interface TripTodoItem {
  id: string
  text: string
  done: boolean
}

/**
 * 許願池：旅伴打開共編連結丟想去的地方、按 +1，排程的人再排進行程。
 * 雲端另外存（不在 plan 裡，多人同時丟才不會互蓋）；要共編金鑰才讀得到，
 * 不進公開頁、唯讀手冊、分享網址。
 */
export interface TripWishPlace {
  /** 原地點 id：內建景點（例如 busan-xxx）排進行程時用資料庫那筆，其他是搜尋當下的快照 */
  id: string
  name: string
  lat: number
  lng: number
  category: string
  localName?: string
  summary?: string
  openHours?: string
  stayMinutes?: number
  /** 查證過的最近車站（交通段上下車站顯示） */
  nearestStation?: string
  mapsUrl?: string
  googlePlaceId?: string
  /** 只寫名稱、還沒定位（排進去後顯示「尚未定位」，可補 Google Maps 連結） */
  unlocated?: boolean
}

export interface TripWish {
  id: string
  place: TripWishPlace
  /** 丟的人自填暱稱 */
  by: string
  createdAt: string
  /** 按 +1 的裝置代碼（隨機，非個資）；丟的人自動算一票 */
  voterIds: string[]
}

/** 住宿訂房私人資料：只給擁有者與共編者（存在 privateNotes，不進公開頁、分享網址、唯讀手冊） */
export interface HotelBookingPrivate {
  roomType?: string // 房型
  amount?: string // 金額（自由填，例如「¥32,000（含稅）」）
  booker?: string // 訂房人
  payment?: string // 付款方式／狀態
  cancelDate?: string // 免費取消期限日期 YYYY-MM-DD
  cancelTime?: string // 免費取消期限時間 HH:MM（選填）
  phone?: string // 飯店電話
}

export interface TripPrivateNotes {
  note?: string // 費用、誰訂的、訂單編號、分攤狀態…
  todos?: TripTodoItem[] // 代辦清單（出發前要辦的事），一樣只給擁有者與共編者
  stopNotes?: Record<string, string> // 每站私人備註（key=placeId）：費用、訂房者、電話，公開備註寫在 stopNotes
  hotelBookings?: Record<string, HotelBookingPrivate> // 住宿訂房資料（key=住宿 id）：房型、金額、訂房人、付款、取消期限、電話
  updatedAt?: string // ISO 時間
}

export interface PlannerState {
  id: string
  title: string
  cityId: CityId
  customDestination?: string // 自訂其他國家／城市名稱（例如 "泰國曼谷"、"法國巴黎"），有填時啟用全球搜尋
  customDestinationLookup?: DestinationLookup // 名單查不到時 AI 查得的時區／機場／國家／幣別
  handbookTheme?: 'bento' | 'squishy' | 'blueprint' | 'crayon' | 'sticker-journal' | 'washi' | 'korean-diary' // 出門手冊風格（手冊頁或匯出面板選，旅伴打開同一個風格）；舊存檔的舊代號由 parseTripTheme 對應
  handbookSeasonStyle?: 'cozy' | 'sticker' | 'off' // 季節裝飾款式（手冊頁或匯出面板選，旅伴打開同一個款式）；'off'＝不用，沒選過預設繪本風
  startDate?: string // 出發日期（YYYY-MM-DD），自動推算每日日期與星期
  startDateIsDefault?: boolean // 出發日期是系統先補的預設值（原文沒寫、使用者還沒改），畫面要標「預設日期，可改」；使用者一改日期就清掉
  travelStyles?: string[] // 旅遊風格（慢旅放鬆/美食吃貨…），建立時選、之後可改
  interestIds?: string[] // 想玩的類型（檔期限定、賞櫻…），建立時選、之後可改；有必去清單的城市（東京、京阪神、首爾）不問這項
  transportMode: 'transit' | 'car' | 'taxi'
  /** 依喜好自動排出來的：當時的條件與這組的種子（0＝固定版），規劃器「換一組」用同條件換種子重排 */
  autoGenerate?: { seed: number; input: Record<string, unknown>; /** 排出來當下的站序，用來判斷之後有沒有改過 */ sig?: string }
  /**
   * 行程類型：'local'＝當地路線（一日遊、Pass 路線），不排航班和住宿——
   * 不帶預設航班、不塞住宿／機場站、不提醒補機場與住宿。沒填＝一般旅程。
   */
  tripKind?: 'local'
  // 同行成員（爸爸媽媽／阿公阿嬤／青少年／小朋友／小小孩），建立時帶入、STEP2 可改
  members?: PartyMembers
  flight?: FlightSchedule
  hotel?: Place // 相容舊版單一飯店
  hotelNote?: string // 相容舊版飯店備註
  hotels?: HotelStayItem[] // 支援多間飯店與各自入住／退房天數
  carRental?: CarRentalInfo // 租車資訊（選填）
  ownedPassIds?: string[] // 已購買持有的交通套票 ID
  ownedPassLinks?: Record<string, string> // 已持有交通套票的購買／憑證網址
  ownedPassSources?: Record<string, string> // 已購買票券的購買來源（Klook／KKday／Trip.com／官網／車站／自填）
  privateNotes?: TripPrivateNotes // 私人備註（只給擁有者與共編者，見 TripPrivateNotes）
  dismissedRouteDays?: string[] // 已確認「就照這樣排」的順路建議（天數＋站序簽名），順序改了才重新提醒
  generationNotes?: string[] // 生成時沒排進去的必去口袋提醒（哪個、為什麼）；planner 顯示橫幅，使用者收起就清掉
  /**
   * 換據點建議（住京都去天橋立比住大阪省一半車程）。
   * 跟 generationNotes 分開：那邊是「沒處理好的事」，發布檢查會當黃字擋著；
   * 這邊是「可以更好」，不該擋發布。
   */
  stayAdvices?: string[]
  customPlaces?: Place[] // 使用者自行貼上、不在內建資料庫中的自訂景點
  updatedAt?: string // 最後編輯時間（ISO），我的行程列表排序用；舊資料可能沒有
  draftTouched?: boolean // 空白草稿已有實質編輯（加站／改標題／改日期等），延遲存檔啟用後才寫入
  /** 這份行程用過的舊 id（本機草稿升級成雲端行程時換 id）；重新公開分享時用來找回原本那篇，不產生重複公開頁。不進分享連結 */
  formerIds?: string[]
  days: PlannerDayData[]
}
