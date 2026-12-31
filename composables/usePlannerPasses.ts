import { computed, ref, watch, type Ref } from "vue";
import { directTicketLinksFor } from "~/config/affiliates";
import type {
  ItineraryPassItem,
  Place,
  PlaceTicketInfo,
  PlannerState,
} from "~/types/travel";
import { getRecommendedPassesFor, resolveDestinationCountry } from "~/utils/destination";
import { buildEsimOfferGroups } from "~/utils/esimOffers";
import { resolvePassRule } from "~/utils/passRules";
import { estimateTravelMinutes } from "~/utils/routeMath";
import type { ResolvedSegmentDisplay } from "~/utils/segmentDisplay";
import { inferSegmentPass, segmentTicketLabel } from "~/utils/segmentPassLabel";
import { normalizeTicketUrl } from "~/utils/sharedLinks";
import { classifyPass, passCoversStop, getStopTicketStatus } from "~/utils/ticketBinding";
import { buildTicketTrial, type TrialSegment } from "~/utils/ticketTrial";
import { effectiveSegmentMode } from "~/utils/liveTransit";

type PlannerDay = PlannerState["days"][number];
export type PlannerPassSegment = Pick<
  ResolvedSegmentDisplay,
  "displayMode" | "modeLabel" | "overrideMode" | "distanceKm"
>;
export interface PassRangeRow {
  pass: ItineraryPassItem;
  suggestedDayNumbers: number[];
}

export function formatDayNumbers(days: number[]): string {
  if (days.length === 0) return "";
  const consecutive = days.every((d, i) => i === 0 || d === days[i - 1] + 1);
  if (days.length > 1 && consecutive) return `D${days[0]}–D${days[days.length - 1]}`;
  return days.map((d) => `D${d}`).join("、");
}

