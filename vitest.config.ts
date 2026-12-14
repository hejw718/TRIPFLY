import { defineConfig } from 'vitest/config'

// 單元測試只測純函式（utils/、server/utils/ 的資料處理），不啟動 Nuxt；
// 這裡只需要把 Nuxt 的 ~ / @ 路徑別名對到專案根目錄。
// 不用 node:url（專案沒裝 @types/node），URL pathname 即可
const root = decodeURIComponent(new URL('./', import.meta.url).pathname)

export default defineConfig({
  resolve: {
    alias: {
      '~': root,
      '@': root
    }
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node'
  }
})
