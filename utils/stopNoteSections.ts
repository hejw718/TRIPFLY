// 站卡筆記拆分：把整段備註依語意拆成「規劃筆記」與「交通移動」條列，
// 降低手機閱讀壓迫感。只做呈現拆分，不改原文意思；
// 找不到移動段就全部歸規劃筆記，不硬拆。

export interface StopNoteSections {
  planning: string[];
  transport: string[];
}

const TRANSPORT_MARKER = /(?:^|[。；;]\s*)(?:移動|交通移動|交通|怎麼去|前往方式)\s*[：:]\s*/;

function toBullets(text: string): string[] {
  return text
    .split(/[。；;]\s*/)
    .map((s) => s.trim().replace(/[。；;]+$/, ""))
    .filter(Boolean);
}

/** 交通段裡把「A站上車…B站下車」整理出 → 起訖，其餘照原文條列 */
function transportBullets(text: string): string[] {
  const bullets = toBullets(text);
  return bullets.map((b) => {
    const m = b.match(/([^，。；]{1,20}站)上車[^。；]*?([^，。；]{1,20}站)下車/);
    if (!m) return b;
    const route = `${m[1]} → ${m[2]}`;
    return b.includes(route) ? b : `${route}：${b}`;
  });
}

export function splitStopNote(note: string | null | undefined): StopNoteSections {
  const raw = (note || "").trim();
  if (!raw) return { planning: [], transport: [] };
  const m = raw.match(TRANSPORT_MARKER);
  if (!m || m.index === undefined) {
    return { planning: toBullets(raw), transport: [] };
  }
  const planningText = raw.slice(0, m.index).trim();
  const transportText = raw.slice(m.index + m[0].length).trim();
  return {
    planning: toBullets(planningText),
    transport: transportBullets(transportText),
  };
}

/** 類別標籤小圖示：餐別優先，其次機場／住宿／分類 */
export function stopCategoryIcon(opts: {
  mealLabel?: string | null;
  name?: string;
  category?: string;
}): string {
  const meal = opts.mealLabel || "";
  if (meal.includes("早餐")) return "🥐";
  if (meal.includes("午餐")) return "🍱";
  if (meal.includes("晚餐")) return "🍽️";
  if (meal) return "🍱";
  const name = opts.name || "";
  if (/機場|airport/i.test(name)) return "✈️";
  if (opts.category === "住宿區域" || /飯店|酒店|旅館|hotel/i.test(name)) return "🏨";
  switch (opts.category) {
    case "交通樞紐": return "🚉";
    case "知名餐廳":
    case "美食商圈": return "🍜";
    case "海景散步": return "🌊";
    case "文化古蹟": return "⛩️";
    case "自然景觀": return "🌿";
    case "文化體驗": return "🎨";
    default: return "📍";
  }
}

/** 類別標籤文字：餐別優先，其次機場代碼／分類 */
export function stopCategoryLabel(opts: {
  mealLabel?: string | null;
  name?: string;
  category?: string;
}): string | null {
  if (opts.mealLabel) return opts.mealLabel;
  const name = opts.name || "";
  const code = name.match(/[（(]([A-Z]{3})[）)]/);
  if (/機場|airport/i.test(name)) return code ? `機場 ${code[1]}` : "機場";
  if (opts.category === "住宿區域") return "住宿";
  return opts.category || null;
}
