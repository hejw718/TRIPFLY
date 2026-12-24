import { computed, ref, watch, type Ref } from "vue";
import type { CityId, Place } from "~/types/travel";
import { getDestinationTimezoneInfo } from "~/utils/destination";
import {
  isWithinForecast,
  summarizeDayWeather,
  tripDayYmd,
  type DayWeatherSummary,
  type ForecastPoint,
} from "~/utils/dayWeather";

// 某一天白天的天氣預報（規劃器提醒、出門手冊共用；規則見 utils/dayWeather.ts）。
// 只在出發前 9 天內查；送出去的只有當天第一個有座標的站四捨五入到 0.1 度（約 10 公里）。
const forecasts = ref<Record<string, ForecastPoint[]>>({});
const pending = new Set<string>();

export function useDayWeather(opts: {
  startDate: Ref<string | undefined>;
  dayNumber: Ref<number>;
  cityId: Ref<CityId | undefined>;
  customDestination: Ref<string | undefined | null>;
  places: Ref<Place[]>;
}) {
  const dayYmd = computed(() => tripDayYmd(opts.startDate.value, opts.dayNumber.value || 1));
  const anchorKey = computed(() => {
    if (!isWithinForecast(dayYmd.value)) return null;
    const p = opts.places.value.find(
      (x) => Number.isFinite(x.lat) && Number.isFinite(x.lng) && (x.lat !== 0 || x.lng !== 0),
    );
    return p ? `${p.lat.toFixed(1)},${p.lng.toFixed(1)}` : null;
  });

  watch(
    anchorKey,
    async (key) => {
      // 只在瀏覽器查：伺服器端渲染不打外部服務，也不讓暫存跨使用者共用
      if (import.meta.server || !key || forecasts.value[key] || pending.has(key)) return;
      pending.add(key);
      const [lat, lng] = key.split(",");
      try {
        const res = await $fetch<{ ok: boolean; points: ForecastPoint[] }>("/api/weather", { query: { lat, lng } });
        if (res?.ok) forecasts.value = { ...forecasts.value, [key]: res.points };
      } catch {
        // 查不到就不顯示
      } finally {
        pending.delete(key);
      }
    },
    { immediate: true },
  );

  const summary = computed<DayWeatherSummary | null>(() => {
    const key = anchorKey.value;
    const points = key ? forecasts.value[key] : undefined;
    if (!points || !dayYmd.value || !opts.cityId.value) return null;
    const offset = getDestinationTimezoneInfo(opts.cityId.value, opts.customDestination.value).offsetHours;
    return offset === null ? null : summarizeDayWeather(points, dayYmd.value, offset);
  });

  return { summary };
}
