<script setup lang="ts">
import {
  EMPTY_DRAFT_TTL_DAYS,
  formatLastEdited,
  isPureEmptyAccountRecord,
  listMyTrips,
  notifyMyTripsChanged,
  refreshMyTripsFromCloud,
  scanEmptyDrafts,
  type MyTripSummary,
} from '~/utils/myTrips'
import { coverPlaceholder, getDestinationCover, inferDestinationLabel } from '~/utils/cityCover'
import ConfirmDialog from '~/components/ui/ConfirmDialog.vue'
import ManualCopySheet from '~/components/ui/ManualCopySheet.vue'
import { copyText } from '~/utils/clipboard'
import { removeTripConfirmCopy, unpublishBeforeRemoveCopy } from '~/utils/savedTrips'
import CreateTripSheet from '~/components/planner/CreateTripSheet.vue'

// 我的行程列表：這台裝置存過的全部行程（本機草稿＋雲端共編），最近編輯排最前
useSeoMeta({
  title: '我的行程',
  description: '你存過的全部行程都在這裡，一點就打開繼續排。'
})
useHead({ meta: [{ name: 'robots', content: 'noindex' }] })

const trips = ref<MyTripSummary[]>([])
const loaded = ref(false)
const searchQuery = ref('')
const copiedTripId = ref('')
// 自動複製失敗時改開手動複製
const manualCopyText = ref('')
const openMenuTripId = ref('')
// 「＋ 新增行程」先選建立方式：依喜好自動排或空白開始
const showCreateTrip = ref(false)
const {
  user: authUser,
  loaded: authLoaded,
  accountTrips,
  nickname,
  published: myPublished,
  fetchMe,
  fetchPublished,
  unpublish,
  loginWithGoogle,
  removeTripFromAccount,
} = useAuth()

const publishedIds = computed(
  () => new Set(myPublished.value.map((item) => item.sourcePlannerId)),
)
// 上架狀態標示：卡片一眼看出哪些已上架、哪些還沒（登入後才知道上架清單）
const publishedByTripId = computed(
  () => new Map(myPublished.value.map((item) => [item.sourcePlannerId, item])),
)
const statusFilter = ref<'all' | 'published' | 'unpublished'>('all')
const publishedCount = computed(
  () => trips.value.filter((trip) => publishedIds.value.has(trip.id)).length,
)
// 可清理的空行程份數（純空白、未分享、未上架；有實質內容的不算）
const emptyDraftCount = ref(0)
function refreshEmptyDraftCount() {
  emptyDraftCount.value = scanEmptyDrafts(accountTrips.value, publishedIds.value).ids.length
}

// 合併這台裝置的行程＋帳號裡的行程（換手機登入也看得到）
function mergeAccountTrips() {
  const local = listMyTrips()
  const byId = new Map(local.map((trip) => [trip.id, trip]))
  for (const acc of accountTrips.value) {
    // 帳號裡的純空白紀錄不進正式列表（一鍵清理／7 天自動清理處理）
    if (isPureEmptyAccountRecord(acc, publishedIds.value)) continue
    const existing = byId.get(acc.id)
    byId.set(acc.id, {
      id: acc.id,
      title: acc.title || existing?.title || '未命名行程',
      cityId: (acc.cityId || existing?.cityId || 'busan') as MyTripSummary['cityId'],
      destination: existing?.destination || acc.cityId || '自訂目的地',
      daysCount: acc.daysCount || existing?.daysCount || 1,
      stopsCount: acc.stopsCount ?? existing?.stopsCount ?? 0,
      startDate: acc.startDate || existing?.startDate,
      endDate: existing?.endDate,
      updatedAt: acc.updatedAt || existing?.updatedAt,
      isCloud: true,
      editKey: acc.editKey || existing?.editKey,
    })
  }
  trips.value = [...byId.values()].sort((a, b) =>
    (b.updatedAt || '').localeCompare(a.updatedAt || ''),
  )
}

