// 公開行程頁站點導購提示：依站名／備註關鍵字對到使用者本來就想買的票券或療程，
// 只給一行安靜小字連結，不做大按鈕推銷。每天同類只出現一次、最多兩條，避免洗版。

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
    // 機場站當下最需要的兩件事：進城車票＋落地網路，一行講完
    id: "airport-incheon",
    keywords: ["仁川機場", "仁川國際機場"],
    label: "機場快線 AREX",
    actionLabel: "查看票價",
    keyword: () => "仁川機場 AREX 直達列車",
    extra: () => ({ label: "eSIM", actionLabel: "查看方案", searchKeyword: "韓國 eSIM" }),
  },
  {
    id: "airport-esim",
    keywords: ["機場"],
    label: "eSIM 先買好",
    actionLabel: "查看方案",
    keyword: ({ cityName }) => `${cityName} eSIM`.trim(),
  },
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
    keyword: ({ stopName }) => `${cleanStopName(stopName)} 門票`.trim(),
  },
  {
    id: "tower",
    keywords: ["首爾塔", "展望台", "晴空塔", "SKY"],
    label: "展望台門票",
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
    keywords: ["天空膠囊", "海岸列車"],
    label: "天空膠囊列車票券",
    actionLabel: "查看票價",
    keyword: () => "釜山天空膠囊列車",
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

/** 單站比對：回傳第一條命中的規則（規則順序即優先序，例如首爾塔先於纜車）。 */
export function matchStopAffiliateHint(input: {
  /** 站名＋地點名＋備註等可比對文字 */
  text: string;
  stopName: string;
  cityName: string;
}): StopAffiliateHint | null {
  const text = input.text || "";
  if (!text) return null;
  for (const rule of RULES) {
    // 機場提示只認站名本身是機場，避免備註提到機場的一般站點誤觸
    if (rule.id.startsWith("airport") && !input.stopName.includes("機場")) continue;
    const hit = rule.keywords.some((kw) =>
      kw === "SKY" ? /\bSKY\b/.test(text) : text.toLowerCase().includes(kw.toLowerCase()),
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
 * 整天去重：同類規則只留第一次出現的那站，每天最多 maxPerDay 條。
 * 回傳 stopIdx → hint。
 */
export function stopAffiliateHintsForDay(
  stops: Array<{ text: string; stopName: string }>,
  cityName: string,
  maxPerDay = 2,
): Map<number, StopAffiliateHint> {
  const result = new Map<number, StopAffiliateHint>();
  const usedRuleIds = new Set<string>();
  let counted = 0;
  stops.forEach((stop, stopIdx) => {
    const hint = matchStopAffiliateHint({ ...stop, cityName });
    if (!hint || usedRuleIds.has(hint.ruleId)) return;
    // 機場提示是當下必需品，不佔每天兩條的額度（但同天只出現一次）
    const isAirport = hint.ruleId.startsWith("airport");
    if (!isAirport && counted >= maxPerDay) return;
    if (!isAirport) counted += 1;
    usedRuleIds.add(hint.ruleId);
    result.set(stopIdx, hint);
  });
  return result;
}
