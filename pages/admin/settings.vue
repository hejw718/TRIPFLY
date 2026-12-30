<script setup lang="ts">
import AdminImageUploader from '~/components/admin/AdminImageUploader.vue'
import { ADMIN_LOCALES, normalizeLocalizedText } from '~/config/adminLocales'
import { SITE_SETTINGS_FIELDS } from '~/config/adminSchema'
import { countFieldChars, validateAdminSchema, type FieldErrorMap } from '~/utils/adminValidation'

definePageMeta({ layout: 'admin' })
useSeoMeta({ title: '網站設定' })

const { showToast } = useAdminAuth()
const loading = ref(true)
const saving = ref(false)
const errors = ref<FieldErrorMap>({})

const form = ref({
  contactEmail: '',
  threadsHandle: '',
  affiliateDisclosure: normalizeLocalizedText(''),
  seoTitle: normalizeLocalizedText(''),
  seoDescription: normalizeLocalizedText(''),
  seoOgImage: ''
})
const initialSnapshot = ref('')

const isDirty = computed(() => initialSnapshot.value !== '' && JSON.stringify(form.value) !== initialSnapshot.value)

onBeforeRouteLeave(() => {
  if (isDirty.value && import.meta.client) {
    return window.confirm('網站設定有尚未儲存的修改，確定要離開嗎？')
  }
  return true
})

onMounted(async () => {
  try {
    const res = await $fetch<{ settings: Record<string, unknown> }>('/api/admin/settings')
    const s = res.settings || {}
    form.value = {
      contactEmail: String(s.contactEmail || ''),
      threadsHandle: String(s.threadsHandle || ''),
      affiliateDisclosure: normalizeLocalizedText(s.affiliateDisclosure),
      seoTitle: normalizeLocalizedText(s.seoTitle),
      seoDescription: normalizeLocalizedText(s.seoDescription),
      seoOgImage: String(s.seoOgImage || '')
    }
    initialSnapshot.value = JSON.stringify(form.value)
  } catch {
    showToast('讀取網站設定失敗，請稍後再試。', 'error')
  } finally {
    loading.value = false
  }
})

