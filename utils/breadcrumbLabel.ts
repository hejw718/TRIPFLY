const COUNTRY_PREFIXES = [
  '日本',
  '韓國',
  '南韓',
  '台灣',
  '臺灣',
  '泰國',
  '越南',
  '法國',
  '德國',
  '義大利',
  '西班牙',
  '荷蘭',
  '奧地利',
  '冰島',
  '瑞士',
  '英國',
  '澳洲',
  '紐西蘭',
  '新加坡',
  '香港',
  '澳門',
  '馬來西亞',
  '印尼',
  '菲律賓',
  '美國',
  '加拿大',
]

/**
 * 公開頁麵包屑最後一層只顯示目的地主名：
 * - 去掉括號補充（城市清單、別名等）
 * - 去掉國家前綴（日本北九州 → 北九州）
 * 完整名稱仍保留在標題、內文與 SEO 結構化資料，不受影響。
 */
export function breadcrumbDestinationLabel(raw?: string | null): string {
  let label = (raw || '').trim().replace(/\s+/g, ' ')
  if (!label) return ''

  label = label
    .replace(/[（(][^）)]*[）)]\s*$/u, '')
    .replace(/[（(].*$/u, '')
    .trim()

  for (const country of COUNTRY_PREFIXES) {
    if (!label.startsWith(country)) continue
    const rest = label.slice(country.length).replace(/^[\s・·,，、/／-]+/u, '').trim()
    // 至少留兩個字，避免「日本橋」被誤切成「橋」；只寫國家名時原樣保留。
    if (rest.length >= 2) label = rest
    break
  }

  return label.replace(/[\s・·,，、/／-]+$/u, '').trim()
}
