import { withCombos, type BaseCityId } from "~/data/cityCombos";

// 各城市在地早・午・晚餐快速推薦範本（可一鍵填入並自由修改）
const BASE_MEAL_SUGGESTIONS: Record<
  BaseCityId,
  { breakfast: string; lunch: string; dinner: string }
> = {
  busan: {
    breakfast: "西面豬肉湯飯一條街",
    lunch: "札嘎其海鮮市場 / BIFF 廣場黑糖餅",
    dinner: "廣安里海景烤肉或海鮮鍋",
  },
  seoul: {
    breakfast: "明洞 ISAAC 吐司 / 廣藏市場綠豆餅",
    lunch: "景福宮周邊土俗村蔘雞湯",
    dinner: "弘大韓式烤肉 / 橋村炸雞",
  },
  kansai: {
    breakfast: "黑門市場海鮮早午餐 / 日式喫茶店",
    lunch: "京都清水坂湯豆腐或抹茶蕎麥麵",
    dinner: "道頓堀章魚燒・大阪燒・串炸",
  },
  tokyo: {
    breakfast: "築地場外市場海鮮丼與玉子燒",
    lunch: "淺草炸牛排 / 銀座拉麵名店",
    dinner: "新宿燒肉或居酒屋",
  },
  okinawa: {
    breakfast: "牧志市場豬肉蛋飯糰",
    lunch: "古宇利島蒜香蝦蝦飯",
    dinner: "國際通石垣牛燒肉 / 阿古豬涮涮鍋",
  },
  shikoku: {
    breakfast: "日式旅館早餐 / 高松早起烏龍麵",
    lunch: "琴平讃岐手打烏龍麵",
    dinner: "高松名物骨付鳥或道後溫泉會席",
  },
  jeju: {
    breakfast: "宇進醒酒湯 / 姐妹麵條黑豬肉湯麵",
    lunch: "西歸浦白帶魚料理或城山鮑魚石鍋飯",
    dinner: "濟州黑豬肉烤肉",
  },
  hokkaido: {
    breakfast: "函館朝市海鮮丼 / 二條市場",
    lunch: "札幌湯咖哩或味噌拉麵",
    dinner: "成吉思汗烤羊肉或迴轉壽司",
  },
};
// 多城市組合用第一個城市的（自己再改）
export const CITY_MEAL_SUGGESTIONS = withCombos(BASE_MEAL_SUGGESTIONS, (first) => first);
