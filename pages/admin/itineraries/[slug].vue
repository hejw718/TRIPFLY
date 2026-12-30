<script setup lang="ts">
import AdminConfirmDialog from '~/components/admin/AdminConfirmDialog.vue'
import AdminImageUploader from '~/components/admin/AdminImageUploader.vue'
import { ADMIN_LOCALES, normalizeLocalizedText } from '~/config/adminLocales'
import { ITINERARY_FAQ_LIMITS, ITINERARY_FIELDS } from '~/config/adminSchema'
import { countFieldChars, pickDefaultLocaleText, validateAdminSchema, type FieldErrorMap } from '~/utils/adminValidation'
import { ITINERARY_COVER_OPTIONS } from '~/utils/itineraryCover'
import type { FaqItem } from '~/types/travel'

definePageMeta({ layout: 'admin' })
useSeoMeta({ title: '編輯行程靈感' })

const route = useRoute()
const router = useRouter()
const slug = computed(() => String(route.params.slug || ''))
const { showToast } = useAdminAuth()

const loading = ref(true)
const saving = ref(false)
const deleteOpen = ref(false)
const errors = ref<FieldErrorMap>({})

const form = ref({
  title: normalizeLocalizedText(''),
  authorName: '',
  editorial: false,
  routeKind: '',
  travelStyle: '',
  coverImageUrl: '',
  authorBio: normalizeLocalizedText(''),
  hidden: false,
  faqs: [] as FaqItem[]
})
const initialSnapshot = ref('')

const isDirty = computed(() => initialSnapshot.value !== '' && JSON.stringify(form.value) !== initialSnapshot.value)

onBeforeRouteLeave(() => {
  if (isDirty.value && import.meta.client) {
    return window.confirm('您有尚未儲存的修改，確定要離開此頁面嗎？')
  }
  return true
})

function handleBeforeUnload(e: BeforeUnloadEvent) {
  if (!isDirty.value) return
  e.preventDefault()
  e.returnValue = ''
}

onMounted(async () => {
  if (import.meta.client) window.addEventListener('beforeunload', handleBeforeUnload)
  try {
    const res = await $fetch<{ itineraries: Array<Record<string, unknown>> }>('/api/admin/itineraries')
    const found = (res.itineraries || []).find((i) => i.slug === slug.value)
    if (!found) {
      showToast('找不到指定的行程，已返回列表。', 'error')
      await router.replace('/admin/itineraries')
      return
    }
    form.value = {
      title: normalizeLocalizedText(found.title),
      authorName: String(found.authorName || ''),
      editorial: Boolean(found.editorial),
      routeKind: found.routeKind === 'pass' ? 'pass' : '',
      travelStyle: String(found.travelStyle || ''),
      coverImageUrl: String(found.coverImageUrl || ''),
      authorBio: normalizeLocalizedText(found.authorBio),
      hidden: Boolean(found.hidden),
      faqs: Array.isArray(found.faqs) ? (found.faqs as FaqItem[]).map((f) => ({ ...f })) : []
    }
    initialSnapshot.value = JSON.stringify(form.value)
  } catch {
    showToast('載入行程資料失敗，請稍後再試。', 'error')
  } finally {
    loading.value = false
  }
})

onBeforeUnmount(() => {
  if (import.meta.client) window.removeEventListener('beforeunload', handleBeforeUnload)
})

function addFaq() {
  if (form.value.faqs.length >= ITINERARY_FAQ_LIMITS.maxItems) return
  form.value.faqs.push({ question: '', answer: '' })
}

function removeFaq(index: number) {
  form.value.faqs.splice(index, 1)
}

