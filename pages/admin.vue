<script setup lang="ts">
// 管理後台（最高權限）：下架／隱藏／改暱稱任何旅人投稿、封鎖暱稱；
// 站方上稿：用規劃器排好照一般流程發布，再到這裡標成站方上稿、補 Pass 路線／說明／常見問題。
import { faqsToText, parseFaqText } from '~/utils/editorialItinerary'
import type { FaqItem } from '~/types/travel'
// 權限由 server 以登入 email 判斷，前端只負責顯示；非管理員 API 會回 403。
useSeoMeta({ title: '管理後台' })
useHead({ meta: [{ name: 'robots', content: 'noindex' }] })

interface AdminItinerary {
  slug: string
  title: string
  authorName: string
  cityName: string
  daysCount: number
  publishedAt: string
  updatedAt: string
  hidden: boolean
  hasOwner: boolean
  editorial: boolean
  routeKind: 'pass' | null
  authorBio: string
  faqs: FaqItem[]
  coverImageUrl: string
}
interface EditorialDraft {
  editorial: boolean
  pass: boolean
  authorName: string
  authorBio: string
  faqText: string
  coverImageUrl: string
}
type AdminPatch = Partial<{
  authorName: string
  hidden: boolean
  editorial: boolean
  routeKind: 'pass' | null
  authorBio: string | null
  faqs: FaqItem[]
  coverImageUrl: string | null
}>
interface BlockedNickname {
  nickname: string
  blockedAt: string
  blockedBy: string
}
interface AdminPoolSubmission {
  id: string
  citySlug: string
  cityName: string
  name: string
  kind: 'meal' | 'snack' | 'spot'
  station?: string
  mapUrl?: string
  reason: string
  authorName?: string
  photoDataUrl?: string
  status: 'pending' | 'approved' | 'rejected'
  createdAt: string
}

const { user: authUser, isAdmin, loaded: authLoaded, fetchMe, loginWithGoogle } = useAuth()
const itineraries = ref<AdminItinerary[]>([])
const blocked = ref<BlockedNickname[]>([])
const poolSubmissions = ref<AdminPoolSubmission[]>([])
const busySubId = ref('')
const pendingSubmissionCount = computed(
  () => poolSubmissions.value.filter((s) => s.status === 'pending').length,
)
const SUB_KIND_LABEL: Record<'meal' | 'snack' | 'spot', string> = {
  meal: '正餐',
  snack: '點心咖啡',
  spot: '景點',
}
const SUB_STATUS_LABEL: Record<'pending' | 'approved' | 'rejected', string> = {
  pending: '待審核',
  approved: '已上架',
  rejected: '已退回',
}
const loading = ref(true)
const errorText = ref('')
const busySlug = ref('')
const renameDrafts = ref<Record<string, string>>({})
const searchQuery = ref('')
const editorialDrafts = ref<Record<string, EditorialDraft>>({})
const openEditorial = ref('')

function draftFrom(item: AdminItinerary): EditorialDraft {
  return {
    editorial: item.editorial,
    pass: item.routeKind === 'pass',
    authorName: item.authorName,
    authorBio: item.authorBio,
    faqText: faqsToText(item.faqs),
    coverImageUrl: item.coverImageUrl,
  }
}
function toggleEditorial(item: AdminItinerary) {
  if (openEditorial.value === item.slug) {
    openEditorial.value = ''
    return
  }
  editorialDrafts.value[item.slug] = draftFrom(item)
  openEditorial.value = item.slug
}
function onEditorialCheck(item: AdminItinerary) {
  const d = editorialDrafts.value[item.slug]
  if (d.editorial && !item.editorial && d.authorName === item.authorName) d.authorName = '直直走小隊'
}
const coverPreviewFailed = ref(false)
watch(
  () => editorialDrafts.value[openEditorial.value]?.coverImageUrl,
  () => { coverPreviewFailed.value = false },
)
const faqPreview = computed(() => {
  const d = editorialDrafts.value[openEditorial.value]
  return d ? parseFaqText(d.faqText) : []
})
async function saveEditorial(item: AdminItinerary) {
  const d = editorialDrafts.value[item.slug]
  const faqs = parseFaqText(d.faqText)
  if (faqs.some((f) => !f.question || !f.answer)) {
    window.alert('常見問題每一題都要有「Q：」和「A：」。')
    return
  }
  const patch: AdminPatch = {
    editorial: d.editorial,
    routeKind: d.pass ? 'pass' : null,
    authorBio: d.authorBio.trim() || null,
    faqs,
    coverImageUrl: d.coverImageUrl.trim() || null,
  }
  if (d.authorName.trim() && d.authorName.trim() !== item.authorName) patch.authorName = d.authorName.trim()
  if (await patchItem(item, patch)) openEditorial.value = ''
}

