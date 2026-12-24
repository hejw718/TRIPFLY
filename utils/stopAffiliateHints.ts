// 公開行程頁站點導購提示：依站名／備註關鍵字對到使用者本來就想買的票券或療程，
// 只給一行安靜小字連結，不做大按鈕推銷。每天同類只出現一次、最多兩條，避免洗版。
import { dayTripAreaAt } from "~/data/dayTripAreas";

export interface StopAffiliateHint {
  ruleId: string;
  /** 連結前的說明，例如「韓服租借」 */
  label: string;
  /** 連結區前綴，例如「查看票價」 */
  actionLabel: string;
  /** 丟給 Klook／KKday 搜尋的關鍵字 */
  searchKeyword: string;
  /** 同站第二組連結（例如機場站 AREX 之外再加 eSIM） */
  extra?: { label: string; actionLabel: string; searchKeyword: string };
}

interface HintRule {
  id: string;
  keywords: string[];
  label: string;
  actionLabel: string;
  keyword: (ctx: { text: string; stopName: string; cityName: string }) => string;
  extra?: (ctx: { text: string; stopName: string; cityName: string }) => {
    label: string;
    actionLabel: string;
    searchKeyword: string;
  };
}

function cleanStopName(name: string): string {
  return name
    .replace(/（.*?）|\(.*?\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const RULES: HintRule[] = [
  {
    id: "hanbok",
    keywords: ["韓服"],
    label: "韓服租借",
    actionLabel: "查看票價",
    keyword: ({ cityName }) => `${cityName} 韓服租借`.trim(),
  },
  {
    id: "theme-park",
    keywords: ["迪士尼", "環球影城", "環球"],
    label: "樂園門票",
    actionLabel: "查看票價",
    keyword: ({ text }) =>
      text.includes("迪士尼") ? "東京迪士尼門票" : "日本環球影城門票",
  },
  {
    id: "aquarium",
    keywords: ["水族館"],
    label: "水族館門票",
    actionLabel: "查看票價",
    keyword: ({ stopName, cityName }) =>
      // SEA LIFE 有釜山／首爾 COEX 等不同館，關鍵字帶城市才不會連錯館
      /sea\s*life/i.test(stopName) && cityName
        ? `${cityName} ${cleanStopName(stopName)} 門票`.trim()
        : `${cleanStopName(stopName)} 門票`.trim(),
  },
  {
    id: "tower",
    keywords: ["首爾塔", "福岡塔", "展望台", "晴空塔", "SKY"],
    label: "展望台門票",
    actionLabel: "查看票價",
    keyword: ({ stopName }) => `${cleanStopName(stopName)} 門票`.trim(),
  },
  {
    // 只收已查證有直達商品的博物館，泛稱博物館不推（多數現場買即可）
    id: "museum",
    keywords: ["九州國立博物館"],
    label: "博物館門票",
    actionLabel: "查看票價",
    keyword: ({ stopName }) => `${cleanStopName(stopName)} 門票`.trim(),
  },
  {
    id: "skin",
    keywords: ["皮膚管理", "皮膚科", "醫美", "診所"],
    label: "皮膚管理療程",
    actionLabel: "查看療程",
    keyword: ({ cityName }) => `${cityName} 皮膚管理`.trim(),
  },
  {
    id: "shopping",
    keywords: ["Olive Young", "美妝", "明洞"],
    label: "美妝購物優惠",
    actionLabel: "查看優惠",
    keyword: ({ text, cityName }) =>
      /olive\s*young/i.test(text) ? "Olive Young" : `${cityName} 美妝購物`.trim(),
  },
  {
    id: "sky-capsule",
    keywords: ["天空膠囊"],
    label: "天空膠囊列車票券",
    actionLabel: "查看票價",
    keyword: () => "釜山天空膠囊列車",
  },
  {
    id: "beach-train",
    keywords: ["海岸列車"],
    label: "海岸列車票券",
    actionLabel: "查看票價",
    keyword: () => "釜山海岸列車",
  },
  {
    id: "kobe-beef",
    keywords: ["神戶牛"],
    label: "神戶牛餐廳訂位",
    actionLabel: "查看方案",
    keyword: () => "神戶牛餐廳",
  },
  {
    id: "cable-car",
    keywords: ["纜車"],
    label: "纜車票券",
    actionLabel: "查看票價",
    keyword: ({ stopName }) => {
      const name = cleanStopName(stopName);
      return name.includes("纜車") ? `${name} 票券` : `${name} 纜車票券`.trim();
    },
  },
];


export interface StopHintDayContext {
  /** 第幾天（1 起算） */
  dayNumber?: number;
  /** 行程總天數 */
  totalDays?: number;
  /** 這站是當天第幾站（0 起算） */
  stopIndex?: number;
  /** 當天總站數 */
  stopCount?: number;
}

// 返程機場能辨識的進城／去機場交通：有寫明才推車票，沒寫就整組隱藏，不推 eSIM。
const AIRPORT_TRANSPORT: Array<{ pattern: RegExp; label: string; keyword: (cityName: string) => string }> = [
  { pattern: /skyliner/i, label: "京成電鐵 Skyliner 車票", keyword: () => "京成電鐵 Skyliner 車票" },
  { pattern: /arex|機場快線/i, label: "機場快線 AREX 車票", keyword: () => "仁川機場 AREX 直達列車" },
  { pattern: /rapi:t|南海/i, label: "南海電鐵 Rapi:t 車票", keyword: () => "南海電鐵 Rapi:t 車票" },
  { pattern: /haruka|はるか/i, label: "JR Haruka 車票", keyword: () => "JR Haruka 車票" },
  { pattern: /n'ex|成田特快/i, label: "成田特快 N'EX 車票", keyword: () => "成田特快 N'EX 車票" },
  { pattern: /利木津|機場巴士|機場大巴/, label: "機場巴士車票", keyword: (cityName) => `${cityName} 機場巴士`.trim() },
  { pattern: /機場接送/, label: "機場接送", keyword: (cityName) => `${cityName} 機場接送`.trim() },
];

function airportHint(input: {
  text: string;
  stopName: string;
  cityName: string;
  context?: StopHintDayContext;
}): StopAffiliateHint | null {
  const dayNumber = input.context?.dayNumber ?? 1;
  const totalDays = input.context?.totalDays ?? dayNumber;
  const stopIndex = input.context?.stopIndex ?? 0;
  const stopCount = input.context?.stopCount ?? 1;
  const isLastStop = stopIndex >= stopCount - 1;
  const returnWording = /返程|回台|返回|搭機|報到|起飛|出境|等飛機/.test(input.text);
  // 返程：最後一天的機場站、單日來回的末站機場，或中途天數末站寫明返程。
  const isReturn =
    (totalDays > 1 && dayNumber >= totalDays) ||
    (totalDays === 1 && isLastStop && stopCount > 1) ||
    (dayNumber > 1 && isLastStop && returnWording);
  // eSIM 只在下方票券區出現一次，機場站不重複推；抵達機場只推進城車票。
  if (dayNumber === 1 && !isReturn) {
    if (/仁川/.test(input.stopName)) {
      return {
        ruleId: "airport-arrival",
        label: "機場快線 AREX",
        actionLabel: "查看票價",
        searchKeyword: "仁川機場 AREX 直達列車",
      };
    }
    return null;
  }
  const transport =
    AIRPORT_TRANSPORT.find((t) => t.pattern.test(input.text)) ||
    // 返程站沒寫交通時，已知機場補主要進城車票；其他機場直接隱藏，不亂推。
    (isReturn && /成田/.test(input.stopName) ? AIRPORT_TRANSPORT[0] : undefined) ||
    (isReturn && /仁川/.test(input.stopName) ? AIRPORT_TRANSPORT[1] : undefined);
  if (!transport) return null;
  return {
    ruleId: "airport-return",
    label: transport.label,
    actionLabel: "查看票價",
    searchKeyword: transport.keyword(input.cityName),
  };
}

/** 單站比對：回傳第一條命中的規則（規則順序即優先序，例如首爾塔先於纜車）。 */
export function matchStopAffiliateHint(input: {
  /** 站名＋地點名＋備註等可比對文字 */
  text: string;
  stopName: string;
  cityName: string;
  context?: StopHintDayContext;
}): StopAffiliateHint | null {
  const text = input.text || "";
  if (!text) return null;
  // 機場站依抵達／返程分流（eSIM 只在 Day 1 抵達），不走一般關鍵字規則。
  if (input.stopName.includes("機場")) return airportHint({ ...input, text });
  for (const rule of RULES) {
    // 只看站名：備註提到附近景點（例如午餐站寫「吃完去搭膠囊列車」）
    // 不能把票券提示掛到這一站。
    const hit = rule.keywords.some((kw) =>
      kw === "SKY" ? /\bSKY\b/.test(input.stopName) : input.stopName.toLowerCase().includes(kw.toLowerCase()),
    );
    if (hit) {
      const ctx = { text, stopName: input.stopName, cityName: input.cityName };
      return {
        ruleId: rule.id,
        label: rule.label,
        actionLabel: rule.actionLabel,
        searchKeyword: rule.keyword(ctx),
        extra: rule.extra?.(ctx),
      };
    }
  }
  return null;
}

/**
 * 近郊一日遊（富士山、鎌倉江之島、姬路、有馬）：當天有站落在專程去的近郊區，
 * 給一條跟團一日遊比價（不想自己轉車的另一個選擇）。回傳第一個命中站的索引。
 */
export function dayTourHint(
  stops: Array<{ lat?: number; lng?: number }>,
): { stopIdx: number; hint: StopAffiliateHint } | null {
  for (let stopIdx = 0; stopIdx < stops.length; stopIdx++) {
    const { lat, lng } = stops[stopIdx];
    if (typeof lat !== "number" || typeof lng !== "number") continue;
    const area = dayTripAreaAt(lat, lng);
    if (!area?.tourKeyword) continue;
    return {
      stopIdx,
      hint: {
        ruleId: "day-tour",
        label: `不想自己轉車？${area.label}跟團一日遊`,
        actionLabel: "查看行程",
        searchKeyword: area.tourKeyword,
      },
    };
  }
  return null;
}

/**
 * 整天去重：同類規則只留第一次出現的那站，每天最多 maxPerDay 條。
 * 回傳 stopIdx → hint。
 */
export function stopAffiliateHintsForDay(
  stops: Array<{ text: string; stopName: string; lat?: number; lng?: number }>,
  cityName: string,
  maxPerDay = 2,
  dayContext?: { dayNumber?: number; totalDays?: number },
): Map<number, StopAffiliateHint> {
  const result = new Map<number, StopAffiliateHint>();
  const usedRuleIds = new Set<string>();
  let counted = 0;
  // 近郊日先放跟團比價（佔一條額度），放在進入近郊區的第一站
  const tour = dayTourHint(stops);
  if (tour) {
    result.set(tour.stopIdx, tour.hint);
    usedRuleIds.add(tour.hint.ruleId);
    counted += 1;
  }
  stops.forEach((stop, stopIdx) => {
    const hint = matchStopAffiliateHint({
      ...stop,
      cityName,
      context: { ...dayContext, stopIndex: stopIdx, stopCount: stops.length },
    });
    if (!hint || usedRuleIds.has(hint.ruleId) || result.has(stopIdx)) return;
    // 機場提示是當下必需品，不佔每天兩條的額度（但同天只出現一次）
    const isAirport = hint.ruleId.startsWith("airport");
    if (!isAirport && counted >= maxPerDay) return;
    if (!isAirport) counted += 1;
    usedRuleIds.add(hint.ruleId);
    result.set(stopIdx, hint);
  });
  return result;
}
