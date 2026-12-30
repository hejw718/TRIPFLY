/**
 * 後台所有內容與設定的欄位定義（唯一來源）。
 * 表單渲染、字數統計、欄位說明與伺服器端 API 驗證全部共用此檔。
 */

export type AdminFieldType =
  | 'text'
  | 'textarea'
  | 'email'
  | 'url'
  | 'select'
  | 'switch'
  | 'image'
  | 'password'

export interface AdminFieldDef {
  key: string
  label: string
  description: string
  type: AdminFieldType
  required?: boolean
  minLength?: number
  maxLength?: number
  multilingual?: boolean
  placeholder?: string
  options?: ReadonlyArray<{ value: string; label: string }>
  recommendedImageSpec?: string
}

export const ADMIN_UPLOAD_LIMITS = {
  maxBytes: 5 * 1024 * 1024, // 5MB
  maxLabel: '5MB',
  allowedMimeTypes: [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/svg+xml'
  ] as readonly string[],
  allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp', '.svg'] as readonly string[]
} as const

/** 行程靈感編輯欄位規格 */
export const ITINERARY_FIELDS: Record<string, AdminFieldDef> = {
  title: {
    key: 'title',
    label: '行程標題',
    description: '顯示於行程靈感卡片與公開頁面大標題。',
    type: 'text',
    required: true,
    maxLength: 60,
    multilingual: true,
    placeholder: '請輸入行程標題'
  },
  authorName: {
    key: 'authorName',
    label: '作者署名',
    description: '填寫 @帳號 可連結至 Threads；站方整理請填「直直走小隊」。',
    type: 'text',
    required: true,
    maxLength: 20,
    placeholder: '直直走小隊 或 @帳號'
  },
  editorial: {
    key: 'editorial',
    label: '站方整理標記',
    description: '開啟後於公開頁顯示「站方整理」標籤。',
    type: 'switch'
  },
  routeKind: {
    key: 'routeKind',
    label: '路線類型',
    description: '標記為 Pass 路線時，會出現在前台 Pass 篩選結果中。',
    type: 'select',
    options: [
      { value: '', label: '一般行程' },
      { value: 'pass', label: 'Pass 路線' }
    ]
  },
  travelStyle: {
    key: 'travelStyle',
    label: '旅遊風格標籤',
    description: '多個標籤請以頓號「、」分隔。',
    type: 'text',
    maxLength: 40,
    placeholder: '例如：不趕路、海景、美食'
  },
  coverImageUrl: {
    key: 'coverImageUrl',
    label: '封面圖片',
    description: '可挑選站內插畫或上傳圖片。支援 JPG、PNG、WebP、SVG，上限 5MB；建議比例 16:10（1200 × 750 px）。',
    type: 'image',
    recommendedImageSpec: '建議比例 16:10，尺寸 1200 × 750 px，上限 5MB'
  },
  authorBio: {
    key: 'authorBio',
    label: '作者筆記／行程說明',
    description: '顯示於公開行程頁上方之作者筆記區塊。',
    type: 'textarea',
    maxLength: 400,
    multilingual: true,
    placeholder: '請填寫這趟行程的特色、交通提醒或適合對象'
  },
  hidden: {
    key: 'hidden',
    label: '上架狀態',
    description: '關閉上架後前台立即隱藏，資料將完整保留。',
    type: 'switch'
  }
}

export const ITINERARY_FAQ_LIMITS = {
  maxItems: 10,
  questionMax: 80,
  answerMax: 300
} as const

/** 景點餐廳管理欄位規格 */
export const PLACE_FIELDS: Record<string, AdminFieldDef> = {
  citySlug: {
    key: 'citySlug',
    label: '所屬城市',
    description: '決定此地點顯示於前台哪一個城市清單。',
    type: 'select',
    required: true
  },
  name: {
    key: 'name',
    label: '地點名稱',
    description: '請填寫完整店名或景點名稱。',
    type: 'text',
    required: true,
    maxLength: 50,
    multilingual: true,
    placeholder: '請輸入店名或景點名稱'
  },
  kind: {
    key: 'kind',
    label: '分類',
    description: '對應前台景點餐廳頁的分類篩選。',
    type: 'select',
    required: true,
    options: [
      { value: 'meal', label: '正餐' },
      { value: 'snack', label: '點心咖啡' },
      { value: 'spot', label: '景點' }
    ]
  },
  station: {
    key: 'station',
    label: '最近車站或地區',
    description: '方便旅人判斷交通位置。',
    type: 'text',
    maxLength: 30,
    placeholder: '例如：海雲台站、聖水站'
  },
  mapUrl: {
    key: 'mapUrl',
    label: 'Google Maps 連結',
    description: '請貼上 https:// 開頭的 Google Maps 網址。',
    type: 'url',
    maxLength: 300,
    placeholder: 'https://maps.app.goo.gl/...'
  },
  reason: {
    key: 'reason',
    label: '推薦理由與重點說明',
    description: '說明推薦餐點、特色或排隊提醒。',
    type: 'textarea',
    required: true,
    maxLength: 160,
    multilingual: true,
    placeholder: '請填寫推薦理由或用餐提醒'
  },
  photoDataUrl: {
    key: 'photoDataUrl',
    label: '實景照片',
    description: '支援 JPG、PNG、WebP、SVG，上限 5MB；建議比例 1:1 或 4:3（800 × 800 px 以上）。',
    type: 'image',
    recommendedImageSpec: '建議比例 1:1 或 4:3，800 × 800 px 以上，上限 5MB'
  },
  authorName: {
    key: 'authorName',
    label: '推薦人署名',
    description: '填寫 @帳號 可連結至 Threads；站方新增可填「直直走小隊」。',
    type: 'text',
    maxLength: 20,
    placeholder: '直直走小隊 或 @帳號'
  },
  status: {
    key: 'status',
    label: '審核與上架狀態',
    description: '選擇「已上架」後前台城市清單立即顯示。',
    type: 'select',
    required: true,
    options: [
      { value: 'pending', label: '待審核' },
      { value: 'approved', label: '已上架' },
      { value: 'rejected', label: '已下架／退回' }
    ]
  }
}

