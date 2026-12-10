<script setup lang="ts">
import { encodePlannerSharePayload } from '~/utils/routeMath'
import type { PlannerState } from '~/types/travel'

// 唯讀分享短網址跳轉頁（/p/[code] → 讀取後端快照並進入唯讀工作台檢視）
const route = useRoute()
const code = computed(() => String(route.params.code || ''))

const { data, error } = await useFetch<{ code: string; plan: PlannerState }>(
  () => `/api/shares/${code.value}`
)

if (data.value?.plan) {
  const token = encodePlannerSharePayload(data.value.plan)
  await navigateTo(`/planner/${data.value.code}?data=${token}&readonly=1`, {
    replace: true
  })
}
</script>

<template>
  <div class="max-w-lg mx-auto px-5 py-20 text-center space-y-4">
    <p class="font-mono-num text-xs uppercase tracking-[0.18em] text-[#78716C]">
      SHARED ROUTE · {{ code }}
    </p>
    <h1 class="font-editorial text-2xl font-bold text-[#1C1917]">
      {{ error ? '找不到此分享短網址' : '正在載入旅伴分享的行程...' }}
    </h1>
    <p v-if="error" class="text-sm text-[#57534E]">
      此連結可能已過期或網址輸入不完整，你可以回到首頁重新開始排程。
    </p>
    <div v-if="error" class="pt-2">
      <NuxtLink
        to="/"
        class="inline-block bg-[#1C1917] text-[#FAF8F5] text-xs font-medium px-5 py-2.5"
      >
        回到首頁
      </NuxtLink>
    </div>
  </div>
</template>
