<script setup lang="ts">
import AdminConfirmDialog from '~/components/admin/AdminConfirmDialog.vue'
import { ADMIN_USER_FIELDS } from '~/config/adminSchema'
import { validateAdminSchema, type FieldErrorMap } from '~/utils/adminValidation'

definePageMeta({ layout: 'admin' })
useSeoMeta({ title: '帳號管理' })

interface AdminUserItem {
  id: string
  email: string
  name: string
  role: 'admin' | 'editor'
  createdAt: string
  updatedAt: string
}

const { user: currentUser, isAdminRole, showToast } = useAdminAuth()

const loading = ref(true)
const users = ref<AdminUserItem[]>([])
const editingId = ref<string | null>(null)
const saving = ref(false)
const errors = ref<FieldErrorMap>({})
const showPassword = ref(false)
const confirmDelete = ref<{ open: boolean; target: AdminUserItem | null }>({ open: false, target: null })

const form = ref({
  email: '',
  name: '',
  role: 'editor' as 'admin' | 'editor',
  password: ''
})

function resetForm() {
  editingId.value = null
  errors.value = {}
  showPassword.value = false
  form.value = { email: '', name: '', role: 'editor', password: '' }
}

function startEdit(u: AdminUserItem) {
  editingId.value = u.id
  errors.value = {}
  showPassword.value = false
  form.value = { email: u.email, name: u.name, role: u.role, password: '' }
}

async function loadUsers() {
  if (!isAdminRole.value) {
    loading.value = false
    return
  }
  loading.value = true
  try {
    const res = await $fetch<{ users: AdminUserItem[] }>('/api/admin/users')
    users.value = res.users || []
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } }
    showToast(err?.data?.statusMessage || '讀取帳號清單失敗，請稍後再試。', 'error')
  } finally {
    loading.value = false
  }
}

async function handleSubmit() {
  if (saving.value) return
  const isCreate = !editingId.value
  const hasPassword = form.value.password.length > 0
  const check = validateAdminSchema(ADMIN_USER_FIELDS, form.value as unknown as Record<string, unknown>, {
    password: isCreate || hasPassword
  })
  errors.value = check.errors
  if (!check.valid) {
    showToast('請先修正標示錯誤的欄位再送出。', 'error')
    return
  }

  saving.value = true
  try {
    if (isCreate) {
      await $fetch('/api/admin/users', { method: 'POST', body: form.value })
      showToast('已建立新帳號。')
    } else {
      await $fetch(`/api/admin/users/${encodeURIComponent(editingId.value!)}`, {
        method: 'PATCH',
        body: form.value
      })
      showToast(hasPassword ? '已更新帳號與密碼（舊登入已失效）。' : '已更新帳號資料。')
    }
    resetForm()
    await loadUsers()
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string; data?: { errors?: FieldErrorMap } } }
    if (err?.data?.data?.errors) errors.value = err.data.data.errors
    showToast(err?.data?.statusMessage || '儲存帳號失敗，請稍後再試。', 'error')
  } finally {
    saving.value = false
  }
}

async function executeDelete() {
  const target = confirmDelete.value.target
  if (!target || saving.value) return
  saving.value = true
  try {
    await $fetch(`/api/admin/users/${encodeURIComponent(target.id)}`, { method: 'DELETE' })
    confirmDelete.value = { open: false, target: null }
    if (editingId.value === target.id) resetForm()
    await loadUsers()
    showToast(`已刪除帳號「${target.name}」。`)
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } }
    showToast(err?.data?.statusMessage || '刪除帳號失敗，請稍後再試。', 'error')
  } finally {
    saving.value = false
  }
}

onMounted(loadUsers)
</script>