onMounted(async () => {
  trips.value = listMyTrips()
  loaded.value = true
  refreshEmptyDraftCount()
  await fetchMe()
  if (authUser.value) {
    await fetchPublished()
    // 帳號裡滿 7 天沒動的純空白紀錄自動清理（已分享／上架中／有實質內容的不動）
    const expired = accountTrips.value.filter(
      (acc) =>
        isPureEmptyAccountRecord(acc, publishedIds.value) &&
        acc.updatedAt &&
        Date.now() - Date.parse(acc.updatedAt) > EMPTY_DRAFT_TTL_DAYS * 24 * 60 * 60 * 1000,
    )
    for (const acc of expired) {
      await removeTripFromAccount(acc.id)
    }
    mergeAccountTrips()
    refreshEmptyDraftCount()
  }
  // 雲端行程可能在別台裝置／共編被改過：向伺服器刷新站數與更新時間，
  // 不要只看這台裝置的舊副本（會出現站數少一站、尚無編輯紀錄）
  const refreshed = await refreshMyTripsFromCloud(trips.value)
  if (refreshed) {
    if (authUser.value) mergeAccountTrips()
    else trips.value = listMyTrips()
  }
})

// 破壞性刪除／下架一律先跳確認對話框（白話寫明刪的是什麼），確認後才真的刪
interface PendingConfirm {
  title: string
  message: string
  confirmLabel: string
  cancelLabel?: string
  action: () => void | Promise<void>
}
const pendingConfirm = ref<PendingConfirm | null>(null)

function askConfirm(
  title: string,
  message: string,
  confirmLabel: string,
  action: () => void | Promise<void>,
  cancelLabel?: string,
) {
  pendingConfirm.value = { title, message, confirmLabel, action, cancelLabel }
}

async function handlePendingConfirm() {
  const pending = pendingConfirm.value
  pendingConfirm.value = null
  if (pending) {
    await pending.action()
    await nextTick()
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
  }
}

const unpublishingSlug = ref('')
function handleUnpublish(slug: string, title: string) {
  askConfirm(
    '下架這篇公開行程？',
    `「${title}」下架後其他人就看不到了，你的行程本身不會被刪。`,
    '下架',
    async () => {
      unpublishingSlug.value = slug
      await unpublish(slug)
      unpublishingSlug.value = ''
    },
  )
}

function handleDeleteTrip(trip: MyTripSummary, options: { justUnpublished?: boolean } = {}) {
  openMenuTripId.value = ''
  // 上架中的行程不能直接刪：公開快照會變孤兒。先下架，下架後再跳刪除確認。
  const live = myPublished.value.find((item) => item.sourcePlannerId === trip.id)
  if (live) {
    const copy = unpublishBeforeRemoveCopy(trip.title)
    askConfirm(
      copy.title,
      copy.message,
      copy.confirmLabel,
      async () => {
        unpublishingSlug.value = live.slug
        const ok = await unpublish(live.slug)
        unpublishingSlug.value = ''
        // 下架後再問一次要不要移除；文案說明已下架、取消＝保留行程
        if (ok) handleDeleteTrip(trip, { justUnpublished: true })
      },
    )
    return
  }
  // 只從這台裝置與帳號清單移除；雲端行程本身不刪（共編連結還打得開）
  const copy = removeTripConfirmCopy(trip, options)
  askConfirm(
    copy.title,
    copy.message,
    copy.confirmLabel,
    async () => {
      try {
        localStorage.removeItem(`tripfly_planner_v2_${trip.id}`)
        localStorage.removeItem(`tripfly_edit_key_${trip.id}`)
      } catch {
        // 忽略無痕模式錯誤
      }
      notifyMyTripsChanged()
      await removeTripFromAccount(trip.id, { remember: true })
      trips.value = trips.value.filter((item) => item.id !== trip.id)
    },
    copy.cancelLabel,
  )
}