async function handleSave() {
  if (saving.value) return
  const check = validateAdminSchema(ITINERARY_FIELDS, form.value as unknown as Record<string, unknown>)
  errors.value = check.errors
  if (!check.valid) {
    showToast('請先修正標示錯誤的欄位再儲存。', 'error')
    return
  }

  saving.value = true
  try {
    await $fetch(`/api/admin/itineraries/${encodeURIComponent(slug.value)}`, {
      method: 'PATCH',
      body: {
        title: pickDefaultLocaleText(form.value.title).trim(),
        authorName: form.value.authorName.trim(),
        editorial: form.value.editorial,
        routeKind: form.value.routeKind === 'pass' ? 'pass' : null,
        travelStyle: form.value.travelStyle.trim(),
        coverImageUrl: form.value.coverImageUrl.trim() || null,
        authorBio: pickDefaultLocaleText(form.value.authorBio).trim() || null,
        hidden: form.value.hidden,
        faqs: form.value.faqs
          .map((f) => ({ question: f.question.trim(), answer: f.answer.trim() }))
          .filter((f) => f.question && f.answer)
      }
    })
    initialSnapshot.value = JSON.stringify(form.value)
    showToast('已儲存行程變更並同步至前台。')
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string }; statusMessage?: string }
    showToast(err?.data?.statusMessage || err?.statusMessage || '儲存失敗，請稍後再試。', 'error')
  } finally {
    saving.value = false
  }
}

