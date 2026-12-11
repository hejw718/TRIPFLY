<template>
  <div>
    <!-- 換頁時頂部的品牌綠進度條，避免跳轉時畫面看起來沒反應 -->
    <NuxtLoadingIndicator color="#4A6B5D" :height="3" :throttle="200" />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>
