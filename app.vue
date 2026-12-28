<template>
  <div>
    <!-- 換頁時頂部有感漸層進度條（4px、50ms 即刻反應，避免手機上像沒按到） -->
    <NuxtLoadingIndicator color="repeating-linear-gradient(to right, #5E806C 0%, #E26D5C 50%, #5E806C 100%)" :height="4" :throttle="50" />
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