/** 網站設定欄位規格（分為聯絡資訊與 SEO 兩張卡片） */
export const SITE_SETTINGS_FIELDS: Record<string, AdminFieldDef> = {
  contactEmail: {
    key: 'contactEmail',
    label: '官方聯絡信箱',
    description: '顯示於回報異常與聯絡我們連結。',
    type: 'email',
    required: true,
    maxLength: 100,
    placeholder: 'smoothwaytw@gmail.com'
  },
  threadsHandle: {
    key: 'threadsHandle',
    label: '官方 Threads 帳號',
    description: '以 @ 開頭，供站方署名與頁尾社群連結使用。',
    type: 'text',
    maxLength: 32,
    placeholder: '@smoothwaytw'
  },
  affiliateDisclosure: {
    key: 'affiliateDisclosure',
    label: '頁尾聯盟揭露文案',
    description: '依公平會與平台規範顯示於網站頁尾，請勿使用分潤字眼。',
    type: 'textarea',
    required: true,
    maxLength: 120,
    multilingual: true,
    placeholder: '喜歡這份行程的話，透過連結訂購就是支持直直走繼續免費做下去，價格跟自己去買一樣。'
  },
  seoTitle: {
    key: 'seoTitle',
    label: '網站預設標題',
    description: '搜尋引擎結果與瀏覽器分頁預設顯示的網站標題。',
    type: 'text',
    required: true,
    maxLength: 60,
    multilingual: true,
    placeholder: '直直走 SmoothWay｜直直走，不回頭的自由行行程規劃'
  },
  seoDescription: {
    key: 'seoDescription',
    label: '網站預設描述',
    description: '搜尋引擎與社群分享預設顯示的摘要文字。',
    type: 'textarea',
    required: true,
    maxLength: 160,
    multilingual: true,
    placeholder: '免登入快速排順路行程、試算交通票券與一鍵產生出門手冊。'
  },
  seoOgImage: {
    key: 'seoOgImage',
    label: '預設分享封面圖',
    description: '貼到 Threads 或 LINE 時的預設縮圖。支援 JPG、PNG、WebP、SVG，上限 5MB；建議比例 1.91:1（1200 × 630 px）。',
    type: 'image',
    recommendedImageSpec: '建議比例 1.91:1，尺寸 1200 × 630 px，上限 5MB'
  }
}

/** 帳號管理欄位規格 */
export const ADMIN_USER_FIELDS: Record<string, AdminFieldDef> = {
  email: {
    key: 'email',
    label: '電子信箱',
    description: '作為後台登入帳號使用。',
    type: 'email',
    required: true,
    maxLength: 100,
    placeholder: 'editor@example.com'
  },
  name: {
    key: 'name',
    label: '顯示名稱',
    description: '顯示於後台操作紀錄與帳號選單。',
    type: 'text',
    required: true,
    maxLength: 30,
    placeholder: '請輸入姓名或暱稱'
  },
  role: {
    key: 'role',
    label: '權限角色',
    description: '管理員可使用全部功能；編輯人員無法管理帳號。',
    type: 'select',
    required: true,
    options: [
      { value: 'admin', label: '管理員' },
      { value: 'editor', label: '編輯人員' }
    ]
  },
  password: {
    key: 'password',
    label: '登入密碼',
    description: '密碼至少 10 碼；變更密碼後，該帳號所有舊登入將立即失效。',
    type: 'password',
    minLength: 10,
    maxLength: 128,
    placeholder: '請輸入至少 10 碼密碼'
  }
}
