<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()

const is404 = computed(() => props.error?.statusCode === 404)

useSeoMeta({
  title: () => (is404.value ? '找不到這個頁面' : '頁面出了點問題'),
  description: '這個連結可能已失效或打錯了。回到走順路 SmoothWay 首頁，或看看行程攻略與機場交通懶人包。'
})

function goHome() {
  clearError({ redirect: '/' })
}
</script>

<template>
  <div class="min-h-screen bg-[#F4F7F9] text-[#1E3240]">
    <main class="mx-auto flex min-h-screen w-full max-w-2xl flex-col items-center justify-center px-5 py-16 text-center">
      <p class="font-mono-num text-xs uppercase tracking-[0.2em] text-[#4A6B5D]">走順路 SmoothWay</p>
      <p class="mt-4 text-6xl font-bold">{{ error?.statusCode || 404 }}</p>
      <h1 class="mt-4 text-2xl font-bold">
        {{ is404 ? '找不到這個頁面' : '頁面出了點問題' }}
      </h1>
      <p class="mt-3 max-w-md text-sm leading-relaxed text-[#5D7485]">
        {{
          is404
            ? '這個連結可能已失效、被刪掉，或網址打錯了。你的行程如果還在，可以從「我的行程」找回來。'
            : '先回首頁再試一次；如果一直發生，可能是網路或伺服器暫時不穩。'
        }}
      </p>
      <div class="mt-8 flex flex-wrap items-center justify-center gap-3 text-sm">
        <button type="button" class="btn btn-brand btn-pill btn-h-md" @click="goHome">回首頁</button>
        <NuxtLink to="/itinerary" class="btn btn-pill border border-[#D7E1E8] bg-white hover:border-[#7B91A1] btn-h-md">
          看行程攻略
        </NuxtLink>
        <NuxtLink to="/guides" class="btn btn-pill border border-[#D7E1E8] bg-white hover:border-[#7B91A1] btn-h-md">
          機場與交通懶人包
        </NuxtLink>
        <NuxtLink to="/my-trips" class="btn btn-pill border border-[#D7E1E8] bg-white hover:border-[#7B91A1] btn-h-md">
          我的行程
        </NuxtLink>
      </div>
    </main>
  </div>
</template>