<template>
  <div class="space-y-5">
    <div class="space-y-1">
      <p class="text-mini" style="color: var(--admin-muted);">後台管理 / 帳號管理</p>
      <h1 class="text-page font-bold">帳號與權限管理</h1>
    </div>

    <div v-if="!isAdminRole" class="admin-card p-8 text-center space-y-2">
      <p class="text-body font-semibold" style="color: var(--admin-danger);">權限不足</p>
      <p class="text-desc" style="color: var(--admin-muted);">
        僅管理員可存取帳號管理功能；編輯人員請使用左側其他內容管理項目。
      </p>
    </div>

    <template v-else>
      <!-- 新增／編輯帳號卡片 -->
      <form class="admin-card p-5 sm:p-6 space-y-4" @submit.prevent="handleSubmit">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-section font-bold">{{ editingId ? '編輯帳號' : '新增後台帳號' }}</h2>
          <button v-if="editingId" type="button" class="admin-btn-secondary px-3 py-1.5 text-mini" @click="resetForm">
            取消編輯
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <label class="block text-label font-semibold">
              {{ ADMIN_USER_FIELDS.email.label }} <span style="color: var(--admin-danger);">＊</span>
            </label>
            <input v-model="form.email" type="email" :placeholder="ADMIN_USER_FIELDS.email.placeholder" class="admin-input" :class="errors.email ? 'admin-input-error' : ''">
            <p v-if="errors.email" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.email }}</p>
          </div>

          <div class="space-y-1.5">
            <label class="block text-label font-semibold">
              {{ ADMIN_USER_FIELDS.name.label }} <span style="color: var(--admin-danger);">＊</span>
            </label>
            <input v-model="form.name" type="text" :placeholder="ADMIN_USER_FIELDS.name.placeholder" class="admin-input" :class="errors.name ? 'admin-input-error' : ''">
            <p v-if="errors.name" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.name }}</p>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <label class="block text-label font-semibold">{{ ADMIN_USER_FIELDS.role.label }}</label>
            <select
              v-model="form.role"
              class="admin-input"
              :disabled="editingId === currentUser?.id"
            >
              <option v-for="opt in ADMIN_USER_FIELDS.role.options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
            <p class="text-mini" style="color: var(--admin-muted);">
              {{ editingId === currentUser?.id ? '無法變更目前登入中的自己權限。' : ADMIN_USER_FIELDS.role.description }}
            </p>
          </div>

          <div class="space-y-1.5">
            <label class="block text-label font-semibold">
              {{ ADMIN_USER_FIELDS.password.label }}
              <span v-if="!editingId" style="color: var(--admin-danger);">＊</span>
              <span v-else class="text-mini font-normal" style="color: var(--admin-muted);">（留空不變更）</span>
            </label>
            <div class="relative">
              <input
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                :placeholder="editingId ? '留空代表維持原密碼' : ADMIN_USER_FIELDS.password.placeholder"
                class="admin-input pr-14"
                :class="errors.password ? 'admin-input-error' : ''"
              >
              <button
                type="button"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 text-mini font-medium"
                style="color: var(--admin-muted);"
                @click="showPassword = !showPassword"
              >
                {{ showPassword ? '隱藏' : '顯示' }}
              </button>
            </div>
            <p class="text-mini" style="color: var(--admin-muted);">{{ ADMIN_USER_FIELDS.password.description }}</p>
            <p v-if="errors.password" class="text-desc font-medium" style="color: var(--admin-danger);">{{ errors.password }}</p>
          </div>
        </div>

        <div class="flex justify-end">
          <button type="submit" class="admin-btn-primary h-10 px-5 text-desc" :disabled="saving">
            {{ saving ? '儲存中…' : editingId ? '儲存帳號變更' : '建立帳號' }}
          </button>
        </div>
      </form>

      <!-- 帳號列表卡片 -->
      <div class="admin-card overflow-hidden">
        <div v-if="loading" class="p-8 text-center text-desc" style="color: var(--admin-muted);">載入中…</div>
        <div v-else-if="users.length === 0" class="p-8 text-center text-desc" style="color: var(--admin-muted);">
          尚未建立任何帳密型後台帳號（目前可透過 Google 管理員帳號登入，或由上方新增編輯人員帳號）。
        </div>
        <div v-else class="overflow-x-auto">
          <table class="w-full min-w-[600px] text-left border-collapse">
            <thead>
              <tr class="border-b text-mini font-semibold" style="background-color: var(--admin-surface-muted); border-color: var(--admin-border); color: var(--admin-muted);">
                <th class="px-4 py-3">顯示名稱</th>
                <th class="px-4 py-3">電子信箱</th>
                <th class="px-4 py-3">角色</th>
                <th class="px-4 py-3">更新時間</th>
                <th class="px-4 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="u in users" :key="u.id" class="border-b" style="border-color: var(--admin-border);">
                <td class="px-4 py-3 text-desc font-semibold">
                  {{ u.name }}
                  <span v-if="u.id === currentUser?.id" class="ml-1 text-mini" style="color: var(--admin-accent);">（目前登入）</span>
                </td>
                <td class="px-4 py-3 text-desc">{{ u.email }}</td>
                <td class="px-4 py-3">
                  <span class="rounded-full px-2.5 py-0.5 text-mini font-medium" :class="u.role === 'admin' ? 'admin-badge-accent' : 'admin-badge-muted'">
                    {{ u.role === 'admin' ? '管理員' : '編輯人員' }}
                  </span>
                </td>
                <td class="px-4 py-3 font-mono-num text-mini" style="color: var(--admin-muted);">{{ u.updatedAt.slice(0, 10) }}</td>
                <td class="px-4 py-3 text-right">
                  <div class="inline-flex items-center gap-1.5">
                    <button type="button" class="admin-btn-secondary px-2.5 py-1 text-mini" @click="startEdit(u)">編輯</button>
                    <button
                      type="button"
                      class="admin-btn-secondary px-2.5 py-1 text-mini"
                      style="color: var(--admin-danger);"
                      :disabled="u.id === currentUser?.id"
                      :title="u.id === currentUser?.id ? '無法刪除自己' : '刪除帳號'"
                      @click="confirmDelete = { open: true, target: u }"
                    >
                      刪除
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <AdminConfirmDialog
        :open="confirmDelete.open"
        title="確認刪除後台帳號"
        :item-name="confirmDelete.target ? `${confirmDelete.target.name}（${confirmDelete.target.email}）` : ''"
        consequence="刪除後該帳號將立即無法登入後台，且無法復原。"
        :suggest-unpublish="false"
        :busy="saving"
        @close="confirmDelete.open = false"
        @confirm="executeDelete"
      />
    </template>
  </div>
</template>
