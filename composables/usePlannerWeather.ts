import { computed, ref, watch, type Ref } from "vue";
import type { Place, PlannerState } from "~/types/travel";
import { getDestinationTimezoneInfo } from "~/utils/destination";
import {
  isWithinForecast,
  rainAlert,
  summarizeDayWeather,
  tripDayYmd,
  type ForecastPoint,
} from "~/utils/dayWeather";

// 這天預報會下雨就在行程提醒裡說（見 utils/dayWeather.ts）。
// 只在出發前 9 天內查；送出去的只有當天第一個有座標的站四捨五入到 0.1 度（約 10 公里）。
export function usePlannerWeather(opts: {
  state: Ref<PlannerState>;
  currentDay: Ref<PlannerState["days"][number] | undefined>;
  currentDayPlaces: Ref<Place[]>;
  /** 下雨會受影響、可以換室內的站 */
  outdoorNames: Ref<string[]>;
}) {
  const forecasts = ref<Record<string, ForecastPoint[]>>({});
  const pending = new Set<string>();

  const dayYmd = computed(() => tripDayYmd(opts.state.value.startDate, opts.currentDay.value?.dayNumber || 1));
  const anchorKey = computed(() => {
    if (!isWithinForecast(dayYmd.value)) return null;
    const p = opts.currentDayPlaces.value.find(
      (x) => Number.isFinite(x.lat) && Number.isFinite(x.lng) && (x.lat !== 0 || x.lng !== 0),
    );
    return p ? `${p.lat.toFixed(1)},${p.lng.toFixed(1)}` : null;
  });

  watch(
    anchorKey,
    async (key) => {
      if (!key || forecasts.value[key] || pending.has(key)) return;
      pending.add(key);
      const [lat, lng] = key.split(",");
      try {
        const res = await $fetch<{ ok: boolean; points: ForecastPoint[] }>("/api/weather", { query: { lat, lng } });
        if (res?.ok) forecasts.value = { ...forecasts.value, [key]: res.points };
      } catch {
        // 查不到就不提醒
      } finally {
        pending.delete(key);
      }
    },
    { immediate: true },
  );

  const weatherAlert = computed(() => {
    const key = anchorKey.value;
    const points = key ? forecasts.value[key] : undefined;
    const offset = getDestinationTimezoneInfo(opts.state.value.cityId, opts.state.value.customDestination).offsetHours;
    if (!points || !dayYmd.value || offset === null) return null;
    return rainAlert(summarizeDayWeather(points, dayYmd.value, offset), opts.outdoorNames.value);
  });

  return { weatherAlert };
}