// 一鍵清理空行程：只清純空白（0 站、未命名、無實質內容），
// 已分享／上架中／有實質內容的受保護不動。先跳確認列份數，確認才刪。
function handleCleanupEmptyDrafts() {
  const scan = scanEmptyDrafts(accountTrips.value, publishedIds.value)
  if (scan.ids.length === 0) {
    refreshEmptyDraftCount()
    return
  }
  askConfirm(
    '清理空行程？',
    `有 ${scan.ids.length} 份空行程（0 站、未命名、還沒填任何內容）會被刪除，之後就找不回來了。已分享、上架中和有內容的行程不會被動到。`,
    `清理 ${scan.ids.length} 份`,
    async () => {
      for (const id of scan.ids) {
        try {
          localStorage.removeItem(`tripfly_planner_v2_${id}`)
          localStorage.removeItem(`tripfly_edit_key_${id}`)
        } catch {
          // 忽略無痕模式錯誤
        }
      }
      notifyMyTripsChanged()
      for (const id of scan.accountIds) {
        await removeTripFromAccount(id)
      }
      if (authUser.value) mergeAccountTrips()
      else trips.value = listMyTrips()
      refreshEmptyDraftCount()
    },
  )
}

const filteredTrips = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return trips.value.filter((trip) => {
    if (statusFilter.value === 'published' && !publishedIds.value.has(trip.id)) return false
    if (statusFilter.value === 'unpublished' && publishedIds.value.has(trip.id)) return false
    if (!q) return true
    return (
      trip.title.toLowerCase().includes(q) ||
      trip.destination.toLowerCase().includes(q)
    )
  })
})

function dateRangeLabel(trip: MyTripSummary): string {
  if (!trip.startDate) return '日期未定'
  if (!trip.endDate || trip.endDate === trip.startDate) return trip.startDate
  return `${trip.startDate} ～ ${trip.endDate}`
}

function tripCover(trip: MyTripSummary): string {
  // 自訂目的地優先看目的地／標題，不能只看可能仍是預設值的 cityId，
  // 否則紐西蘭行程會被套上釜山封面。
  return getDestinationCover(`${trip.title} ${trip.destination}`, trip.cityId)
}

// 照片載入失敗改用文字封面（圖上已寫城市名），封面左下就不再疊一次城市名
const failedCoverIds = ref(new Set<string>())
function handleCoverError(event: Event, trip: MyTripSummary) {
  const img = event.target as HTMLImageElement
  const fallback = coverPlaceholder(`${trip.title} ${trip.destination}`)
  if (img.src !== fallback) img.src = fallback
  if (!failedCoverIds.value.has(trip.id)) failedCoverIds.value = new Set([...failedCoverIds.value, trip.id])
}
function hasPhotoCover(trip: MyTripSummary) {
  return !tripCover(trip).startsWith('data:') && !failedCoverIds.value.has(trip.id)
}

