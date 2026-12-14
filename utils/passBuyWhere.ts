// 沒有線上比價連結的票券，告訴使用者現場哪裡買得到（車站窗口／售票機／觀光案內所）。
// 只寫查證過的購買地點；不確定的給通用指引，不編造特定窗口。
const BUY_WHERE: Array<{ pattern: RegExp; text: string }> = [
  {
    pattern: /長崎電車|長崎.*一日乘車/,
    text: 'JR 長崎站綜合觀光案內所、沿線飯店櫃檯或長崎電氣軌道營業所購買（車內不賣），也可手機買モバイル一日乘車券',
  },
  {
    pattern: /熊本市電|熊本.*一日乘車/,
    text: '熊本站綜合觀光案內所或市電車內購買，數位版可用 my route App',
  },
  {
    pattern: /福岡地鐵/,
    text: '福岡地鐵各站售票機或站務窗口購買',
  },
  {
    pattern: /西鐵.*太宰府|太宰府.*套票/,
    text: '西鐵福岡（天神）站等西鐵車站窗口購買',
  },
  {
    pattern: /sunq/i,
    text: '博多巴士總站等各巴士總站窗口購買',
  },
  {
    pattern: /山陽新幹線|新幹線.*單程/,
    text: 'JR 車站售票機或綠色窗口購買指定席',
  },
  {
    pattern: /jr.*(pass|周遊|鐵路)|周遊券|rail pass/i,
    text: 'JR 主要車站綠色窗口（みどりの窓口）或旅行中心購買，官網預訂後到車站領取',
  },
  {
    pattern: /租車|rent.?a.?car|car rental/i,
    text: '租車公司官網或訂車平台事先預約，取車時帶護照與駕照（依當地規定準備國際駕照或日文譯本）',
  },
  {
    pattern: /一日券|一日乘車|day pass/i,
    text: '車站售票機、站務窗口或觀光案內所購買',
  },
]

export function passBuyWhere(name: string): string {
  for (const entry of BUY_WHERE) {
    if (entry.pattern.test(name)) return entry.text
  }
  return '車站窗口或觀光案內所詢問購買'
}
