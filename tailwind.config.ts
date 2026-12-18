import type { Config } from 'tailwindcss'

// 字級 7 階：數值在 assets/css/main.css 的 --type-* 變數（手機／電腦不同），這裡只負責接上 class 名稱。
const level = (name: string) => [`var(--type-${name})`, { lineHeight: `var(--type-${name}-lh)` }] as [string, { lineHeight: string }]

export default {
  theme: {
    extend: {
      fontSize: {
        page: level('page'),
        section: level('section'),
        card: level('card'),
        body: level('body'),
        desc: level('desc'),
        label: level('label'),
        mini: level('mini'),
      },
    },
  },
} satisfies Partial<Config>
