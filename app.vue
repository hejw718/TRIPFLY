<template>
  <div>
    <!-- 換頁時頂部的品牌綠進度條，避免跳轉時畫面看起來沒反應 -->
    <NuxtLoadingIndicator color="#4A6B5D" :height="3" :throttle="200" />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>

<script setup lang="ts">
import { pwaManifestHref, usePwaManifestState } from "~/composables/usePwaManifest";

// 全站唯一的 manifest 連結：頁面用 useTripPwaManifest 指定行程，離開就回到全站版（打開首頁）
const pwaManifest = usePwaManifestState();
useHead({
  link: [{ rel: "manifest", key: "manifest", href: () => pwaManifestHref(pwaManifest.value.tripId) }],
  meta: [
    { name: "apple-mobile-web-app-capable", content: "yes" },
    { name: "mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-title", content: "直直走" },
    { name: "apple-mobile-web-app-status-bar-style", content: "default" },
  ],
});
</script>
