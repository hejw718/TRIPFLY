<script setup lang="ts">
definePageMeta({ layout: 'admin' })
useSeoMeta({ title: '封鎖名單管理' })

interface BlockedItem {
  nickname: string
  blockedAt: string
  blockedBy: string
}

const { showToast } = useAdminAuth()
const loading = ref(true)
const list = ref<BlockedItem[]>([])
const newNickname = ref('')
const busy = ref(false)

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ blockedNicknames: BlockedItem[] }>('/api/admin/itineraries')
    list.value = res.blockedNicknames || []
  } catch {
    showToast('讀取封鎖名單失敗，請稍後再試。', 'error')
  } finally {
    loading.value = false
  }
}

async function addBlock() {
  const name = newNickname.value.trim()
  if (!name || busy.value) return
  busy.value = true
  try {
    const res = await $fetch<{ blockedNicknames: BlockedItem[]; removedCount: number }>(
      '/api/admin/block-nickname',
      { method: 'POST', body: { nickname: name, removeExisting: true } }
    )
    list.value = res.blockedNicknames || []
    newNickname.value = ''
    showToast(`已封鎖「${name}」，並下架 ${res.removedCount} 篇相關行程。`)
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string } }
    showToast(err?.data?.statusMessage || '新增封鎖失敗，請稍後再試。', 'error')
  } finally {
    busy.value = false
  }
}

async function removeBlock(nickname: string) {
  if (busy.value) return
  busy.value = true
  try {
    const res = await $fetch<{ blockedNicknames: BlockedItem[] }>(
      `/api/admin/block-nickname?nickname=${encodeURIComponent(nickname)}`,
      { method: 'DELETE' }
    )
    list.value = res.blockedNicknames || []
    showToast(`已解除「${nickname}」的封鎖。`)
  } catch {
    showToast('解除封鎖失敗，請稍後再試。', 'error')
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <div class="space-y-1">
      <p class="text-mini" style="color: var(--admin-muted);">後台管理 / 封鎖名單</p>
      <h1 class="text-page font-bold">封鎖暱稱管理</h1>
    </div>

    <form class="admin-card p-5 flex flex-col sm:flex-row gap-3" @submit.prevent="addBlock">
      <input
        v-model="newNickname"
        type="text"
        maxlength="20"
        placeholder="輸入要封鎖的暱稱（將一併下架該暱稱既有行程）"
        class="admin-input flex-1"
      >
      <button type="submit" class="admin-btn-primary h-11 px-5 text-desc shrink-0" :disabled="!newNickname.trim() || busy">
        {{ busy ? '處理中…' : '加入封鎖' }}
      </button>
    </form>

    <div class="admin-card overflow-hidden">
      <div v-if="loading" class="p-8 text-center text-desc" style="color: var(--admin-muted);">
        載入中…
      </div>
      <div v-else-if="list.length === 0" class="p-8 text-center text-desc" style="color: var(--admin-muted);">
        目前沒有封鎖任何暱稱。
      </div>
      <ul v-else class="divide-y" style="border-color: var(--admin-border);">
        <li v-for="item in list" :key="item.nickname" class="flex items-center justify-between gap-3 px-5 py-3.5">
          <div class="min-w-0">
            <p class="text-body font-semibold">{{ item.nickname }}</p>
            <p class="text-mini" style="color: var(--admin-muted);">
              封鎖於 {{ item.blockedAt.slice(0, 10) }} · 操作人員 {{ item.blockedBy }}
            </p>
          </div>
          <button
            type="button"
            class="admin-btn-secondary px-3 py-1.5 text-mini"
            :disabled="busy"
            @click="removeBlock(item.nickname)"
          >
            解除封鎖
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>