const filtered = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return itineraries.value
  return itineraries.value.filter(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      item.authorName.toLowerCase().includes(q) ||
      item.slug.toLowerCase().includes(q),
  )
})

async function load() {
  loading.value = true
  errorText.value = ''
  try {
    const [res, subRes] = await Promise.all([
      $fetch<{
        itineraries: AdminItinerary[]
        blockedNicknames: BlockedNickname[]
      }>('/api/admin/itineraries'),
      $fetch<{ items: AdminPoolSubmission[] }>('/api/admin/pool-submissions').catch(() => ({ items: [] })),
    ])
    itineraries.value = res.itineraries || []
    blocked.value = res.blockedNicknames || []
    poolSubmissions.value = subRes.items || []
    renameDrafts.value = Object.fromEntries(
      itineraries.value.map((item) => [item.slug, item.authorName]),
    )
  } catch (err: any) {
    errorText.value =
      err?.data?.statusMessage || err?.statusMessage || '載入失敗，請確認已用管理員帳號登入。'
  } finally {
    loading.value = false
  }
}

async function reviewSubmission(item: AdminPoolSubmission, status: 'approved' | 'rejected' | 'pending') {
  busySubId.value = item.id
  try {
    const res = await $fetch<{ item?: AdminPoolSubmission }>(
      `/api/admin/pool-submissions/${encodeURIComponent(item.id)}`,
      { method: 'PATCH', body: { status } },
    )
    if (res?.item) Object.assign(item, res.item)
  } catch (err: any) {
    window.alert(err?.data?.statusMessage || '更新投稿狀態失敗，請稍後再試。')
  } finally {
    busySubId.value = ''
  }
}

async function deleteSubmission(item: AdminPoolSubmission) {
  if (!window.confirm(`確定刪除投稿「${item.name}」？`)) return
  busySubId.value = item.id
  try {
    await $fetch(`/api/admin/pool-submissions/${encodeURIComponent(item.id)}`, {
      method: 'PATCH',
      body: { delete: true },
    })
    poolSubmissions.value = poolSubmissions.value.filter((s) => s.id !== item.id)
  } catch (err: any) {
    window.alert(err?.data?.statusMessage || '刪除失敗，請稍後再試。')
  } finally {
    busySubId.value = ''
  }
}

onMounted(async () => {
  await fetchMe(true)
  if (isAdmin.value) await load()
  else loading.value = false
})

async function patchItem(item: AdminItinerary, patch: AdminPatch): Promise<boolean> {
  busySlug.value = item.slug
  try {
    const res = await $fetch<Pick<AdminItinerary, 'authorName' | 'hidden' | 'editorial' | 'routeKind' | 'authorBio' | 'faqs' | 'coverImageUrl'>>(
      `/api/admin/itineraries/${encodeURIComponent(item.slug)}`,
      { method: 'PATCH', body: patch },
    )
    Object.assign(item, res)
    renameDrafts.value[item.slug] = res.authorName
    return true
  } catch (err: any) {
    window.alert(err?.data?.statusMessage || '修改失敗，請稍後再試。')
    return false
  } finally {
    busySlug.value = ''
  }
}

