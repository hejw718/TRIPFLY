// 自動產生的行程標題（「12 月希臘 10 日行程」「4 月釜山 3 日客製路線」）在改目的地時跟著換地名；
// 使用者自己取的標題不動。
const AUTO_TITLE_RE = /^(\d{1,2} 月)(.+?)( \d{1,2} 日(?:行程|客製路線))$/

export function retitleForDestination(title: string, oldLabel: string, newLabel: string): string {
  const next = newLabel.trim()
  if (!next) return title
  const m = (title || '').match(AUTO_TITLE_RE)
  if (!m || m[2] !== oldLabel.trim()) return title
  return `${m[1]}${next}${m[3]}`
}