async function handleDelete() {
  if (saving.value) return
  saving.value = true
  try {
    await $fetch('/api/admin/itineraries/batch', {
      method: 'POST',
      body: { action: 'delete', slugs: [slug.value] }
    })
    initialSnapshot.value = JSON.stringify(form.value)
    showToast('已永久刪除該筆行程。')
    await router.push('/admin/itineraries')
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } }
    showToast(err?.data?.statusMessage || '刪除失敗，請稍後再試。', 'error')
  } finally {
    saving.value = false
    deleteOpen.value = false
  }
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <p class="text-mini" style="color: var(--admin-muted);">
          <NuxtLink to="/admin/itineraries" class="hover:underline">行程靈感</NuxtLink> / 編輯行程
        </p>
        <h1 class="text-page font-bold">編輯行程靈感</h1>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="admin-btn-secondary h-10 px-4 text-desc"
          style="color: var(--admin-danger);"
          @click="deleteOpen = true"
        >
          刪除行程
        </button>
        <button
          type="button"
          class="admin-btn-primary h-10 px-5 text-desc"
          :disabled="saving || loading"
          @click="handleSave"
        >
          {{ saving ? '儲存中…' : '儲存變更' }}
        </button>
      </div>
    </div>

    <div v-if="loading" class="admin-card p-10 text-center text-desc" style="color: var(--admin-muted);">
      載入中…
    </div>

    <form v-else class="space-y-5" @submit.prevent="handleSave">
      <!-- 基本資訊卡片 -->
      <section class="admin-card p-5 sm:p-6 space-y-5">
        <h2 class="text-section font-bold">基本內容</h2>

        <!-- 多語標題欄位：桌機並排、手機上下排 -->
        <div class="grid grid-cols-1 gap-4" :class="ADMIN_LOCALES.length > 1 ? 'md:grid-cols-2' : ''">
          <div v-for="loc in ADMIN_LOCALES" :key="`title-${loc.code}`" class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-2">
              <label class="text-label font-semibold">
                {{ ITINERARY_FIELDS.title.label }}（{{ loc.label }}）
                <span v-if="loc.isDefault" style="color: var(--admin-danger);">＊</span>
              </label>
              <span class="font-mono-num text-mini" style="color: var(--admin-muted);">
                {{ countFieldChars(form.title, loc.code) }} / {{ ITINERARY_FIELDS.title.maxLength }}
              </span>
            </div>
            <input
              v-model="form.title[loc.code]"
              type="text"
              :placeholder="ITINERARY_FIELDS.title.placeholder"
              class="admin-input"
              :class="errors.title ? 'admin-input-error' : ''"
            >
            <p class="text-mini" style="color: var(--admin-muted);">{{ ITINERARY_FIELDS.title.description }}</p>
            <p v-if="errors.title" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.title }}</p>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-2">
              <label class="text-label font-semibold">
                {{ ITINERARY_FIELDS.authorName.label }} <span style="color: var(--admin-danger);">＊</span>
              </label>
              <span class="font-mono-num text-mini" style="color: var(--admin-muted);">
                {{ form.authorName.length }} / {{ ITINERARY_FIELDS.authorName.maxLength }}
              </span>
            </div>
            <input
              v-model="form.authorName"
              type="text"
              :placeholder="ITINERARY_FIELDS.authorName.placeholder"
              class="admin-input"
              :class="errors.authorName ? 'admin-input-error' : ''"
            >
            <p class="text-mini" style="color: var(--admin-muted);">{{ ITINERARY_FIELDS.authorName.description }}</p>
            <p v-if="errors.authorName" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.authorName }}</p>
          </div>

          <div class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-2">
              <label class="text-label font-semibold">{{ ITINERARY_FIELDS.travelStyle.label }}</label>
              <span class="font-mono-num text-mini" style="color: var(--admin-muted);">
                {{ form.travelStyle.length }} / {{ ITINERARY_FIELDS.travelStyle.maxLength }}
              </span>
            </div>
            <input
              v-model="form.travelStyle"
              type="text"
              :placeholder="ITINERARY_FIELDS.travelStyle.placeholder"
              class="admin-input"
              :class="errors.travelStyle ? 'admin-input-error' : ''"
            >
            <p class="text-mini" style="color: var(--admin-muted);">{{ ITINERARY_FIELDS.travelStyle.description }}</p>
            <p v-if="errors.travelStyle" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.travelStyle }}</p>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="space-y-1.5">
            <label class="block text-label font-semibold">{{ ITINERARY_FIELDS.routeKind.label }}</label>
            <select v-model="form.routeKind" class="admin-input">
              <option v-for="opt in ITINERARY_FIELDS.routeKind.options" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <label class="flex cursor-pointer items-center gap-2.5 pt-6 text-desc">
            <input v-model="form.editorial" type="checkbox" class="h-4 w-4" style="accent-color: var(--admin-accent);">
            <span class="font-medium">{{ ITINERARY_FIELDS.editorial.label }}</span>
          </label>

          <label class="flex cursor-pointer items-center gap-2.5 pt-6 text-desc">
            <input
              :checked="!form.hidden"
              type="checkbox"
              class="h-4 w-4"
              style="accent-color: var(--admin-accent);"
              @change="form.hidden = !($event.target as HTMLInputElement).checked"
            >
            <span class="font-medium">前台公開上架</span>
          </label>
        </div>

        <!-- 多語作者筆記 -->
        <div class="grid grid-cols-1 gap-4" :class="ADMIN_LOCALES.length > 1 ? 'md:grid-cols-2' : ''">
          <div v-for="loc in ADMIN_LOCALES" :key="`bio-${loc.code}`" class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-2">
              <label class="text-label font-semibold">
                {{ ITINERARY_FIELDS.authorBio.label }}（{{ loc.label }}）
              </label>
              <span class="font-mono-num text-mini" style="color: var(--admin-muted);">
                {{ countFieldChars(form.authorBio, loc.code) }} / {{ ITINERARY_FIELDS.authorBio.maxLength }}
              </span>
            </div>
            <textarea
              v-model="form.authorBio[loc.code]"
              rows="4"
              :placeholder="ITINERARY_FIELDS.authorBio.placeholder"
              class="admin-input"
              :class="errors.authorBio ? 'admin-input-error' : ''"
            />
            <p class="text-mini" style="color: var(--admin-muted);">{{ ITINERARY_FIELDS.authorBio.description }}</p>
            <p v-if="errors.authorBio" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.authorBio }}</p>
          </div>
        </div>
      </section>

      <!-- 封面設定卡片 -->
      <section class="admin-card p-5 sm:p-6 space-y-4">
        <h2 class="text-section font-bold">封面圖片</h2>
        <AdminImageUploader
          v-model="form.coverImageUrl"
          :label="ITINERARY_FIELDS.coverImageUrl.label"
          :description="ITINERARY_FIELDS.coverImageUrl.description"
          :recommended-spec="ITINERARY_FIELDS.coverImageUrl.recommendedImageSpec"
          :error="errors.coverImageUrl"
        />

        <div class="space-y-2">
          <p class="text-mini font-semibold" style="color: var(--admin-muted);">或直接點選站內 Q 版插畫封面：</p>
          <div class="flex gap-2 overflow-x-auto pb-1">
            <button
              v-for="opt in ITINERARY_COVER_OPTIONS"
              :key="opt.url"
              type="button"
              class="w-24 shrink-0 overflow-hidden rounded-lg border text-left"
              :style="
                form.coverImageUrl === opt.url
                  ? 'border-color: var(--admin-accent); box-shadow: 0 0 0 2px var(--admin-accent-soft);'
                  : 'border-color: var(--admin-border);'
              "
              @click="form.coverImageUrl = opt.url"
            >
              <img :src="opt.url" :alt="opt.label" class="aspect-[16/10] w-full object-cover" loading="lazy">
              <p class="truncate px-1.5 py-1 text-mini">{{ opt.label }}</p>
            </button>
          </div>
        </div>
      </section>

      <!-- 常見問題卡片 -->
      <section class="admin-card p-5 sm:p-6 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h2 class="text-section font-bold">常見問題（FAQ）</h2>
            <p class="text-mini" style="color: var(--admin-muted);">
              儲存後將同步顯示於公開頁與搜尋引擎結構化資料（最多 {{ ITINERARY_FAQ_LIMITS.maxItems }} 題）。
            </p>
          </div>
          <button
            type="button"
            class="admin-btn-secondary px-3 py-1.5 text-desc"
            :disabled="form.faqs.length >= ITINERARY_FAQ_LIMITS.maxItems"
            @click="addFaq"
          >
            新增一題
          </button>
        </div>

        <div v-if="form.faqs.length === 0" class="rounded-xl p-4 text-center text-desc" style="background-color: var(--admin-surface-muted); color: var(--admin-muted);">
          目前沒有自訂常見問題，前台將顯示預設說明。
        </div>

        <div v-else class="space-y-3">
          <div
            v-for="(faq, i) in form.faqs"
            :key="i"
            class="rounded-xl border p-4 space-y-2.5"
            style="border-color: var(--admin-border);"
          >
            <div class="flex items-center justify-between">
              <span class="text-mini font-semibold" style="color: var(--admin-muted);">第 {{ i + 1 }} 題</span>
              <button
                type="button"
                class="text-mini font-medium"
                style="color: var(--admin-danger);"
                @click="removeFaq(i)"
              >移除</button>
            </div>
            <input
              v-model="faq.question"
              type="text"
              :maxlength="ITINERARY_FAQ_LIMITS.questionMax"
              placeholder="請輸入問題（上限 80 字）"
              class="admin-input"
            >
            <textarea
              v-model="faq.answer"
              rows="2"
              :maxlength="ITINERARY_FAQ_LIMITS.answerMax"
              placeholder="請輸入回答（上限 300 字）"
              class="admin-input"
            />
          </div>
        </div>
      </section>
    </form>

    <AdminConfirmDialog
      :open="deleteOpen"
      title="確認刪除行程"
      :item-name="pickDefaultLocaleText(form.title) || slug"
      consequence="刪除後前台公開連結將立即失效且無法復原。"
      :suggest-unpublish="true"
      :busy="saving"
      @close="deleteOpen = false"
      @confirm="handleDelete"
    />
  </div>
</template>
