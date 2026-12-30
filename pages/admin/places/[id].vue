<script setup lang="ts">
import AdminConfirmDialog from '~/components/admin/AdminConfirmDialog.vue'
import AdminImageUploader from '~/components/admin/AdminImageUploader.vue'
import { ADMIN_LOCALES, normalizeLocalizedText } from '~/config/adminLocales'
import { PLACE_FIELDS } from '~/config/adminSchema'
import { countFieldChars, pickDefaultLocaleText, validateAdminSchema, type FieldErrorMap } from '~/utils/adminValidation'
import { allPoolPlaces, poolCities } from '~/utils/poolBrowse'

definePageMeta({ layout: 'admin' })

const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id || 'new'))
const isNew = computed(() => id.value === 'new')
useSeoMeta({ title: () => (isNew.value ? '新增景點或餐廳' : '編輯景點或餐廳') })

const { showToast } = useAdminAuth()
const cities = poolCities(allPoolPlaces())

const loading = ref(!isNew.value)
const saving = ref(false)
const deleteOpen = ref(false)
const errors = ref<FieldErrorMap>({})

const form = ref({
  citySlug: cities[0]?.slug || 'tokyo',
  name: normalizeLocalizedText(''),
  kind: 'meal',
  station: '',
  mapUrl: '',
  reason: normalizeLocalizedText(''),
  photoDataUrl: '',
  authorName: '直直走小隊',
  status: 'approved'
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
  if (isNew.value) {
    initialSnapshot.value = JSON.stringify(form.value)
    return
  }
  try {
    const res = await $fetch<{ submissions: Array<Record<string, unknown>> }>('/api/admin/pool-submissions')
    const found = (res.submissions || []).find((i) => i.id === id.value)
    if (!found) {
      showToast('找不到指定的地點資料，已返回列表。', 'error')
      await router.replace('/admin/places')
      return
    }
    form.value = {
      citySlug: String(found.citySlug || cities[0]?.slug || 'tokyo'),
      name: normalizeLocalizedText(found.name),
      kind: String(found.kind || 'meal'),
      station: String(found.station || ''),
      mapUrl: String(found.mapUrl || ''),
      reason: normalizeLocalizedText(found.reason),
      photoDataUrl: String(found.photoDataUrl || ''),
      authorName: String(found.authorName || ''),
      status: String(found.status || 'approved')
    }
    initialSnapshot.value = JSON.stringify(form.value)
  } catch {
    showToast('載入地點資料失敗，請稍後再試。', 'error')
  } finally {
    loading.value = false
  }
})

onBeforeUnmount(() => {
  if (import.meta.client) window.removeEventListener('beforeunload', handleBeforeUnload)
})

async function handleSave() {
  if (saving.value) return
  const check = validateAdminSchema(PLACE_FIELDS, form.value as unknown as Record<string, unknown>)
  errors.value = check.errors
  if (!check.valid) {
    showToast('請先修正標示錯誤的欄位再儲存。', 'error')
    return
  }

  saving.value = true
  try {
    const payload = {
      citySlug: form.value.citySlug,
      name: form.value.name,
      kind: form.value.kind,
      station: form.value.station.trim(),
      mapUrl: form.value.mapUrl.trim(),
      reason: form.value.reason,
      photoDataUrl: form.value.photoDataUrl.trim(),
      authorName: form.value.authorName.trim(),
      status: form.value.status
    }
    if (isNew.value) {
      await $fetch('/api/admin/places', { method: 'POST', body: payload })
      initialSnapshot.value = JSON.stringify(form.value)
      showToast('已新增地點並同步至前台。')
      await router.push('/admin/places')
    } else {
      await $fetch(`/api/admin/places/${encodeURIComponent(id.value)}`, {
        method: 'PATCH',
        body: payload
      })
      initialSnapshot.value = JSON.stringify(form.value)
      showToast('已儲存變更並同步至前台。')
    }
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string; data?: { errors?: FieldErrorMap } } }
    if (err?.data?.data?.errors) errors.value = err.data.data.errors
    showToast(err?.data?.statusMessage || '儲存失敗，請檢查欄位後再試。', 'error')
  } finally {
    saving.value = false
  }
}