async function copyCollabLink(trip: MyTripSummary) {
  if (!trip.editKey || !import.meta.client) return
  const url = `${window.location.origin}/planner/${trip.id}#key=${encodeURIComponent(trip.editKey)}`
  if (await copyText(url)) {
    copiedTripId.value = trip.id
    setTimeout(() => {
      if (copiedTripId.value === trip.id) copiedTripId.value = ''
    }, 3000)
  } else {
    manualCopyText.value = url
  }
}
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-5xl px-4 pb-16 pt-8 sm:px-8">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="font-editorial text-2xl sm:text-3xl font-bold text-[#1E3240]">
          我的行程
          <span v-if="loaded" class="font-mono-num text-base text-[#7B91A1]">
            （{{ trips.length }} 份）
          </span>
        </h1>
        <p class="mt-1 text-sm text-[#5D7485]">
          最近編輯的排最前面。<template v-if="authUser">已登入{{ nickname ? `，公開分享署名「${nickname}」` : '' }}，換手機也找得到。</template>
        </p>
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <button
          v-if="loaded && emptyDraftCount > 0"
          type="button"
          class="btn btn-pill shrink-0 inline-flex items-center font-medium btn-h-md text-[#5D7485]"
          @click="handleCleanupEmptyDrafts"
        >
          清理空行程（{{ emptyDraftCount }} 份）
        </button>
        <!-- 空狀態時標題旁不放新增行程，避免跟空狀態卡的主按鈕重複 -->
        <button
          v-if="loaded && trips.length > 0"
          type="button"
          class="btn btn-brand btn-pill shrink-0 inline-flex items-center font-medium btn-h-md"
          @click="showCreateTrip = true"
        >
          ＋ 新增行程
        </button>
      </div>
    </div>

    <!-- 訪客軟提示（有行程時）：不登入也能排，登入後換手機也找得到 -->
    <div
      v-if="authLoaded && !authUser && loaded && trips.length > 0"
      class="mt-5 flex flex-wrap items-center gap-2 rounded-2xl border border-[#D7E1E8] bg-[#F4F7F9] px-4 py-3 text-sm text-[#3C5464]"
    >
      <span class="min-w-0 flex-1 basis-56">
        現在只看得到這台裝置存的行程。登入後行程會存進你的帳號，換手機也找得到。
      </span>
      <button
        type="button"
        class="shrink-0 rounded-full border border-[#C9D6DF] bg-white px-5 font-medium text-[#1E3240] transition-colors hover:border-[#1E3240] btn-h-md"
        @click="loginWithGoogle('/my-trips')"
      >
        用 Google 登入
      </button>
    </div>

    <div v-if="loaded && (trips.length > 6 || publishedCount > 0)" class="mt-5 flex flex-wrap items-center gap-2">
      <label class="sr-only" for="my-trips-search">搜尋我的行程</label>
      <input
        v-if="trips.length > 6"
        id="my-trips-search"
        v-model="searchQuery"
        type="search"
        placeholder="搜尋行程名稱或目的地，例如：釜山、四國"
        class="min-h-[44px] min-w-0 flex-1 basis-64 rounded-full border border-[#C9D6DF] bg-white px-5 py-2.5 text-sm text-[#1E3240] placeholder:text-[#8FA4B3] focus:border-[#1E3240] focus:outline-none"
      />
      <!-- 上架狀態篩選：有上架過的行程才需要分（全部都沒上架時篩選沒意義） -->
      <div v-if="authUser && publishedCount > 0" class="flex flex-wrap gap-2" role="group" aria-label="依上架狀態篩選">
        <button
          v-for="option in [
            { value: 'all', label: `全部（${trips.length}）` },
            { value: 'published', label: `已上架（${publishedCount}）` },
            { value: 'unpublished', label: `未上架（${trips.length - publishedCount}）` },
          ] as const"
          :key="option.value"
          type="button"
          class="rounded-full px-4 font-medium transition-colors btn-h-sm"
          :class="
            statusFilter === option.value
              ? 'bg-[#1E3240] text-white'
              : 'border border-[#C9D6DF] bg-white text-[#3C5464] hover:border-[#1E3240]'
          "
          :aria-pressed="statusFilter === option.value"
          @click="statusFilter = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </div>

    <!-- 空狀態 -->
    <div
      v-if="loaded && trips.length === 0"
      class="mt-8 paper-panel px-6 py-12 text-center space-y-3"
    >
      <p class="font-editorial text-lg font-bold text-[#1E3240]">
        還沒有存過的行程
      </p>
      <p class="text-sm text-[#5D7485]">
        依同行成員和想玩的類型自動排，或從空白開始排都可以。
      </p>
      <div class="flex flex-wrap justify-center gap-2.5 pt-1">
        <button
          type="button"
          class="btn btn-brand btn-pill inline-flex items-center font-medium btn-h-md"
          @click="showCreateTrip = true"
        >
          ＋ 新增行程
        </button>
        <NuxtLink
          to="/itinerary"
          class="inline-flex items-center rounded-full border border-[#1E3240] px-6 font-medium text-[#1E3240] transition-colors hover:bg-[#1E3240] hover:text-white btn-h-md"
        >
          看行程攻略 →
        </NuxtLink>
      </div>
    </div>

    <!-- 訪客軟提示（空狀態）：輕量化放卡片下方，畫面只留一顆深色主按鈕 -->
    <div
      v-if="authLoaded && !authUser && loaded && trips.length === 0"
      class="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-[#D7E1E8] bg-[#F4F7F9] px-4 py-3 text-sm text-[#3C5464]"
    >
      <span class="min-w-0 flex-1 basis-56">
        免登入就能先排。登入後行程會存進你的帳號，換手機也找得到。
      </span>
      <button
        type="button"
        class="shrink-0 rounded-full border border-[#C9D6DF] bg-white px-5 font-medium text-[#1E3240] transition-colors hover:border-[#1E3240] btn-h-md"
        @click="loginWithGoogle('/my-trips')"
      >
        用 Google 登入
      </button>
    </div>

    <!-- 搜尋無結果 -->
    <p
      v-else-if="loaded && trips.length > 0 && filteredTrips.length === 0"
      class="mt-8 text-center text-sm text-[#5D7485]"
    >
      {{
        searchQuery.trim()
          ? `找不到符合「${searchQuery}」的行程，換個關鍵字試試。`
          : statusFilter === 'published'
            ? '還沒有已上架的行程。'
            : '全部行程都已上架。'
      }}
    </p>

    <!-- 行程卡片 -->
    <div
      v-else
      class="mt-6 grid min-w-0 grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
    >
      <article
        v-for="trip in filteredTrips"
        :key="trip.id"
        class="paper-panel flex min-w-0 flex-col overflow-hidden"
      >
        <div class="relative">
          <NuxtLink :to="`/planner/${trip.id}`" class="block" tabindex="-1" aria-hidden="true">
            <img
              :src="tripCover(trip)"
              :alt="`${trip.destination}行程封面`"
              class="h-32 w-full object-cover"
              loading="lazy"
              @error="handleCoverError($event, trip)"
            />
            <!-- 照片封面左下標城市；沒照片的封面圖上已寫城市名，不重複 -->
            <span
              v-if="hasPhotoCover(trip)"
              class="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent px-3 pb-2 pt-6 text-sm font-bold text-white"
            >
              {{ inferDestinationLabel(trip.title) || trip.destination }}
            </span>
          </NuxtLink>
          <!-- 已上架只標一次：封面左上，點了直接看公開頁 -->
          <NuxtLink
            v-if="publishedByTripId.get(trip.id)"
            :to="`/itinerary/${publishedByTripId.get(trip.id)!.slug}`"
            class="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#2F5D4A] px-2.5 py-1 text-mini font-bold text-white shadow hover:bg-[#264C3D]"
            :aria-label="`「${trip.title}」已上架，看公開頁`"
          >
            ● 已上架 <span aria-hidden="true">→</span>
          </NuxtLink>
          <!-- 例外狀態才標：只存在這台裝置（沒登入、沒上雲端）換手機會找不到 -->
          <span
            v-if="!trip.isCloud"
            class="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-mini font-medium text-[#5D7485] shadow"
          >
            只在這台裝置
          </span>
        </div>
        <div class="flex min-w-0 flex-1 flex-col gap-1.5 p-4">
          <div class="relative flex items-start gap-2">
            <NuxtLink
              :to="`/planner/${trip.id}`"
              class="min-w-0 flex-1 font-editorial text-base font-bold leading-snug text-[#1E3240] line-clamp-2 hover:text-[#4A6B5D]"
              :title="trip.title"
            >
              {{ trip.title }}
            </NuxtLink>
            <!-- 刪除收進 ⋯ 選單，避免滿版紅字按鈕佔高度又容易誤觸 -->
            <button
              type="button"
              class="-mr-1 -mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg leading-none text-[#5D7485] transition-colors hover:bg-[#F4F7F9] hover:text-[#1E3240] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]/50"
              :aria-label="`「${trip.title}」的更多操作`"
              aria-haspopup="menu"
              :aria-expanded="openMenuTripId === trip.id"
              @click="openMenuTripId = openMenuTripId === trip.id ? '' : trip.id"
              @keydown.escape="openMenuTripId = ''"
            >
              ⋯
            </button>
            <div
              v-if="openMenuTripId === trip.id"
              role="menu"
              class="absolute right-0 top-9 z-20 min-w-[168px] overflow-hidden rounded-2xl border border-[#D7E1E8] bg-white py-1 shadow-lg"
            >
              <button
                type="button"
                role="menuitem"
                class="flex min-h-[44px] w-full items-center px-4 text-left text-sm font-medium text-[#B84A27] transition-colors hover:bg-[#FBF1ED] focus-visible:outline-none focus-visible:bg-[#FBF1ED]"
                :aria-label="`從我的行程移除「${trip.title}」`"
                @click="handleDeleteTrip(trip)"
                @keydown.escape="openMenuTripId = ''"
              >
                從我的行程移除
              </button>
            </div>
          </div>

          <p class="font-mono-num text-xs text-[#5D7485]">
            {{ dateRangeLabel(trip) }} · {{ trip.daysCount }} 天 · {{ trip.stopsCount }} 站
          </p>
          <p class="text-xs text-[#7B91A1]">
            {{ formatLastEdited(trip.updatedAt) }}
          </p>

          <!-- 卡片動作壓成一列：開啟／手冊／共編連結（字短，三欄寬度也不會撐破），刪除在標題旁 ⋯ 選單 -->
          <div class="mt-auto flex gap-2 pt-3">
            <NuxtLink
              :to="`/planner/${trip.id}`"
              class="inline-flex min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-[#1E3240] px-3 font-medium text-white transition-colors hover:bg-[#4A6B5D] btn-h-md"
            >
              開啟行程
            </NuxtLink>
            <NuxtLink
              :to="`/trip/${trip.id}`"
              class="inline-flex min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full border border-[#C9D6DF] bg-white px-3 font-medium text-[#3C5464] transition-colors hover:border-[#1E3240] hover:text-[#1E3240] btn-h-md"
            >
              旅行手冊
            </NuxtLink>
            <button
              v-if="trip.isCloud"
              type="button"
              class="inline-flex min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full border border-[#C9D6DF] bg-white px-3 font-medium text-[#3C5464] transition-colors hover:border-[#1E3240] hover:text-[#1E3240] btn-h-md"
              :aria-label="`複製「${trip.title}」的共編連結`"
              @click="copyCollabLink(trip)"
            >
              {{ copiedTripId === trip.id ? '已複製 ✓' : '共編連結' }}
            </button>
          </div>
        </div>
      </article>
    </div>

    <!-- 我公開分享過的行程：可下架 -->
    <section v-if="authUser && myPublished.length > 0" class="mt-6">
      <h2 class="font-editorial text-base font-bold text-[#1E3240]">我公開分享的行程</h2>
      <ul class="mt-2 divide-y divide-[#E6EEF3] overflow-hidden rounded-2xl border border-[#D7E1E8] bg-white">
        <li
          v-for="item in myPublished"
          :key="item.slug"
          class="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm"
        >
          <NuxtLink
            :to="`/itinerary/${item.slug}`"
            class="min-w-0 flex-1 basis-44 font-medium text-[#1E3240] hover:text-[#4A6B5D]"
          >
            {{ item.title }}
          </NuxtLink>
          <span class="text-xs text-[#7B91A1]">署名 {{ item.authorName }}</span>
          <button
            type="button"
            :disabled="unpublishingSlug === item.slug"
            class="shrink-0 rounded-full border border-[#E3C4B8] bg-white px-4 font-medium text-[#B84A27] hover:border-[#B84A27] disabled:opacity-60 btn-h-sm"
            @click="handleUnpublish(item.slug, item.title)"
          >
            {{ unpublishingSlug === item.slug ? '下架中…' : '下架' }}
          </button>
        </li>
      </ul>
    </section>


    <!-- 點卡片外任意處關閉 ⋯ 選單 -->
    <button
      v-if="openMenuTripId"
      type="button"
      class="fixed inset-0 z-10 cursor-default bg-transparent"
      aria-label="關閉更多操作選單"
      @click="openMenuTripId = ''"
    />

    <!-- 建立新行程：依喜好自動排或空白開始 -->
    <CreateTripSheet :open="showCreateTrip" @close="showCreateTrip = false" />

    <!-- 刪除／下架等破壞性操作確認 -->
    <ManualCopySheet :text="manualCopyText" title="請手動複製共編連結" @close="manualCopyText = ''" />
    <ConfirmDialog
      :open="pendingConfirm !== null"
      :title="pendingConfirm?.title || ''"
      :message="pendingConfirm?.message || ''"
      :confirm-label="pendingConfirm?.confirmLabel || '刪除'"
      :cancel-label="pendingConfirm?.cancelLabel || '取消'"
      @confirm="handlePendingConfirm"
      @cancel="pendingConfirm = null"
    />
  </div>
</template>
