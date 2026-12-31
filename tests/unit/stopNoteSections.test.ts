import { describe, expect, it } from "vitest";
import { splitStopNote, stopCategoryIcon, stopCategoryLabel } from "../../utils/stopNoteSections";

describe("splitStopNote", () => {
  it("拆出規劃筆記與交通移動，交通段標起訖站", () => {
    const s = splitStopNote(
      "這天以中午前落地為範例，航班時間不同就整段往後推。入境、領行李抓1小時，不要一落地就排滿。移動：成田機場站上車，搭京成Skyliner，京成上野站下車，約40分鐘；出站步行約5分鐘到飯店先寄行李。",
    );
    expect(s.planning).toHaveLength(2);
    expect(s.planning[0]).toContain("中午前落地");
    expect(s.transport[0]).toContain("成田機場站 → 京成上野站");
    expect(s.transport[1]).toContain("步行約5分鐘");
  });

  it("沒有移動段就全部歸規劃筆記", () => {
    const s = splitStopNote("先寄行李。再去吃午餐，不要第一天就買到爆。");
    expect(s.planning).toHaveLength(2);
    expect(s.transport).toEqual([]);
  });

  it("空筆記回空陣列", () => {
    expect(splitStopNote("")).toEqual({ planning: [], transport: [] });
    expect(splitStopNote(null)).toEqual({ planning: [], transport: [] });
  });
});

describe("stopCategory", () => {
  it("午餐標籤與圖示", () => {
    expect(stopCategoryLabel({ mealLabel: "午餐", name: "阿美橫丁" })).toBe("午餐");
    expect(stopCategoryIcon({ mealLabel: "午餐" })).toBe("meal");
  });
  it("機場標籤帶代碼", () => {
    expect(stopCategoryLabel({ name: "東京成田國際機場（NRT）" })).toBe("機場 NRT");
    expect(stopCategoryIcon({ name: "東京成田國際機場（NRT）" })).toBe("plane");
  });
});