async function handleDelete() {
  if (saving.value || isNew.value) return
  saving.value = true
  try {
    await $fetch(`/api/admin/places/${encodeURIComponent(id.value)}`, { method: 'DELETE' })
    initialSnapshot.value = JSON.stringify(form.value)
    showToast('已永久刪除該筆地點。')
    await router.push('/admin/places')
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
          <NuxtLink to="/admin/places" class="hover:underline">景點餐廳</NuxtLink> / {{ isNew ? '新增' : '編輯' }}
        </p>
        <h1 class="text-page font-bold">{{ isNew ? '新增景點或餐廳' : '編輯景點或餐廳' }}</h1>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button
          v-if="!isNew"
          type="button"
          class="admin-btn-secondary h-10 px-4 text-desc"
          style="color: var(--admin-danger);"
          @click="deleteOpen = true"
        >
          刪除地點
        </button>
        <button
          type="button"
          class="admin-btn-primary h-10 px-5 text-desc"
          :disabled="saving || loading"
          @click="handleSave"
        >
          {{ saving ? '儲存中…' : isNew ? '確認新增' : '儲存變更' }}
        </button>
      </div>
    </div>

    <div v-if="loading" class="admin-card p-10 text-center text-desc" style="color: var(--admin-muted);">
      載入中…
    </div>

    <form v-else class="admin-card p-5 sm:p-6 space-y-5" @submit.prevent="handleSave">
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="space-y-1.5">
          <label class="block text-label font-semibold">
            {{ PLACE_FIELDS.citySlug.label }} <span style="color: var(--admin-danger);">＊</span>
          </label>
          <select v-model="form.citySlug" class="admin-input">
            <option v-for="c in cities" :key="c.slug" :value="c.slug">{{ c.cityName }}</option>
          </select>
          <p v-if="errors.citySlug" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.citySlug }}</p>
        </div>

        <div class="space-y-1.5">
          <label class="block text-label font-semibold">
            {{ PLACE_FIELDS.kind.label }} <span style="color: var(--admin-danger);">＊</span>
          </label>
          <select v-model="form.kind" class="admin-input">
            <option v-for="opt in PLACE_FIELDS.kind.options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
          </select>
        </div>

        <div class="space-y-1.5">
          <label class="block text-label font-semibold">
            {{ PLACE_FIELDS.status.label }} <span style="color: var(--admin-danger);">＊</span>
          </label>
          <select v-model="form.status" class="admin-input">
            <option v-for="opt in PLACE_FIELDS.status.options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
          </select>
        </div>
      </div>

      <!-- 多語名稱：桌機並排、手機上下排 -->
      <div class="grid grid-cols-1 gap-4" :class="ADMIN_LOCALES.length > 1 ? 'md:grid-cols-2' : ''">
        <div v-for="loc in ADMIN_LOCALES" :key="`name-${loc.code}`" class="space-y-1.5">
          <div class="flex items-baseline justify-between gap-2">
            <label class="text-label font-semibold">
              {{ PLACE_FIELDS.name.label }}（{{ loc.label }}）<span v-if="loc.isDefault" style="color: var(--admin-danger);">＊</span>
            </label>
            <span class="font-mono-num text-mini" style="color: var(--admin-muted);">
              {{ countFieldChars(form.name, loc.code) }} / {{ PLACE_FIELDS.name.maxLength }}
            </span>
          </div>
          <input
            v-model="form.name[loc.code]"
            type="text"
            :placeholder="PLACE_FIELDS.name.placeholder"
            class="admin-input"
            :class="errors.name ? 'admin-input-error' : ''"
          >
          <p v-if="errors.name" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.name }}</p>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="space-y-1.5">
          <div class="flex items-baseline justify-between gap-2">
            <label class="text-label font-semibold">{{ PLACE_FIELDS.station.label }}</label>
            <span class="font-mono-num text-mini" style="color: var(--admin-muted);">
              {{ form.station.length }} / {{ PLACE_FIELDS.station.maxLength }}
            </span>
          </div>
          <input v-model="form.station" type="text" :placeholder="PLACE_FIELDS.station.placeholder" class="admin-input" :class="errors.station ? 'admin-input-error' : ''">
          <p v-if="errors.station" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.station }}</p>
        </div>

        <div class="space-y-1.5">
          <div class="flex items-baseline justify-between gap-2">
            <label class="text-label font-semibold">{{ PLACE_FIELDS.authorName.label }}</label>
            <span class="font-mono-num text-mini" style="color: var(--admin-muted);">
              {{ form.authorName.length }} / {{ PLACE_FIELDS.authorName.maxLength }}
            </span>
          </div>
          <input v-model="form.authorName" type="text" :placeholder="PLACE_FIELDS.authorName.placeholder" class="admin-input" :class="errors.authorName ? 'admin-input-error' : ''">
          <p v-if="errors.authorName" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.authorName }}</p>
        </div>
      </div>

      <div class="space-y-1.5">
        <label class="block text-label font-semibold">{{ PLACE_FIELDS.mapUrl.label }}</label>
        <input v-model="form.mapUrl" type="url" :placeholder="PLACE_FIELDS.mapUrl.placeholder" class="admin-input" :class="errors.mapUrl ? 'admin-input-error' : ''">
        <p class="text-mini" style="color: var(--admin-muted);">{{ PLACE_FIELDS.mapUrl.description }}</p>
        <p v-if="errors.mapUrl" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.mapUrl }}</p>
      </div>

      <!-- 多語推薦理由 -->
      <div class="grid grid-cols-1 gap-4" :class="ADMIN_LOCALES.length > 1 ? 'md:grid-cols-2' : ''">
        <div v-for="loc in ADMIN_LOCALES" :key="`reason-${loc.code}`" class="space-y-1.5">
          <div class="flex items-baseline justify-between gap-2">
            <label class="text-label font-semibold">
              {{ PLACE_FIELDS.reason.label }}（{{ loc.label }}）<span v-if="loc.isDefault" style="color: var(--admin-danger);">＊</span>
            </label>
            <span class="font-mono-num text-mini" style="color: var(--admin-muted);">
              {{ countFieldChars(form.reason, loc.code) }} / {{ PLACE_FIELDS.reason.maxLength }}
            </span>
          </div>
          <textarea
            v-model="form.reason[loc.code]"
            rows="3"
            :placeholder="PLACE_FIELDS.reason.placeholder"
            class="admin-input"
            :class="errors.reason ? 'admin-input-error' : ''"
          />
          <p v-if="errors.reason" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.reason }}</p>
        </div>
      </div>

      <AdminImageUploader
        v-model="form.photoDataUrl"
        :label="PLACE_FIELDS.photoDataUrl.label"
        :description="PLACE_FIELDS.photoDataUrl.description"
        :recommended-spec="PLACE_FIELDS.photoDataUrl.recommendedImageSpec"
        :error="errors.photoDataUrl"
      />
    </form>

    <AdminConfirmDialog
      :open="deleteOpen"
      title="確認刪除地點"
      :item-name="pickDefaultLocaleText(form.name)"
      consequence="刪除後此筆地點資料將永久移除且無法復原。"
      :suggest-unpublish="true"
      :busy="saving"
      @close="deleteOpen = false"
      @confirm="handleDelete"
    />
  </div>
</template>