async function handleSave() {
  if (saving.value) return
  const check = validateAdminSchema(SITE_SETTINGS_FIELDS, form.value as unknown as Record<string, unknown>)
  errors.value = check.errors
  if (!check.valid) {
    showToast('請先修正標示錯誤的欄位再儲存。', 'error')
    return
  }
  saving.value = true
  try {
    await $fetch('/api/admin/settings', {
      method: 'PUT',
      body: form.value
    })
    initialSnapshot.value = JSON.stringify(form.value)
    showToast('網站設定已儲存，前台立即生效。')
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string; data?: { errors?: FieldErrorMap } } }
    if (err?.data?.data?.errors) errors.value = err.data.data.errors
    showToast(err?.data?.statusMessage || '儲存網站設定失敗，請稍後再試。', 'error')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <p class="text-mini" style="color: var(--admin-muted);">後台管理 / 網站設定</p>
        <h1 class="text-page font-bold">網站設定</h1>
      </div>
      <button
        type="button"
        class="admin-btn-primary h-10 px-5 text-desc"
        :disabled="saving || loading"
        @click="handleSave"
      >
        {{ saving ? '儲存中…' : '儲存網站設定' }}
      </button>
    </div>

    <div v-if="loading" class="admin-card p-10 text-center text-desc" style="color: var(--admin-muted);">
      載入設定中…
    </div>

    <form v-else class="space-y-5" @submit.prevent="handleSave">
      <!-- 卡片 1：聯絡資訊與頁尾揭露 -->
      <section class="admin-card p-5 sm:p-6 space-y-4">
        <h2 class="text-section font-bold">聯絡資訊與社群</h2>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <label class="block text-label font-semibold">
              {{ SITE_SETTINGS_FIELDS.contactEmail.label }} <span style="color: var(--admin-danger);">＊</span>
            </label>
            <input
              v-model="form.contactEmail"
              type="email"
              :placeholder="SITE_SETTINGS_FIELDS.contactEmail.placeholder"
              class="admin-input"
              :class="errors.contactEmail ? 'admin-input-error' : ''"
            >
            <p class="text-mini" style="color: var(--admin-muted);">{{ SITE_SETTINGS_FIELDS.contactEmail.description }}</p>
            <p v-if="errors.contactEmail" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.contactEmail }}</p>
          </div>

          <div class="space-y-1.5">
            <label class="block text-label font-semibold">{{ SITE_SETTINGS_FIELDS.threadsHandle.label }}</label>
            <input
              v-model="form.threadsHandle"
              type="text"
              :placeholder="SITE_SETTINGS_FIELDS.threadsHandle.placeholder"
              class="admin-input"
              :class="errors.threadsHandle ? 'admin-input-error' : ''"
            >
            <p class="text-mini" style="color: var(--admin-muted);">{{ SITE_SETTINGS_FIELDS.threadsHandle.description }}</p>
            <p v-if="errors.threadsHandle" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.threadsHandle }}</p>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-4" :class="ADMIN_LOCALES.length > 1 ? 'md:grid-cols-2' : ''">
          <div v-for="loc in ADMIN_LOCALES" :key="`disc-${loc.code}`" class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-2">
              <label class="text-label font-semibold">
                {{ SITE_SETTINGS_FIELDS.affiliateDisclosure.label }}（{{ loc.label }}）<span v-if="loc.isDefault" style="color: var(--admin-danger);">＊</span>
              </label>
              <span class="font-mono-num text-mini" style="color: var(--admin-muted);">
                {{ countFieldChars(form.affiliateDisclosure, loc.code) }} / {{ SITE_SETTINGS_FIELDS.affiliateDisclosure.maxLength }}
              </span>
            </div>
            <textarea
              v-model="form.affiliateDisclosure[loc.code]"
              rows="2"
              class="admin-input"
              :class="errors.affiliateDisclosure ? 'admin-input-error' : ''"
            />
            <p class="text-mini" style="color: var(--admin-muted);">{{ SITE_SETTINGS_FIELDS.affiliateDisclosure.description }}</p>
            <p v-if="errors.affiliateDisclosure" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.affiliateDisclosure }}</p>
          </div>
        </div>
      </section>

      <!-- 卡片 2：SEO 預設值 -->
      <section class="admin-card p-5 sm:p-6 space-y-4">
        <h2 class="text-section font-bold">搜尋引擎最佳化（SEO）</h2>

        <div class="grid grid-cols-1 gap-4" :class="ADMIN_LOCALES.length > 1 ? 'md:grid-cols-2' : ''">
          <div v-for="loc in ADMIN_LOCALES" :key="`seo-t-${loc.code}`" class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-2">
              <label class="text-label font-semibold">
                {{ SITE_SETTINGS_FIELDS.seoTitle.label }}（{{ loc.label }}）<span v-if="loc.isDefault" style="color: var(--admin-danger);">＊</span>
              </label>
              <span class="font-mono-num text-mini" style="color: var(--admin-muted);">
                {{ countFieldChars(form.seoTitle, loc.code) }} / {{ SITE_SETTINGS_FIELDS.seoTitle.maxLength }}
              </span>
            </div>
            <input
              v-model="form.seoTitle[loc.code]"
              type="text"
              class="admin-input"
              :class="errors.seoTitle ? 'admin-input-error' : ''"
            >
            <p v-if="errors.seoTitle" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.seoTitle }}</p>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-4" :class="ADMIN_LOCALES.length > 1 ? 'md:grid-cols-2' : ''">
          <div v-for="loc in ADMIN_LOCALES" :key="`seo-d-${loc.code}`" class="space-y-1.5">
            <div class="flex items-baseline justify-between gap-2">
              <label class="text-label font-semibold">
                {{ SITE_SETTINGS_FIELDS.seoDescription.label }}（{{ loc.label }}）<span v-if="loc.isDefault" style="color: var(--admin-danger);">＊</span>
              </label>
              <span class="font-mono-num text-mini" style="color: var(--admin-muted);">
                {{ countFieldChars(form.seoDescription, loc.code) }} / {{ SITE_SETTINGS_FIELDS.seoDescription.maxLength }}
              </span>
            </div>
            <textarea
              v-model="form.seoDescription[loc.code]"
              rows="3"
              class="admin-input"
              :class="errors.seoDescription ? 'admin-input-error' : ''"
            />
            <p v-if="errors.seoDescription" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.seoDescription }}</p>
          </div>
        </div>

        <AdminImageUploader
          v-model="form.seoOgImage"
          :label="SITE_SETTINGS_FIELDS.seoOgImage.label"
          :description="SITE_SETTINGS_FIELDS.seoOgImage.description"
          :recommended-spec="SITE_SETTINGS_FIELDS.seoOgImage.recommendedImageSpec"
          :error="errors.seoOgImage"
        />
      </section>
    </form>
  </div>
</template>