async function unpublishItem(item: AdminItinerary) {
  if (!window.confirm(`下架「${item.title}」（${item.authorName}）？下架後公開頁就看不到了。`)) return
  busySlug.value = item.slug
  try {
    await $fetch(`/api/itineraries/${encodeURIComponent(item.slug)}`, { method: 'DELETE' })
    itineraries.value = itineraries.value.filter((i) => i.slug !== item.slug)
  } catch (err: any) {
    window.alert(err?.data?.statusMessage || '下架失敗，請稍後再試。')
  } finally {
    busySlug.value = ''
  }
}

async function blockAuthor(item: AdminItinerary) {
  if (!item.authorName) return
  if (
    !window.confirm(
      `封鎖暱稱「${item.authorName}」？之後不能再用這個暱稱發布，他已發布的行程也會一併下架。`,
    )
  )
    return
  busySlug.value = item.slug
  try {
    const res = await $fetch<{ removedCount: number; blockedNicknames: BlockedNickname[] }>(
      '/api/admin/block-nickname',
      { method: 'POST', body: { nickname: item.authorName } },
    )
    blocked.value = res.blockedNicknames || []
    await load()
    window.alert(`已封鎖「${item.authorName}」，下架 ${res.removedCount} 篇行程。`)
  } catch (err: any) {
    window.alert(err?.data?.statusMessage || '封鎖失敗，請稍後再試。')
  } finally {
    busySlug.value = ''
  }
}

async function unblock(entry: BlockedNickname) {
  if (!window.confirm(`解除封鎖暱稱「${entry.nickname}」？`)) return
  try {
    const res = await $fetch<{ blockedNicknames: BlockedNickname[] }>(
      `/api/admin/block-nickname?nickname=${encodeURIComponent(entry.nickname)}`,
      { method: 'DELETE' },
    )
    blocked.value = res.blockedNicknames || []
  } catch (err: any) {
    window.alert(err?.data?.statusMessage || '解除封鎖失敗，請稍後再試。')
  }
}

function formatDate(iso: string) {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('zh-TW')
}
</script>