// 交通套票、站點門票、票券試算與 Step 4 採買清單（行程編輯頁用）。
// 頁面相依的站點／路段資訊由呼叫端注入。
export function usePlannerPasses(options: {
  state: Ref<PlannerState>;
  currentDay: Ref<PlannerDay | undefined>;
  currentDayPlaces: Ref<Place[]>;
  activeDayIndex: Ref<number>;
  isReadonly: Ref<boolean>;
  resolvePlaceById: (id: string) => Place | undefined;
  getSegmentBetween: (index: number) => PlannerPassSegment | null;
  getStopDisplayName: (place: Place, index: number) => string;
  getStopNote: (index: number) => string;
  isHotelNode: (place: Place) => boolean;
  getOwnedPassLink: (passId: string) => string;
  getOwnedPassSource: (passId: string) => string;
}) {
  const {
    state,
    currentDay,
    currentDayPlaces,
    activeDayIndex,
    isReadonly,
    resolvePlaceById,
    getSegmentBetween,
    getStopDisplayName,
    getStopNote,
    isHotelNode,
    getOwnedPassLink,
    getOwnedPassSource,
  } = options;

  // 依目前工作台所選城市，自動帶出適用的交通套票清單（支援全部 6 大城市）。
  // 自訂目的地沒有內建套票庫，回傳空陣列，絕不顯示釜山套票。
  const cityRecommendedPasses = computed<ItineraryPassItem[]>(() => {
    const all = getRecommendedPassesFor(state.value.cityId, state.value.customDestination);
    // 票券推薦跟交通方式一致：計程車行程不推自駕租車／T-money 套用到路段，
    // 大眾運輸不推租車，自駕不推交通卡；已購買或已標記的不藏（使用者自己的資料）
    // 逐日移動方式：任一天用大眾運輸就不能藏交通卡，任一天自駕就不能藏租車
    const dayModes = new Set(state.value.days.map((d) => d.transportMode || state.value.transportMode));
    const markedIds = new Set(state.value.days.flatMap((d) => d.passIds || []));
    return all.filter((pass) => {
      if (state.value.ownedPassIds?.includes(pass.id) || markedIds.has(pass.id)) return true;
      const kind = classifyPass(pass);
      if (kind === "rental-car") return dayModes.has("car");
      if (kind === "transport-pass") return dayModes.has("transit");
      return true;
    });
  });

  // ── 交通套票「我已購買」 ──
  function isPassOwned(passId: string): boolean {
    return Boolean(state.value.ownedPassIds?.includes(passId));
  }

  function togglePassOwned(passId: string) {
    if (isReadonly.value) return;
    const list = state.value.ownedPassIds || [];
    if (list.includes(passId)) {
      state.value.ownedPassIds = list.filter((id) => id !== passId);
    } else {
      state.value.ownedPassIds = [...list, passId];
    }
  }

  // 已購票券的開啟連結：只連使用者自己貼的憑證連結；沒貼就不要跳聯盟比價頁
  function ownedPassTicketUrl(pass: ItineraryPassItem): string {
    return normalizeTicketUrl(getOwnedPassLink(pass.id));
  }

  // ── 已購票 / 預約票券（站點門票） ──
  const editingTicketIdx = ref<number | null>(null);

  watch(activeDayIndex, () => {
    editingTicketIdx.value = null;
  });

  function getStopTicket(index: number): PlaceTicketInfo | undefined {
    return currentDay.value?.tickets?.[index];
  }

  function toggleStopTicketEditor(index: number) {
    if (isReadonly.value || !currentDay.value) return;
    if (editingTicketIdx.value === index) {
      editingTicketIdx.value = null;
      return;
    }
    if (!currentDay.value.tickets) {
      currentDay.value.tickets = {};
    }
    if (!currentDay.value.tickets[index]) {
      currentDay.value.tickets[index] = {
        purchased: true,
        entryTime: "",
        note: "",
        ticketUrl: "",
      };
    }
    editingTicketIdx.value = index;
  }

  function updateStopTicket(index: number, patch: Partial<PlaceTicketInfo>) {
    if (isReadonly.value || !currentDay.value) return;
    if (!currentDay.value.tickets) {
      currentDay.value.tickets = {};
    }
    const prev = currentDay.value.tickets[index] || { purchased: true };
    currentDay.value.tickets[index] = {
      ...prev,
      ...patch,
    };
  }

  function clearStopTicket(index: number) {
    if (isReadonly.value || !currentDay.value?.tickets) return;
    delete currentDay.value.tickets[index];
    if (editingTicketIdx.value === index) {
      editingTicketIdx.value = null;
    }
  }

  // 路段級套票直接標記（唯一資料源：左側移動線、上方摘要條、右側套票卡 100% 同步）
  const openSegmentPickerIdx = ref<number | null>(null);

  function getSegmentPass(index: number): ItineraryPassItem | undefined {
    const passId = currentDay.value?.segmentPasses?.[index];
    if (!passId) return undefined;
    return cityRecommendedPasses.value.find((p) => p.id === passId);
  }

  // 交通段票券小標籤：用氣候同行卡／用JR PASS／單程票（步行不標）
  function getSegmentTicketLabel(index: number): string | null {
    const seg = getSegmentBetween(index);
    if (!seg) return null;
    const pass = getSegmentPass(index);
    const modeLabel =
      pass && classifyPass(pass) === "rental-car" && seg.displayMode === "car"
        ? "自駕"
        : seg.modeLabel;
    return segmentTicketLabel(seg.displayMode, pass, modeLabel);
  }

  function stopInfoFor(place: Place, index: number) {
    return {
      placeId: place.id,
      name: getStopDisplayName(place, index),
      category: place.category,
      tags: place.tags,
      note: getStopNote(index),
    };
  }

  // 站點票券膠囊（不用 emoji）：周遊券涵蓋寫「適用：…」，單點門票與
  // 付費景點寫「需購票…」；點膠囊開票券試算抽屜（先排再算）。
  /** 真的算進行程的票：自己標了有、或當天掛了這張 */
  const activePassIds = computed(() => [
    ...(state.value.ownedPassIds || []),
    ...(currentDay.value?.passIds || []),
  ]);

  function stopTicketStatus(place: Place, index: number) {
    return getStopTicketStatus(
      stopInfoFor(place, index),
      cityRecommendedPasses.value,
      activePassIds.value,
    );
  }

  function getStopTicketPass(place: Place, index: number): ItineraryPassItem | undefined {
    return stopTicketStatus(place, index).pass;
  }

  function getStopTicketTag(place: Place, index: number): string | null {
    if (getStopTicket(index)?.purchased) return null;
    const status = stopTicketStatus(place, index);
    // 主標籤＋補充提示一起顯示：「需購票・適用：大阪周遊卡」
    return status.label ? [status.label, status.hint].filter(Boolean).join("・") : null;
  }

  /** 補充提示（「適用：大阪周遊卡」）：主標籤之外的第二段，沒買卡時不取代主標籤 */
  function getStopTicketHint(place: Place, index: number): string | null {
    if (getStopTicket(index)?.purchased) return null;
    return stopTicketStatus(place, index).hint ?? null;
  }

  // 只找這張票真正適用的路段：景點票不綁路段、租車只綁自駕、
  // 機場接送只綁機場段、市區卡不綁機場段，不再整天無腦打包。
  function eligibleSegmentIndicesForPass(pass: ItineraryPassItem): number[] {
    const kind = classifyPass(pass);
    if (kind === "attraction-pass" || kind === "single-ticket") return [];
    const indices: number[] = [];
    for (let i = 0; i < currentDayPlaces.value.length - 1; i++) {
      const seg = getSegmentBetween(i);
      const from = currentDayPlaces.value[i];
      const to = currentDayPlaces.value[i + 1];
      if (!seg || !from || !to) continue;
      const modeLabel =
        seg.displayMode === "walk"
          ? "步行"
          : seg.displayMode === "car"
            ? (currentDay.value?.transportMode || state.value.transportMode) === "car" && !seg.overrideMode
              ? "自駕"
              : "計程車"
            : seg.modeLabel;
      const inferred = inferSegmentPass([pass], {
        modeLabel,
        fromName: getStopDisplayName(from, i),
        toName: getStopDisplayName(to, i + 1),
        distanceKm: seg.distanceKm,
        fromCity: from.cityName,
        toCity: to.cityName,
      });
      if (inferred?.id === pass.id) indices.push(i);
    }
    return indices;
  }

  function eligiblePassesForSegment(index: number): ItineraryPassItem[] {
    return cityRecommendedPasses.value.filter((pass) =>
      eligibleSegmentIndicesForPass(pass).includes(index),
    );
  }

  function setSegmentPass(index: number, passId: string | null) {
    if (isReadonly.value || !currentDay.value) return;
    if (!currentDay.value.segmentPasses) {
      currentDay.value.segmentPasses = {};
    }
    if (!passId) {
      delete currentDay.value.segmentPasses[index];
    } else {
      currentDay.value.segmentPasses[index] = passId;
    }
    openSegmentPickerIdx.value = null;
  }

  // 計算某張套票在當日已標記的移動段數
  function getPassUsedSegmentCount(passId: string): number {
    const segMap = currentDay.value?.segmentPasses || {};
    return Object.values(segMap).filter((id) => id === passId).length;
  }

  // 當日所有已標記使用的套票（由各移動段自動彙總去重）
  const currentDayPasses = computed<ItineraryPassItem[]>(() => {
    const idSet = new Set<string>(
      Object.values(currentDay.value?.segmentPasses || {}).filter(Boolean),
    );
    // 相容舊資料 passIds
    (currentDay.value?.passIds || []).forEach((id) => idSet.add(id));
    return cityRecommendedPasses.value.filter((p) => idSet.has(p.id));
  });

  function getDayPassCount(day: PlannerDay): number {
    const idSet = new Set<string>(day.passIds || []);
    Object.values(day.segmentPasses || {}).forEach((id) => {
      if (id) idSet.add(id);
    });
    return idSet.size;
  }

  function isPassMarkedOnCurrentDay(passId: string): boolean {
    return (
      getPassUsedSegmentCount(passId) > 0 ||
      Boolean(currentDay.value?.passIds?.includes(passId))
    );
  }

  // 從右側卡片點擊：若尚未套用，直接套用到當日所有移動段；若已套用，則一次移除當日此套票
  function togglePassOnCurrentDay(passId: string) {
    if (isReadonly.value || !currentDay.value) return;
    if (!currentDay.value.segmentPasses) {
      currentDay.value.segmentPasses = {};
    }

    if (isPassMarkedOnCurrentDay(passId)) {
      // 移除當日所有路段與舊 passIds 中的此套票
      Object.keys(currentDay.value.segmentPasses).forEach((key) => {
        const idx = Number(key);
        if (currentDay.value?.segmentPasses?.[idx] === passId) {
          delete currentDay.value.segmentPasses[idx];
        }
      });
      if (currentDay.value.passIds) {
        currentDay.value.passIds = currentDay.value.passIds.filter(
          (id) => id !== passId,
        );
      }
      return;
    }

    // 只套用到精準適用的路段；景點票改記當日標記，站點膠囊再逐站判斷。
    const pass = cityRecommendedPasses.value.find((candidate) => candidate.id === passId);
    const eligibleIndices = pass ? eligibleSegmentIndicesForPass(pass) : [];
    if (eligibleIndices.length > 0) {
      for (const i of eligibleIndices) {
        currentDay.value.segmentPasses[i] = passId;
      }
    } else {
      if (!Array.isArray(currentDay.value.passIds)) {
        currentDay.value.passIds = [];
      }
      currentDay.value.passIds.push(passId);
    }
  }

  // 多日券區間顯示與一鍵排入／取消：掃描整趟已標記天數
  function passMarkedDayNumbers(passId: string): number[] {
    return state.value.days
      .filter(
        (day) =>
          day.passIds?.includes(passId) ||
          Object.values(day.segmentPasses || {}).includes(passId),
      )
      .map((day) => day.dayNumber)
      .sort((a, b) => a - b);
  }

  function rangeDays(row: PassRangeRow, validDays: number): number[] {
    const start = currentDay.value?.dayNumber || 1;
    return row.suggestedDayNumbers.length > 0
      ? row.suggestedDayNumbers
      : Array.from({ length: validDays }, (_, i) => start + i).filter(
          (d) => d <= state.value.days.length,
        );
  }

  function passRangeButtonLabel(row: PassRangeRow): string {
    const marked = passMarkedDayNumbers(row.pass.id);
    if (marked.length > 0) return `✓ ${formatDayNumbers(marked)} 使用中 ×`;
    const validDays = resolvePassRule(row.pass).validDays;
    if (validDays > 1) {
      return `＋ 排入 ${formatDayNumbers(rangeDays(row, validDays))} 使用`;
    }
    return `＋ 排入 D${currentDay.value?.dayNumber || 1} 使用`;
  }

  function togglePassRange(row: PassRangeRow) {
    if (isReadonly.value) return;
    const passId = row.pass.id;
    const marked = passMarkedDayNumbers(passId);
    if (marked.length > 0) {
      // 一次取消所有已標記天數
      for (const day of state.value.days) {
        if (day.passIds) day.passIds = day.passIds.filter((id) => id !== passId);
        if (day.segmentPasses) {
          for (const key of Object.keys(day.segmentPasses)) {
            if (day.segmentPasses[Number(key)] === passId) {
              delete day.segmentPasses[Number(key)];
            }
          }
        }
      }
      return;
    }
    const validDays = resolvePassRule(row.pass).validDays;
    if (validDays <= 1) {
      togglePassOnCurrentDay(passId);
      return;
    }
    for (const dayNumber of rangeDays(row, validDays)) {
      const day = state.value.days.find((d) => d.dayNumber === dayNumber);
      if (!day) continue;
      if (!Array.isArray(day.passIds)) day.passIds = [];
      if (!day.passIds.includes(passId)) day.passIds.push(passId);
    }
  }

  // 票券只連直達商品頁；沒有已確認商品頁回傳 null，購票連結整顆隱藏
  function getPlannerPassUrl(pass: ItineraryPassItem): string | null {
    return (
      directTicketLinksFor(pass.name, `planner_${state.value.cityId}`, pass)[0]
        ?.url || null
    );
  }

  // ── 票券試算（先排再算）：整趟站點／路段精準綁定，Step 3 抽屜與
  // Step 4 採買清單共用同一份結果 ──
  function placesForDay(day: PlannerDay): Place[] {
    return day.placeIds.map((id, idx) => {
      const customName = day.stopNameOverrides?.[idx]?.trim();
      const base = resolvePlaceById(id);
      if (!base) {
        return {
          id, name: customName || "未命名站點", cityId: state.value.cityId,
          cityName: "", country: "", category: "景點", lat: 0, lng: 0,
          stayMinutes: 60, openHours: "", summary: "", estimatedCostTwd: 0, tags: [],
        } as Place;
      }
      return customName ? { ...base, name: customName } : base;
    });
  }

  // 整趟每一段交通（票券試算、規劃器交通費共用同一份）
  const tripSegments = computed<TrialSegment[]>(() =>
    state.value.days.flatMap((day) => {
      const places = placesForDay(day);
      return places.slice(0, -1).map((from, index) => {
        const to = places[index + 1];
        const segOv = day.segmentOverrides?.[index];
        // 單段改成計程車也要算計程車：以前只認開車／大眾運輸覆寫，計程車段會跟著全天的
        // 大眾運輸被當成搭車路段，算進交通券回本（見 utils/legOperator classifyLeg 依說明分類）
        const mode = effectiveSegmentMode(segOv, day.transportMode || state.value.transportMode);
        const estimate = estimateTravelMinutes(from, to, mode);
        const modeLabel =
          segOv?.mode === "walk"
            ? "步行"
            : mode === "car"
              ? (day.transportMode || state.value.transportMode) === "car" && !segOv?.mode
                ? "自駕"
                : "計程車"
              : mode === "taxi"
                ? "計程車"
                : estimate.modeLabel;
        return {
          dayNumber: day.dayNumber,
          index,
          fromName: from.name,
          toName: to.name,
          modeLabel,
          distanceKm: estimate.distanceKm,
          fromCity: from.cityName,
          toCity: to.cityName,
          fromLat: from.lat,
          fromLng: from.lng,
          toLat: to.lat,
          toLng: to.lng,
          markedPassId: day.segmentPasses?.[index],
        };
      });
    }),
  );

  const ticketTrial = computed(() => {
    const stops = state.value.days.flatMap((day) =>
      placesForDay(day).map((place, index) => ({
        dayNumber: day.dayNumber,
        index,
        placeId: place.id,
        name: place.name,
        category: place.category,
        tags: place.tags,
        note: day.stopNotes?.[index] || "",
        estimatedCostTwd: place.estimatedCostTwd,
        purchased: Boolean(day.tickets?.[index]?.purchased),
      })),
    );
    return buildTicketTrial({
      passes: cityRecommendedPasses.value,
      // 單程票用官方票價算（跟每日交通費同一份），查不到才退回粗估級距
      fareContext: {
        cityId: state.value.cityId,
        customDestination: state.value.customDestination,
        placeHint: "",
      },
      stops,
      segments: tripSegments.value,
      ownedPassIds: state.value.ownedPassIds || [],
    });
  });

  // 全程自駕／計程車（沒有一天搭大眾運輸）就不顯示票券試算入口：
  // Enjoy Pass 這類景點券也會被算進來，自駕的人看到只會困惑。
  // 已購買或已標記的券是使用者自己的資料，照常顯示。
  const showTicketTrial = computed(() => {
    if ((state.value.ownedPassIds || []).length > 0) return true;
    // 整趟自駕／計程車就隱藏：匯入行程可能殘留某天 transit 或舊 passIds，
    // 不能讓單日殘留值把入口叫回來（rbhpju56te D4 仍顯示票券試算）。
    if (state.value.transportMode === "car" || state.value.transportMode === "taxi")
      return false;
    return state.value.days.some(
      (d) => (d.transportMode || state.value.transportMode) === "transit",
    );
  });

  // Step 3 膠囊數字：建議買的券＋單買門票（已購票不算待買）
  const ticketTrialCount = computed(() =>
    showTicketTrial.value
      ? ticketTrial.value.recommended.length +
        ticketTrial.value.singleTickets.filter((item) => !item.purchased).length
      : 0,
  );

  // Step 4 採買清單：有涵蓋或已持有的券，依試算排序
  const step4PassRows = computed(() =>
    ticketTrial.value.rows.filter(
      (row) => row.coveredCount > 0 || isPassOwned(row.pass.id),
    ),
  );

  // Step 4 分區：主力跨城（擇一）／單日補漏／必備行前工具，未回本收合
  const step4PrimaryRows = computed(() =>
    step4PassRows.value.filter(
      (row) => row.category === "PRIMARY_PASS" && row.status !== "alternative" && row.status !== "not-worth",
    ),
  );
  const step4AlternativeRows = computed(() =>
    ticketTrial.value.rows.filter((row) => row.status === "alternative"),
  );
  const step4SupplementRows = computed(() =>
    step4PassRows.value.filter(
      (row) => row.category === "SUPPLEMENT_PASS" && row.status !== "not-worth",
    ),
  );
  const step4EssentialRows = computed(() =>
    step4PassRows.value.filter((row) => row.category === "ESSENTIAL"),
  );
  const step4NotWorthRows = computed(() =>
    ticketTrial.value.rows.filter(
      (row) => row.status === "not-worth" && (row.coveredCount > 0 || isPassOwned(row.pass.id)),
    ),
  );
  const step4SummaryText = computed(() => {
    const { recommendedCount, estimatedSavingsTwd, ownedCount } = ticketTrial.value.summary;
    const parts: string[] = [];
    if (ownedCount > 0) parts.push(`已購買 ${ownedCount} 張票券`);
    if (recommendedCount > 0) {
      parts.push(
        estimatedSavingsTwd > 0
          ? `依行程試算，建議再購買 ${recommendedCount} 張票券，預估省下約 NT$${estimatedSavingsTwd.toLocaleString()}（粗估）`
          : `依行程試算，建議再購買 ${recommendedCount} 張票券`,
      );
    } else if (ownedCount === 0) {
      // 自駕行程下面會列「建議買」的租車：摘要要對得上，不能寫成「單買車票就好」
      const needsRentalCar = ticketTrial.value.rows.some(
        (row) => row.kind === "rental-car" && row.coveredCount > 0 && row.status !== "owned",
      );
      parts.push(
        needsRentalCar
          ? "依行程試算，這趟先訂好租車，不用另買周遊券"
          : "依行程試算，這趟不用先買周遊券，車票、門票單買就好",
      );
    }
    return parts.join("；") + "。";
  });

  const plannerEsimGroups = computed(() =>
    buildEsimOfferGroups(
      [
        resolveDestinationCountry(state.value.cityId, state.value.customDestination),
        // 住宿不算國家證據：範例飯店可能是別國的，會混出錯誤 eSIM
        ...state.value.days.flatMap((day) =>
          placesForDay(day)
            .filter((place) => place.category !== "住宿區域" && !isHotelNode(place))
            .map((place) => place.country),
        ),
      ],
      `planner_${state.value.cityId}`,
    ),
  );

  function ticketCompareLinks(name: string) {
    return directTicketLinksFor(name, `planner_ticket_${state.value.cityId}`);
  }

  // 彙整整趟已購門票與已持有交通套票（顯示於頂部隨身票券夾）
  const ownedTicketsSummary = computed(() => {
    const items: Array<{
      key: string;
      kind: "place" | "pass";
      dayNumber?: number;
      title: string;
      entryTime?: string;
      note?: string;
      ticketUrl?: string;
      passId?: string;
      source?: string;
    }> = [];

    (state.value.ownedPassIds || []).forEach((passId) => {
      const pass = cityRecommendedPasses.value.find((p) => p.id === passId);
      if (pass) {
        items.push({
          key: `pass-${passId}`,
          kind: "pass",
          title: pass.name.split("（")[0],
          note: pass.useDays,
          ticketUrl: normalizeTicketUrl(getOwnedPassLink(passId)),
          passId,
          source: getOwnedPassSource(passId),
        });
      }
    });

    state.value.days.forEach((day) => {
      if (!day.tickets) return;
      Object.entries(day.tickets).forEach(([idxStr, ticket]) => {
        if (!ticket?.purchased) return;
        const placeId = day.placeIds[Number(idxStr)];
        const place = placeId ? resolvePlaceById(placeId) : undefined;
        if (!place) return;
        items.push({
          key: `d${day.dayNumber}-${idxStr}`,
          kind: "place",
          dayNumber: day.dayNumber,
          title: place.name,
          entryTime: ticket.entryTime,
          note: ticket.note,
          ticketUrl: normalizeTicketUrl(ticket.ticketUrl),
        });
      });
    });

    return items;
  });

  return {
    cityRecommendedPasses,
    isPassOwned,
    togglePassOwned,
    ownedPassTicketUrl,
    editingTicketIdx,
    getStopTicket,
    toggleStopTicketEditor,
    updateStopTicket,
    clearStopTicket,
    openSegmentPickerIdx,
    getSegmentPass,
    getSegmentTicketLabel,
    getStopTicketPass,
    getStopTicketTag,
    getStopTicketHint,
    tripSegments,
    eligibleSegmentIndicesForPass,
    eligiblePassesForSegment,
    setSegmentPass,
    getPassUsedSegmentCount,
    currentDayPasses,
    getDayPassCount,
    isPassMarkedOnCurrentDay,
    togglePassOnCurrentDay,
    passMarkedDayNumbers,
    passRangeButtonLabel,
    togglePassRange,
    getPlannerPassUrl,
    placesForDay,
    ticketTrial,
    showTicketTrial,
    ticketTrialCount,
    step4PassRows,
    step4PrimaryRows,
    step4AlternativeRows,
    step4SupplementRows,
    step4EssentialRows,
    step4NotWorthRows,
    step4SummaryText,
    plannerEsimGroups,
    ticketCompareLinks,
    ownedTicketsSummary,
  };
}
