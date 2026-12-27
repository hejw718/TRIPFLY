// GA4 漏斗事件對照（純函式，可測）：舊事件名保留給既有報表，
// 另鏡射一份統一命名，漏斗探索用右邊這組串「開始排 → 生成 → 存 → 分享」。
// 參數只帶分類資訊（城市代碼、天數、平台、位置），不帶個資或行程內容。
export type AnalyticsParams = Record<string, string | number | boolean>

export const FUNNEL_MIRROR: Record<string, (params: AnalyticsParams) => [string, AnalyticsParams]> = {
  click_affiliate: (p) => ['affiliate_click', {
    platform: String(p.provider || 'unknown'),
    placement: String(p.source_page || 'unknown'),
    offer_id: String(p.offer_id || '')
  }],
  copy_itinerary: (p) => ['guide_copy', { city: String(p.city || ''), source: String(p.source || 'guide') }],
  click_share_link: (p) => ['trip_share', { method: 'open_share', city: String(p.city || ''), days: Number(p.days_count || 0) }],
  share_handbook_link: (p) => ['trip_share', { method: String(p.method || 'link'), city: String(p.city || '') }],
  copy_line_text: (p) => ['trip_share', { method: 'line_text', city: String(p.city || '') }],
  export_png: (p) => ['handbook_export', { format: 'png', city: String(p.city || '') }],
  export_pdf: (p) => ['handbook_export', { format: 'pdf', city: String(p.city || '') }],
  export_excel: (p) => ['handbook_export', { format: 'excel', city: String(p.city || '') }],
  paste_check_open: (p) => ['import_start', { source: String(p.source || 'create') }],
  paste_check_apply: (p) => ['import_success', { days: Number(p.days || 0) }],
  quick_generate_trip: (p) => ['trip_generate', { city: String(p.city || ''), days: Number(p.days || 0), mode: String(p.mode || 'wizard') }],
  auto_generate_variant: (p) => ['trip_generate', { city: String(p.city || ''), days: Number(p.days || 0), mode: 'regenerate' }]
}

export function funnelMirror(eventName: string, params: AnalyticsParams): [string, AnalyticsParams] | null {
  const mirror = FUNNEL_MIRROR[eventName]
  return mirror ? mirror(params) : null
}
