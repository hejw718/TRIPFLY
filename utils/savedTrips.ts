// 規劃頁「切換行程」清單與載入流程用的純函式，從 pages/planner/[id].vue 拆出。
import type { PlannerState } from '~/types/travel'
import { isPureEmptyAccountRecord, type AccountTripLike, type MyTripSummary } from '~/utils/myTrips'

export interface SavedTripSummary {
  id: string
  editKey?: string
  title: string
  cityId: string
  daysCount: number
  stopsCount: number
  startDate?: string
  isCloud: boolean
  fromAccount?: boolean
}

export interface AccountTripInput extends AccountTripLike {
  cityId: string
  daysCount: number
  startDate?: string
}

/**
 * 合併這台裝置存過的行程與 Google 帳號裡的跨裝置行程：
 * 帳號紀錄蓋過本機（缺的欄位用本機補）、帳號的純空白紀錄略過；
 * 目前這份排第一，其次帳號行程，其餘維持原順序（本機掃描已是最近編輯在前）。
 */
export function mergeSavedTrips(input: {
  local: MyTripSummary[]
  account: AccountTripInput[]
  publishedIds: Set<string>
  activeId: string
  readEditKey: (id: string) => string | undefined
}): SavedTripSummary[] {
  const byId = new Map<string, SavedTripSummary>()
  for (const trip of input.local) {
    byId.set(trip.id, {
      id: trip.id,
      editKey: input.readEditKey(trip.id),
      title: trip.title,
      cityId: trip.cityId,
      daysCount: trip.daysCount,
      stopsCount: trip.stopsCount,
      startDate: trip.startDate,
      isCloud: trip.isCloud,
    })
  }

  for (const acc of input.account) {
    // 帳號裡的純空白紀錄不進正式列表（與我的行程同一判斷）
    if (isPureEmptyAccountRecord(acc, input.publishedIds)) continue
    const existing = byId.get(acc.id)
    byId.set(acc.id, {
      id: acc.id,
      editKey: acc.editKey || existing?.editKey,
      title: acc.title || existing?.title || '未命名行程',
      cityId: acc.cityId || existing?.cityId || 'busan',
      daysCount: acc.daysCount || existing?.daysCount || 1,
      stopsCount: acc.stopsCount ?? existing?.stopsCount ?? 0,
      startDate: acc.startDate || existing?.startDate,
      isCloud: true,
      fromAccount: true,
    })
  }

  const list = Array.from(byId.values())
  list.sort((a, b) => {
    if (a.id === input.activeId) return -1
    if (b.id === input.activeId) return 1
    if (Boolean(a.fromAccount) !== Boolean(b.fromAccount)) {
      return a.fromAccount ? -1 : 1
    }
    return 0
  })
  return list
}

/**
 * 空白草稿的「實質編輯」指紋：標題、日期、目的地、天數、交通、住宿、航班、風格、成員任一變了才算編輯。
 * 預設成員（2 位大人）被畫面補上不算實質編輯，與未填等同。
 */
export function draftFingerprint(s: PlannerState): string {
  return JSON.stringify({
    title: s.title,
    startDate: s.startDate,
    cityId: s.cityId,
    customDestination: s.customDestination || '',
    days: s.days.length,
    transportMode: s.transportMode,
    hotels: s.hotels?.length || 0,
    flight: s.flight?.arrivalTime || s.flight?.departureTime || '',
    styles: s.travelStyles?.length || 0,
    members:
      s.members &&
      (s.members.adults !== 2 ||
        s.members.seniors ||
        s.members.teens ||
        s.members.kids ||
        s.members.toddlers)
        ? s.members
        : null,
  })
}

/** 共編金鑰：優先讀 URL Hash（#key=），向下相容舊的 ?key= */
export function parseIncomingEditKey(hash: string, queryKey: unknown): string {
  const hashKeyMatch = hash.match(/(?:^#|&)key=([^&]+)/)
  const keyFromHash = hashKeyMatch ? decodeURIComponent(hashKeyMatch[1]).trim() : ''
  const keyFromQuery = typeof queryKey === 'string' ? queryKey.trim() : ''
  return keyFromHash || keyFromQuery
}

/**
 * 「從我的行程移除」確認框文案（規劃頁切換行程、我的行程頁共用）。
 * 移除只清這台裝置與帳號清單；雲端行程本身不刪，拿到共編連結的人還打得開。
 * 只存在這台裝置的（沒有雲端副本）移除後才是真的找不回來。
 */
export function removeTripConfirmCopy(
  trip: {
    title: string
    daysCount?: number
    stopsCount?: number
    isCloud?: boolean
    editKey?: string
  },
  options: { justUnpublished?: boolean } = {},
): { title: string; message: string; confirmLabel: string; cancelLabel: string } {
  const size =
    typeof trip.daysCount === 'number' && typeof trip.stopsCount === 'number'
      ? `（${trip.daysCount} 天・${trip.stopsCount} 站）`
      : ''
  const hasCloudCopy = Boolean(trip.isCloud || trip.editKey)
  const message = hasCloudCopy
    ? `「${trip.title}」${size}會從這台裝置和你的帳號清單移除。雲端上的行程不會刪除：拿到共編連結的旅伴還是打得開，你也能用共編連結再開回來。`
    : `「${trip.title}」${size}只存在這台裝置，移除後就找不回來了。`
  if (options.justUnpublished) {
    // 先下架、再問要不要移除：下架已經生效，按取消＝保留行程（只是不再公開），要講清楚
    return {
      title: '已下架，要一併從我的行程移除嗎？',
      message: hasCloudCopy
        ? `「${trip.title}」已經下架，其他人看不到公開頁了。要一併移除的話，會從這台裝置和你的帳號清單拿掉（雲端行程不刪，共編連結還打得開）。選「保留行程」就留在你的清單裡，之後還能再公開分享。`
        : `「${trip.title}」已經下架，其他人看不到公開頁了。這份行程只存在這台裝置，移除後就找不回來；選「保留行程」就留在你的清單裡，之後還能再公開分享。`,
      confirmLabel: '移除',
      cancelLabel: '保留行程',
    }
  }
  return {
    title: '從我的行程移除？',
    message,
    confirmLabel: '移除',
    cancelLabel: '取消',
  }
}

/** 上架中的行程要先下架才能從清單移除 */
export function unpublishBeforeRemoveCopy(title: string): { title: string; message: string; confirmLabel: string } {
  return {
    title: '這份行程上架中',
    message: `「${title}」目前公開上架中，先下架才能從清單移除。下架後其他人就看不到公開頁了，行程本身還在。`,
    confirmLabel: '先下架',
  }
}
