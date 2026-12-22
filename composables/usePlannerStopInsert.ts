import { computed, ref, type Ref } from "vue";
import { getPlacesByCity } from "~/data/places";
import type { Place, PlannerState } from "~/types/travel";
import { resolveDestinationCountry } from "~/utils/destination";
import { FAR_STOP_THRESHOLD_KM, farStopInfo as farStopInfoFor } from "~/utils/farStop";
import { calculateDistanceKm, isAirportPlace } from "~/utils/routeMath";
import { bestInsertIndex, findScheduledCopies } from "~/utils/stopPlacement";
import {
  buildGeocodedPlace,
  buildIgImportPlace,
  buildInlineHotelPlace,
  buildMealPlace,
  buildMealTaggedPlace,
  clearStopMetadataAt,
  igImportNote,
  insertionOrder,
  type IgCandidateLike,
  type InlineInsertKind,
  type MealType,
} from "~/utils/stopBuilders";

type PlannerDay = PlannerState["days"][number];
type AskConfirm = (
  title: string,
  message: string,
  confirmLabel: string,
  action: () => void,
  options?: { tone?: "danger" | "primary"; cancelLabel?: string; skipScrollRestore?: boolean },
) => void;
type GeocodeResult = { found: boolean; lat?: number; lng?: number; displayName?: string };

