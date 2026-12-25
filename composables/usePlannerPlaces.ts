// 規劃器的景點資料：站點 id 怎麼查到地點、推薦清單從哪來、自訂目的地的 AI 景點何時去抓。
// 從 pages/planner/[id].vue 拆出，行為不變。
import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import type { Place, PlannerState } from '~/types/travel'
import { getPlaceById, getPlacesByCity } from '~/data/places'
import { getRecommendedPlacesForDestination, getRecommendedPoolPlaces } from '~/data/recommendedPlaces'
import { isPlaceholderHotelId } from '~/data/sampleHotels'
import { aiPlacesFor, mergeAiPlaces } from '~/utils/aiCityPlaces'
import { fetchAiCityPlaces } from '~/utils/autoGenerateTrip'

/** 景點查詢與推薦清單（只讀 state，不改資料） */
export function usePlannerPlaceCatalog(state: Ref<PlannerState>) {
  // 同時支援查詢內建地點庫、使用者自訂景點與本趟多間下榻飯店（自訂覆寫優先，支援原地補定位）
  function resolvePlaceById(id: string): Place | undefined {
    if (state.value.hotel && state.value.hotel.id === id) {
      return state.value.hotel
    }
    const matchedStay = state.value.hotels?.find((h) => h.place.id === id)
    if (matchedStay) return matchedStay.place
    return (
      state.value.customPlaces?.find((p) => p.id === id) ||
      getPlaceById(id) ||
      // 推薦池的站（橫濱、春日部…）不在 PLACES：站點總覽「加進我的行程」會帶這種 id 進來
      getRecommendedPoolPlaces().find((p) => p.id === id)
    )
  }

  // 景點池（換站、換一批、下雨換室內用）：自訂城市只用自己的 AI 景點，絕不撈借用 cityId 的內建城市景點
  function placePool(): Place[] {
    return state.value.customDestination
      ? (state.value.customPlaces || [])
      : getPlacesByCity(state.value.cityId)
  }

  // 推薦清單：內建資料（含自訂文字對得上的內建城市群組）＋這個自訂目的地的 AI 景點
  const builtinRecommendedPlaces = computed(() =>
    getRecommendedPlacesForDestination(state.value.cityId, state.value.customDestination),
  )
  const currentAiPlaces = computed(() =>
    aiPlacesFor(state.value.customPlaces, state.value.customDestination || ''),
  )
  const recommendedPlaces = computed(() => {
    const builtin = builtinRecommendedPlaces.value
    if (!currentAiPlaces.value.length) return builtin
    const seen = new Set(builtin.map((p) => p.id))
    return [...builtin, ...currentAiPlaces.value.filter((p) => !seen.has(p.id))]
  })

  // 這趟行程既有地點（自訂站點＋住宿），給加景點搜尋用
  const tripExistingPlaces = computed<Place[]>(() => {
    const seen = new Set<string>()
    const seenNames = new Set<string>()
    const list: Place[] = []
    for (const place of [
      ...(state.value.customPlaces || []),
      ...(state.value.hotels || []).map((h) => h.place),
    ]) {
      if (!place || isPlaceholderHotelId(place.id) || place.id.startsWith('hotel-sample-')) continue
      const nameKey = place.name.trim().toLowerCase()
      if (!seen.has(place.id) && !seenNames.has(nameKey)) {
        seen.add(place.id)
        seenNames.add(nameKey)
        list.push(place)
      }
    }
    return list
  })

  return {
    resolvePlaceById,
    placePool,
    builtinRecommendedPlaces,
    currentAiPlaces,
    recommendedPlaces,
    tripExistingPlaces,
  }
}

export interface AiCityPlacesLoaderOptions {
  state: Ref<PlannerState>
  isReadonly: Readonly<Ref<boolean>>
  /** 頁面還在載入行程時先不抓 */
  isInitialLoading: Readonly<Ref<boolean>>
  builtinRecommendedPlaces: Readonly<Ref<Place[]>>
  currentAiPlaces: Readonly<Ref<Place[]>>
  /** 以下測試用 */
  fetchPlaces?: (destination: string) => Promise<Place[]>
  isClient?: boolean
  delayMs?: number
}

// 自訂目的地還沒有 AI 景點（剛改目的地，或建立行程時那次沒抓到）：停止輸入 1 秒後自動抓一次，
// 加進 customPlaces 當推薦清單。已排進行程的站不動；舊目的地沒用到的 AI 景點會被換掉。
// 同一個目的地這次開頁面只自動試一次，失敗時可按「重試」。
export function useAiCityPlacesLoader(opts: AiCityPlacesLoaderOptions) {
  const { state, isReadonly, isInitialLoading, builtinRecommendedPlaces, currentAiPlaces } = opts
  const fetchPlaces = opts.fetchPlaces ?? fetchAiCityPlaces
  const isClient = opts.isClient ?? Boolean(import.meta.client)
  const delayMs = opts.delayMs ?? 1000

  const aiPlacesStatus = ref<'idle' | 'loading' | 'failed'>('idle')
  const aiPlacesTried = new Set<string>()
  let aiPlacesTimer: ReturnType<typeof setTimeout> | null = null
  let aiPlacesSeq = 0

  function needsAiPlaces(dest: string): boolean {
    if (!dest) return false
    // 自訂文字是內建城市（例如「濟州島」「日本北九州」）時用查證過的內建資料，不需要 AI
    if (builtinRecommendedPlaces.value.length > 0) return false
    return currentAiPlaces.value.length === 0
  }

  async function loadAiPlacesFor(dest: string) {
    const seq = ++aiPlacesSeq
    aiPlacesTried.add(dest)
    aiPlacesStatus.value = 'loading'
    const fetched = await fetchPlaces(dest)
    if (seq !== aiPlacesSeq) return
    if (isReadonly.value || (state.value.customDestination || '').trim() !== dest) {
      aiPlacesStatus.value = 'idle'
      return
    }
    if (!fetched.length) {
      aiPlacesStatus.value = 'failed'
      return
    }
    const usedIds = new Set(state.value.days.flatMap((d) => d.placeIds))
    state.value.customPlaces = mergeAiPlaces(state.value.customPlaces, dest, fetched, usedIds)
    aiPlacesStatus.value = 'idle'
  }

  function retryAiPlaces() {
    const dest = (state.value.customDestination || '').trim()
    if (isReadonly.value || !needsAiPlaces(dest)) return
    void loadAiPlacesFor(dest)
  }

  watch(
    () => [(state.value.customDestination || '').trim(), currentAiPlaces.value.length, isInitialLoading.value] as const,
    ([dest, , loading]) => {
      if (aiPlacesTimer) clearTimeout(aiPlacesTimer)
      if (loading || isReadonly.value || !isClient || !needsAiPlaces(dest)) {
        if (!needsAiPlaces(dest)) aiPlacesStatus.value = 'idle'
        return
      }
      if (aiPlacesTried.has(dest)) return
      aiPlacesTimer = setTimeout(() => void loadAiPlacesFor(dest), delayMs)
    },
    { immediate: true },
  )
  onScopeDispose(() => {
    if (aiPlacesTimer) clearTimeout(aiPlacesTimer)
  })

  return { aiPlacesStatus, retryAiPlaces }
}