<template>
  <main class="mx-auto w-full min-w-0 max-w-3xl px-4 py-8 sm:px-6">
    <h1 class="text-2xl font-bold text-[#3D2C24]">
      管理後台
    </h1>
    <p class="mt-1 text-sm text-[#5B7183]">
      旅人公開投稿管控：下架、隱藏、改暱稱、封鎖暱稱。
    </p>
    <p class="mt-1 text-sm text-[#5B7183]">
      站方上稿：先在規劃器排好行程、照一般流程公開分享，再到這裡按「站方上稿設定」。重新發布會保留這些設定。
    </p>

    <div v-if="!authLoaded || loading" class="mt-8 text-sm text-[#5B7183]">
      載入中…
    </div>

    <div v-else-if="!authUser" class="mt-8 rounded-2xl border border-[#DDD3C4] bg-white p-5">
      <p class="text-sm text-[#54473F]">
        請先用管理員 Google 帳號登入。
      </p>
      <button
        type="button"
        class="mt-3 inline-flex h-11 items-center rounded-full bg-[#4A6B5D] px-5 text-sm font-semibold text-white"
        @click="loginWithGoogle('/admin')"
      >
        Google 登入
      </button>
    </div>

    <div v-else-if="!isAdmin" class="mt-8 rounded-2xl border border-[#DDD3C4] bg-white p-5 text-sm text-[#54473F]">
      目前登入的帳號（{{ authUser.email }}）沒有管理權限。
    </div>

    <template v-else>
      <p v-if="errorText" class="mt-6 rounded-xl bg-[#FDF0EC] px-4 py-3 text-sm text-[#9C4221]">
        {{ errorText }}
      </p>

      <input
        v-model="searchQuery"
        type="search"
        placeholder="搜尋標題、暱稱或 slug"
        class="mt-6 h-11 w-full rounded-full border border-[#DDD3C4] bg-white px-4 text-sm text-[#3D2C24] outline-none focus:border-[#4A6B5D]"
      >

      <p class="mt-4 text-xs text-[#736862]">
        共 {{ filtered.length }} 篇旅人投稿
      </p>

      <ul class="mt-3 space-y-3">
        <li
          v-for="item in filtered"
          :key="item.slug"
          class="rounded-2xl border border-[#DDD3C4] bg-white p-4"
          :class="item.hidden ? 'opacity-60' : ''"
        >
          <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <NuxtLink
              :to="`/itinerary/${item.slug}`"
              target="_blank"
              class="min-w-0 break-words font-semibold text-[#3D2C24] underline-offset-4 hover:underline"
            >
              {{ item.title }}
            </NuxtLink>
            <span v-if="item.hidden" class="rounded-full bg-[#FDF0EC] px-2 py-0.5 text-mini font-semibold text-[#9C4221]">
              已隱藏
            </span>
            <span v-if="item.editorial" class="badge badge-success badge-pill badge-sm">站方上稿</span>
            <span v-if="item.routeKind === 'pass'" class="badge badge-info badge-pill badge-sm">Pass 路線</span>
          </div>
          <p class="mt-1 text-xs text-[#736862]">
            {{ item.cityName }}・{{ item.daysCount }} 天・發布 {{ formatDate(item.publishedAt || item.updatedAt) }}・{{ item.hasOwner ? '已綁帳號' : '訪客發布' }}
          </p>

          <div class="mt-3 flex flex-wrap items-center gap-2">
            <input
              v-model="renameDrafts[item.slug]"
              type="text"
              maxlength="20"
              aria-label="作者暱稱"
              class="h-9 min-w-0 flex-1 rounded-full border border-[#DDD3C4] px-3 text-sm text-[#3D2C24] outline-none focus:border-[#4A6B5D]"
            >
            <button
              type="button"
              :disabled="busySlug === item.slug || renameDrafts[item.slug] === item.authorName"
              class="h-9 rounded-full border border-[#4A6B5D] px-3 text-xs font-semibold text-[#4A6B5D] disabled:opacity-40"
              @click="patchItem(item, { authorName: renameDrafts[item.slug] })"
            >
              改暱稱
            </button>
          </div>

          <div class="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              :disabled="busySlug === item.slug"
              class="h-9 rounded-full bg-[#EEF3F1] px-3 text-xs font-semibold text-[#54473F] disabled:opacity-40"
              @click="patchItem(item, { hidden: !item.hidden })"
            >
              {{ item.hidden ? '顯示回來' : '隱藏' }}
            </button>
            <button
              type="button"
              :disabled="busySlug === item.slug"
              class="h-9 rounded-full bg-[#FDF0EC] px-3 text-xs font-semibold text-[#9C4221] disabled:opacity-40"
              @click="unpublishItem(item)"
            >
              下架
            </button>
            <button
              type="button"
              :disabled="busySlug === item.slug || !item.authorName"
              class="h-9 rounded-full bg-[#9C4221] px-3 text-xs font-semibold text-white disabled:opacity-40"
              @click="blockAuthor(item)"
            >
              封鎖暱稱
            </button>
            <button
              type="button"
              :aria-expanded="openEditorial === item.slug"
              class="h-9 rounded-full border border-[#4A6B5D] px-3 text-xs font-semibold text-[#4A6B5D]"
              @click="toggleEditorial(item)"
            >
              站方上稿設定
            </button>
          </div>

          <div
            v-if="openEditorial === item.slug && editorialDrafts[item.slug]"
            class="mt-3 space-y-3 rounded-xl border border-[#DDD3C4] bg-[#F7FAF9] p-3"
          >
            <label class="flex items-center gap-2 text-sm text-[#3D2C24]">
              <input
                v-model="editorialDrafts[item.slug].editorial"
                type="checkbox"
                class="h-4 w-4 accent-[#4A6B5D]"
                @change="onEditorialCheck(item)"
              >
              站方上稿（可用站方名稱署名、不顯示「回報不當內容」、複製時票券不預設已購）
            </label>
            <label class="flex items-center gap-2 text-sm text-[#3D2C24]">
              <input v-model="editorialDrafts[item.slug].pass" type="checkbox" class="h-4 w-4 accent-[#4A6B5D]">
              Pass 路線（列表標籤＋可篩選）
            </label>
            <label class="block space-y-1">
              <span class="text-xs text-[#5B7183]">作者名稱</span>
              <input
                v-model="editorialDrafts[item.slug].authorName"
                type="text"
                maxlength="20"
                class="h-9 w-full rounded-full border border-[#DDD3C4] bg-white px-3 text-sm text-[#3D2C24] outline-none focus:border-[#4A6B5D]"
              >
            </label>
            <label class="block space-y-1">
              <span class="text-xs text-[#5B7183]">說明（公開頁作者卡片，寫資料來源與查證日期；留空就不顯示）</span>
              <textarea
                v-model="editorialDrafts[item.slug].authorBio"
                rows="3"
                maxlength="600"
                class="w-full rounded-xl border border-[#DDD3C4] bg-white px-3 py-2 text-sm text-[#3D2C24] outline-none focus:border-[#4A6B5D]"
              />
            </label>
            <label class="block space-y-1">
              <span class="text-xs text-[#5B7183]">封面圖片網址（https 開頭；留空用預設城市封面。用 Wikimedia Commons 圖片請確認授權）</span>
              <input
                v-model="editorialDrafts[item.slug].coverImageUrl"
                type="url"
                inputmode="url"
                maxlength="500"
                placeholder="https://commons.wikimedia.org/wiki/Special:FilePath/檔名.jpg?width=1200"
                class="h-9 w-full rounded-full border border-[#DDD3C4] bg-white px-3 text-sm text-[#3D2C24] outline-none focus:border-[#4A6B5D]"
              >
            </label>
            <div v-if="editorialDrafts[item.slug].coverImageUrl.trim()" class="space-y-1">
              <div class="aspect-[16/10] w-full max-w-xs overflow-hidden rounded-xl bg-[#EDE6DA]">
                <img
                  v-show="!coverPreviewFailed"
                  :src="editorialDrafts[item.slug].coverImageUrl.trim()"
                  alt="封面預覽"
                  class="h-full w-full object-cover"
                  @error="coverPreviewFailed = true"
                  @load="coverPreviewFailed = false"
                >
              </div>
              <p v-if="coverPreviewFailed" class="text-xs text-[#9C4221]">這個網址讀不到圖片，請換一個（存了也會顯示不出來）。</p>
            </div>
            <label class="block space-y-1">
              <span class="text-xs text-[#5B7183]">常見問題（每題「Q：」一行、「A：」接著寫，題目之間空一行；留空用預設）</span>
              <textarea
                v-model="editorialDrafts[item.slug].faqText"
                rows="8"
                placeholder="Q：24H 和 48H 要買哪一種？&#10;A：……&#10;&#10;Q：Pass 什麼時候開始計時？&#10;A：……"
                class="w-full rounded-xl border border-[#DDD3C4] bg-white px-3 py-2 font-mono text-xs text-[#3D2C24] outline-none focus:border-[#4A6B5D]"
              />
              <span class="text-xs text-[#736862]">讀到 {{ faqPreview.length }} 題</span>
            </label>
            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                :disabled="busySlug === item.slug"
                class="h-9 rounded-full bg-[#4A6B5D] px-4 text-xs font-semibold text-white disabled:opacity-40"
                @click="saveEditorial(item)"
              >
                儲存
              </button>
              <button
                type="button"
                class="h-9 rounded-full bg-[#EEF3F1] px-4 text-xs font-semibold text-[#54473F]"
                @click="openEditorial = ''"
              >
                取消
              </button>
            </div>
          </div>
        </li>
      </ul>

      <h2 class="mt-10 flex items-center gap-2 text-lg font-bold text-[#3D2C24]">
        <span>景點餐廳投稿審核</span>
        <span
          v-if="pendingSubmissionCount > 0"
          class="rounded-full bg-[#F5E6C4] px-2.5 py-0.5 text-xs font-bold text-[#3D2C24]"
        >
          {{ pendingSubmissionCount }} 筆待審
        </span>
      </h2>
      <p v-if="!poolSubmissions.length" class="mt-2 text-sm text-[#736862]">
        目前還沒有旅人投稿景點或餐廳。
      </p>
      <ul v-else class="mt-3 space-y-3">
        <li
          v-for="sub in poolSubmissions"
          :key="sub.id"
          class="rounded-2xl border border-[#DDD3C4] bg-white px-4 py-3.5"
        >
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-sm font-bold text-[#3D2C24]">{{ sub.name }}</span>
            <span class="rounded-full bg-[#F2EFE9] px-2 py-0.5 text-xs font-semibold text-[#54473F]">
              {{ sub.cityName }} · {{ SUB_KIND_LABEL[sub.kind] }}
            </span>
            <span
              class="rounded-full px-2 py-0.5 text-xs font-semibold"
              :class="sub.status === 'approved' ? 'bg-[#DCEFE0] text-[#3D2C24]' : sub.status === 'rejected' ? 'bg-[#FCECE8] text-[#9A3E20]' : 'bg-[#F5E6C4] text-[#3D2C24]'"
            >
              {{ SUB_STATUS_LABEL[sub.status] }}
            </span>
            <span class="ml-auto text-xs text-[#736862]">{{ formatDate(sub.createdAt) }}</span>
          </div>
          <p class="mt-1.5 text-sm text-[#54473F]">{{ sub.reason }}</p>
          <div v-if="sub.photoDataUrl" class="mt-2 max-w-xs overflow-hidden rounded-xl border border-[#EDE6DA] bg-[#FAF8F3] p-1">
            <img :src="sub.photoDataUrl" :alt="`${sub.name}投稿照片`" class="max-h-44 w-full rounded-lg object-contain">
          </div>
          <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#736862]">
            <span v-if="sub.station">車站：{{ sub.station }}</span>
            <a
              v-if="sub.mapUrl"
              :href="sub.mapUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="font-semibold text-[#4A6B5D] hover:underline"
            >
              地圖連結 ↗
            </a>
            <span v-if="sub.authorName">投稿人：{{ sub.authorName }}</span>
          </div>
          <div class="mt-3 flex flex-wrap gap-2">
            <button
              v-if="sub.status !== 'approved'"
              type="button"
              :disabled="busySubId === sub.id"
              class="h-8 rounded-full bg-[#4A6B5D] px-3.5 text-xs font-semibold text-white disabled:opacity-40"
              @click="reviewSubmission(sub, 'approved')"
            >
              通過並上架到 {{ sub.cityName }}
            </button>
            <button
              v-if="sub.status !== 'rejected'"
              type="button"
              :disabled="busySubId === sub.id"
              class="h-8 rounded-full bg-[#F2EFE9] px-3.5 text-xs font-semibold text-[#54473F] disabled:opacity-40"
              @click="reviewSubmission(sub, 'rejected')"
            >
              退回
            </button>
            <button
              type="button"
              :disabled="busySubId === sub.id"
              class="h-8 rounded-full bg-[#FCECE8] px-3.5 text-xs font-semibold text-[#9A3E20] disabled:opacity-40"
              @click="deleteSubmission(sub)"
            >
              刪除
            </button>
          </div>
        </li>
      </ul>

      <h2 class="mt-10 text-lg font-bold text-[#3D2C24]">
        已封鎖暱稱
      </h2>
      <p v-if="!blocked.length" class="mt-2 text-sm text-[#736862]">
        目前沒有封鎖任何暱稱。
      </p>
      <ul v-else class="mt-3 space-y-2">
        <li
          v-for="entry in blocked"
          :key="entry.nickname"
          class="flex flex-wrap items-center gap-2 rounded-2xl border border-[#DDD3C4] bg-white px-4 py-3"
        >
          <span class="min-w-0 break-words text-sm font-semibold text-[#3D2C24]">{{ entry.nickname }}</span>
          <span class="text-xs text-[#736862]">{{ formatDate(entry.blockedAt) }} 封鎖</span>
          <button
            type="button"
            class="ml-auto h-9 rounded-full bg-[#EEF3F1] px-3 text-xs font-semibold text-[#54473F]"
            @click="unblock(entry)"
          >
            解除封鎖
          </button>
        </li>
      </ul>
    </template>
  </main>
</template>