// ── 新增站點與插入餐點 ──
// 加景點抽屜、站間插入（景點／早午晚餐／住宿）、景點資料庫一鍵加入、地點搜尋、
// IG 靈感匯入、搜尋不到時用 geocode 定位加入；都先過「孤立遠站」確認（判定見 utils/farStop.ts），
// 插入時重映逐站資料避免後面的站整排錯位。新站資料怎麼建見 utils/stopBuilders.ts。
export function usePlannerStopInsert(options: {
  state: Ref<PlannerState>;
  currentDay: Ref<PlannerDay | undefined>;
  currentDayPlaces: Ref<Place[]>;
  isReadonly: Ref<boolean>;
  currentCityLabel: Ref<string>;
  searchQuery: Ref<string>;
  resolvePlaceById: (id: string) => Place | undefined;
  clonePlaceAsIndependentStop: (place: Place) => Place;
  remapDayIndexMaps: (day: PlannerDay, newOrderOldIndices: number[]) => void;
  pushUndoSnapshot: () => void;
  showActionToast: (message: string, canUndo?: boolean) => void;
  askConfirm: AskConfirm;
  /** 第 idx 站的餐別（依實際時間算，判斷晚餐用）；沒給就看地點本身 */
  mealLabelAt?: (idx: number) => string | null;
  /** 試排後當天有幾站跟營業時間衝突（挑位置時避開打烊）；沒給就只看順路 */
  hoursConflicts?: (trial: Place[], insertedAt: number) => number;
  /** 插進去後新多出來的營業時間衝突，寫成提示文字（點名哪站、幾點、幾點關）；沒有回空字串 */
  newHoursClashText?: (places: Place[], trial: Place[], insertedAt: number) => string;
  /** 測試用：geocode 查詢（預設呼叫 /api/geocode） */
  geocode?: (query: Record<string, string>) => Promise<GeocodeResult>;
  /** 測試用：新站 id 的時間戳 */
  now?: () => number;
}) {
  const {
    state,
    currentDay,
    currentDayPlaces,
    isReadonly,
    currentCityLabel,
    searchQuery,
    clonePlaceAsIndependentStop,
    remapDayIndexMaps,
    pushUndoSnapshot,
    showActionToast,
    askConfirm,
  } = options;
  const now = options.now || Date.now;
  const geocode =
    options.geocode ||
    ((query: Record<string, string>) => $fetch<GeocodeResult>("/api/geocode", { query }));

  // Funliday 風格：插入點要插入的節點類型
  const inlineInsertKind = ref<InlineInsertKind>("spot");

  const destinationCountry = () =>
    resolveDestinationCountry(state.value.cityId, state.value.customDestination);

  function ensureCustomPlaces(): Place[] {
    if (!Array.isArray(state.value.customPlaces)) state.value.customPlaces = [];
    return state.value.customPlaces;
  }

  // ── 遠距離站點防呆 ──
  // 候選站是不是「今天的孤立遠站」；insertIdx 是要插入的位置（預設加在天末）。
  function farStopInfo(place: Place, insertIdx?: number) {
    return farStopInfoFor(place, currentDayPlaces.value, currentDay.value, insertIdx);
  }

  // 加入前攔截：孤立遠站先確認，取消就什麼都不加（也不推 undo 快照）。
  function confirmFarStopIfNeeded(
    place: Place,
    action: () => void,
    opts?: { skipScrollRestore?: boolean; insertIdx?: number },
  ) {
    const far = farStopInfo(place, opts?.insertIdx);
    if (!far) {
      action();
      return;
    }
    askConfirm(
      `「${place.name}」離今天其他站點很遠，確定加入？`,
      `它離今天最近的站「${far.nearestName}」約 ${Math.round(far.km)} 公里（直線距離），可能選錯同名地點或城市。確定要加入這天嗎？`,
      "確定加入",
      action,
      {
        tone: "primary",
        cancelLabel: "先不要",
        skipScrollRestore: opts?.skipScrollRestore,
      },
    );
  }

  // 在 insertIdx 插入站點並同步重映所有 index 附屬欄位，避免後面站點的
  // 名稱／停留／指定時間／票券整排錯位一格。
  function insertPlaceIdAt(insertIdx: number, placeId: string) {
    if (!currentDay.value) return;
    const { at, order } = insertionOrder(currentDay.value.placeIds.length, insertIdx);
    currentDay.value.placeIds.splice(at, 0, placeId);
    remapDayIndexMaps(currentDay.value, order);
  }

  // 在指定位置 insertIdx 插入早餐／午餐／晚餐節點
  function insertMealAt(insertIdx: number, mealType: MealType) {
    if (isReadonly.value || !currentDay.value) return;
    const places = currentDayPlaces.value;
    const anchor =
      places[Math.max(0, Math.min(places.length - 1, insertIdx - 1))] ||
      places[0] ||
      getPlacesByCity(state.value.cityId)[0];
    const mealPlace = buildMealPlace({
      mealType,
      cityId: state.value.cityId,
      cityLabel: currentCityLabel.value,
      country: destinationCountry() || state.value.customDestination?.trim() || "",
      anchor,
      now: now(),
    });
    ensureCustomPlaces().push(mealPlace);
    insertPlaceIdAt(insertIdx, mealPlace.id);
  }

  // 在指定位置 insertIdx 直接插入從 Google Maps 風格搜尋框選取的景點、餐廳或住宿飯店
  function insertPlaceAt(
    insertIdx: number,
    place: Place,
    isCustom: boolean,
    opts?: { skipFarConfirm?: boolean; onAdded?: () => void },
  ) {
    if (isReadonly.value || !currentDay.value) return;
    // 遠距離先確認（站間插入、加景點抽屜、餐廳／飯店插入都走這裡）
    if (!opts?.skipFarConfirm && farStopInfo(place, insertIdx)) {
      confirmFarStopIfNeeded(
        place,
        () => insertPlaceAt(insertIdx, place, isCustom, { ...opts, skipFarConfirm: true }),
        { skipScrollRestore: Boolean(opts?.onAdded), insertIdx },
      );
      return;
    }

    const kind = inlineInsertKind.value;
    if (kind === "hotel") {
      const hotelPlace = buildInlineHotelPlace(place, state.value.cityId, now());
      if (!state.value.hotel) state.value.hotel = hotelPlace;
      ensureCustomPlaces().push(hotelPlace);
      insertPlaceIdAt(insertIdx, hotelPlace.id);
      inlineInsertKind.value = "spot";
      opts?.onAdded?.();
      return;
    }

    if (kind !== "spot") {
      const mealTaggedPlace = buildMealTaggedPlace(place, kind, now());
      ensureCustomPlaces().push(mealTaggedPlace);
      insertPlaceIdAt(insertIdx, mealTaggedPlace.id);
      inlineInsertKind.value = "spot";
      opts?.onAdded?.();
      return;
    }

    const cloned = clonePlaceAsIndependentStop(place);
    insertPlaceIdAt(insertIdx, cloned.id);
    opts?.onAdded?.();
  }

  // ── 加景點：放到最順路的位置、重複時先問 ──
  // 景點資料庫、地點搜尋、線上定位加入都走這裡（站間「＋插入」是使用者指定位置，不走這裡）。

  /** 這個地點已經排過：先問要不要再加一次；沒排過直接做 */
  function confirmDuplicateIfNeeded(place: Place, action: () => void) {
    const blank = { id: "", name: "" } as Place;
    const dayPlaces = state.value.days.map((d) => d.placeIds.map((id) => options.resolvePlaceById(id) || blank));
    const hits = findScheduledCopies(dayPlaces, place);
    if (!hits.length) {
      action();
      return;
    }
    const curIdx = currentDay.value ? state.value.days.indexOf(currentDay.value) : -1;
    const today = hits.find((h) => h.dayIndex === curIdx);
    const otherDays = [...new Set(hits.filter((h) => h.dayIndex !== curIdx).map((h) => `D${h.dayIndex + 1}`))];
    askConfirm(
      today ? `「${place.name}」今天已經排了` : `「${place.name}」已經排在 ${otherDays.join("、")}`,
      today
        ? `它是今天第 ${today.stopIndex + 1} 站${otherDays.length ? `（${otherDays.join("、")} 也有）` : ""}。確定要再加一次嗎？`
        : `確定要在今天（D${curIdx + 1}）再排一次嗎？`,
      "再加一次",
      action,
      { tone: "primary", cancelLabel: "不用了" },
    );
  }

  /** 插到最順路的位置，回傳「排在哪」的說明 */
  function insertStopSmart(stop: Place): string {
    const places = currentDayPlaces.value;
    const at = bestInsertIndex(places, stop, options.mealLabelAt, options.hoursConflicts);
    // 刪站後可能留下超出站數的孤兒資料（名稱／備註…），新站不能吃到
    if (currentDay.value) clearStopMetadataAt(currentDay.value, places.length);
    // 每個位置都會撞營業時間（這天排滿了）：照排，但點名哪站受影響
    const warn = options.newHoursClashText?.(places, [...places.slice(0, at), stop, ...places.slice(at)], at) || "";
    insertPlaceIdAt(at, stop.id);
    const where = at >= places.length ? "排在今天最後" : at === 0 ? "排在今天第一站" : `排在「${places[at - 1].name}」之後`;
    return warn ? `${where}。${warn}` : where;
  }

  /** 加入一站：重複先問 → 遠站先問 → 存復原點、插到順路位置 */
  function addStopToCurrentDay(base: Place, opts: { clone: boolean; announce: (message: string, placed: Place) => void }) {
    if (isReadonly.value || !currentDay.value) return;
    confirmDuplicateIfNeeded(base, () => {
      const at = bestInsertIndex(currentDayPlaces.value, base, options.mealLabelAt, options.hoursConflicts);
      confirmFarStopIfNeeded(
        base,
        () => {
          if (isReadonly.value || !currentDay.value) return;
          pushUndoSnapshot();
          let placed = base;
          if (opts.clone) placed = clonePlaceAsIndependentStop(base);
          else ensureCustomPlaces().push(base);
          const where = insertStopSmart(placed);
          opts.announce(where, placed);
        },
        { insertIdx: at },
      );
    });
  }

  // 景點資料庫一鍵加入
  function addPlaceToCurrentDay(placeId: string) {
    const base = options.resolvePlaceById(placeId);
    if (!base) return;
    addStopToCurrentDay(base, {
      clone: true,
      announce: (where, placed) => showActionToast(`已加入「${placed.name}」，${where}`, true),
    });
  }

  // 線上定位失敗時的回饋文字（加入成功改用底部提示，能直接復原）
  const geocodingCustom = ref(false);
  const geocodeFeedback = ref("");

  // 地點搜尋框選取
  function handleAutocompleteSelect(place: Place, _isCustom: boolean) {
    addStopToCurrentDay(place, {
      clone: true,
      announce: (where, placed) => showActionToast(`已加入「${placed.name}」，${where}`, true),
    });
  }

  // 取得當日最後一個非機場景點作為右側地點搜尋的距離參考點
  const sidebarAnchorPlace = computed(() => {
    const nonAirports = currentDayPlaces.value.filter((p) => !isAirportPlace(p));
    return nonAirports[nonAirports.length - 1] || currentDayPlaces.value[0] || null;
  });

  // ── 從 IG 連結／攻略文字複製匯入口袋站點（UI 在 PlannerIgImportPanel.vue） ──
  /** onImported：真的加入後才呼叫（讓匯入面板此時才清空）；按「先不要」不會呼叫 */
  function handleImportIgCandidates(chosen: IgCandidateLike[], onImported?: () => void) {
    if (isReadonly.value || !currentDay.value || chosen.length === 0) return;
    const importNow = () => {
      if (doImportIgCandidates(chosen)) onImported?.();
    };
    // 批次匯入：有定位、離今天其他站很遠、且同批沒有鄰近站陪著
    // （整批換城市不算孤立）的，先一次確認再整批加入
    const locatedChosen = chosen.filter(
      (item) => item.located && typeof item.lat === "number" && typeof item.lng === "number",
    );
    const farChosen = locatedChosen.filter((item) => {
      const probe = { name: item.name, lat: item.lat!, lng: item.lng! } as Place;
      if (!farStopInfo(probe)) return false;
      return !locatedChosen.some(
        (other) =>
          other !== item &&
          calculateDistanceKm(item.lat!, item.lng!, other.lat!, other.lng!) <= FAR_STOP_THRESHOLD_KM,
      );
    });
    if (farChosen.length > 0) {
      askConfirm(
        `有 ${farChosen.length} 個站點離今天其他站點很遠，確定加入？`,
        `${farChosen
          .map((item) => `「${item.name.trim()}」`)
          .join("、")} 離今天最近的站超過 ${FAR_STOP_THRESHOLD_KM} 公里，可能定位到同名地點或別的城市。確定整批加入這天嗎？`,
        "確定加入",
        importNow,
        { tone: "primary", cancelLabel: "先不要" },
      );
      return;
    }
    importNow();
  }

  function doImportIgCandidates(chosen: IgCandidateLike[]): boolean {
    const day = currentDay.value;
    if (isReadonly.value || !day || chosen.length === 0) return false;
    pushUndoSnapshot();
    const customPlaces = ensureCustomPlaces();
    const anchor = sidebarAnchorPlace.value;
    const stamp = now();
    chosen.forEach((item, index) => {
      const newPlace = buildIgImportPlace({
        item,
        index,
        cityId: state.value.cityId,
        cityLabel: currentCityLabel.value,
        country: destinationCountry() || "",
        anchor,
        now: stamp,
      });
      customPlaces.push(newPlace);
      const newIdx = day.placeIds.length;
      clearStopMetadataAt(day, newIdx);
      day.placeIds.push(newPlace.id);
      const note = igImportNote(item);
      if (note) {
        if (!day.stopNotes) day.stopNotes = {};
        day.stopNotes[newIdx] = note;
      }
    });
    showActionToast(`已從 IG 靈感匯入 ${chosen.length} 個站點`, true);
    return true;
  }

  // 搜尋不到本地景點時，直接呼叫免費 /api/geocode 抓取真實經緯度並加入當日行程
  async function searchAndAddCustomPlace() {
    const kw = searchQuery.value.trim();
    if (!kw || isReadonly.value || !currentDay.value) return;
    geocodingCustom.value = true;
    geocodeFeedback.value = "";
    try {
      const geo = await geocode({
        q: kw,
        city: state.value.cityId,
        // 自訂目的地要把名稱傳給 geocode，否則搜尋會被鎖在釜山 viewbox 內
        ...(state.value.customDestination?.trim()
          ? { customCity: state.value.customDestination.trim() }
          : {}),
      });

      if (geo?.found && typeof geo.lat === "number" && typeof geo.lng === "number") {
        const newPlace = buildGeocodedPlace({
          keyword: kw,
          lat: geo.lat,
          lng: geo.lng,
          displayName: geo.displayName,
          cityId: state.value.cityId,
          cityLabel: currentCityLabel.value,
          country: destinationCountry() || state.value.customDestination?.trim() || "",
          now: now(),
        });
        addStopToCurrentDay(newPlace, {
          clone: false,
          announce: (where) => {
            searchQuery.value = "";
            showActionToast(`已定位「${kw}」並加入，${where}`, true);
          },
        });
      } else {
        geocodeFeedback.value = `找不到「${kw}」的精準座標，建議改輸入完整地標或英文名再試。`;
      }
    } catch {
      geocodeFeedback.value = "定位服務暫時無回應，請稍後再試。";
    } finally {
      geocodingCustom.value = false;
    }
  }

  return {
    inlineInsertKind,
    farStopInfo,
    confirmFarStopIfNeeded,
    insertMealAt,
    insertPlaceAt,
    insertPlaceIdAt,
    addPlaceToCurrentDay,
    handleAutocompleteSelect,
    handleImportIgCandidates,
    sidebarAnchorPlace,
    geocodingCustom,
    geocodeFeedback,
    searchAndAddCustomPlace,
  };
}
