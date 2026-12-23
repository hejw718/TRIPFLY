// 季節裝飾的配色：季節 × 款式（cozy 繪本風／sticker 貼紙手帳風）。
// 圖卡、手冊標題區、繪本分頁都從這裡拿 CSS 變數（--sc-*），不在畫面裡寫死顏色。
// 文字色對白底、底色至少 4.5:1；accent 也拿來當白字的天數膠囊底，同樣要 4.5:1（見 seasonPalette.test）。
import type { BookSeason } from '~/utils/bookSeason'
import type { SeasonCardStyle } from '~/utils/seasonStyle'

export interface SeasonPalette {
  /** 主文字 */
  ink: string
  /** 紙張漸層上／下 */
  bg1: string
  bg2: string
  /** 時間文字、天數膠囊底（白字） */
  accent: string
  /** 日期、班機提示、小標籤文字 */
  accent2: string
  /** 備註 */
  muted: string
  /** 交通段、頁尾小字 */
  seg: string
  /** 小標籤、住宿列底色 */
  soft: string
  /** 站點白卡的框線／陰影（cozy）或虛線框（sticker） */
  cardLine: string
  cardShadow: string
  /** cozy：雙層縫線框外／內；sticker：外框、紙膠帶兩色 */
  frame1: string
  frame2: string
  /** cozy 點點底紋、時間軸虛線 */
  dot: string
  timeline: string
  /** 飄落物（雪、花瓣、亮片、落葉） */
  particle: string
}

type PaletteTable = Record<BookSeason, Record<SeasonCardStyle, SeasonPalette>>

const PALETTES: PaletteTable = {
  winter: {
    cozy: {
      ink: '#3B2F2F', bg1: '#FFF9EE', bg2: '#FFF1DC', accent: '#C2412F', accent2: '#2E6F4E', muted: '#7A6A5E',
      seg: '#7D6753', soft: '#FFF1DC', cardLine: '#F0DFC8', cardShadow: '#EED7B8', frame1: '#D94E41', frame2: '#2E6F4E',
      dot: 'rgba(232, 168, 56, 0.12)', timeline: '#E3C297', particle: '#E3C297'
    },
    sticker: {
      ink: '#243B53', bg1: '#EBF6FF', bg2: '#F5FAFF', accent: '#2F6FA3', accent2: '#2C7458', muted: '#536A82',
      seg: '#556E87', soft: '#EBF6FF', cardLine: '#A8CDE8', cardShadow: '#D8ECFA', frame1: '#C6E0F4', frame2: '#E05A5A',
      dot: 'rgba(255, 255, 255, 0.75)', timeline: '#3B8C6E', particle: '#A8CDE8'
    }
  },
  spring: {
    cozy: {
      ink: '#3D2B2E', bg1: '#FFF6F4', bg2: '#FDE8EA', accent: '#B03F5B', accent2: '#457237', muted: '#765C62',
      seg: '#7A5F65', soft: '#FDE8EA', cardLine: '#F4D6DC', cardShadow: '#F0C6CF', frame1: '#E07A93', frame2: '#6A9A5B',
      dot: 'rgba(224, 122, 147, 0.13)', timeline: '#EDB3C0', particle: '#F4A6B8'
    },
    sticker: {
      ink: '#23433A', bg1: '#EEF9F1', bg2: '#F8FDF9', accent: '#2A7553', accent2: '#A93E62', muted: '#4F6E61',
      seg: '#557366', soft: '#EEF9F1', cardLine: '#A6DBB8', cardShadow: '#D5F0DC', frame1: '#CBEBD6', frame2: '#F28AA5',
      dot: 'rgba(255, 255, 255, 0.8)', timeline: '#7CC59A', particle: '#F7B6C6'
    }
  },
  summer: {
    cozy: {
      ink: '#2F3A3A', bg1: '#FFFBEA', bg2: '#FFF1C9', accent: '#B44A14', accent2: '#1D716E', muted: '#6A624B',
      seg: '#6E654C', soft: '#FFF1C9', cardLine: '#F5E2B0', cardShadow: '#F0D48E', frame1: '#F08A3C', frame2: '#2BA3A0',
      dot: 'rgba(240, 170, 40, 0.15)', timeline: '#EFC673', particle: '#F5C04A'
    },
    sticker: {
      ink: '#12384A', bg1: '#E3F7FA', bg2: '#F4FCFD', accent: '#106B8A', accent2: '#B04A1A', muted: '#486A77',
      seg: '#4D6D7A', soft: '#E3F7FA', cardLine: '#8ED3DF', cardShadow: '#C4ECF2', frame1: '#B8E6EE', frame2: '#FF8A65',
      dot: 'rgba(255, 255, 255, 0.8)', timeline: '#26A69A', particle: '#8ED3DF'
    }
  },
  autumn: {
    cozy: {
      ink: '#3A2A1E', bg1: '#FFF7EC', bg2: '#F9E6CC', accent: '#A93F1C', accent2: '#5F5A1A', muted: '#735E4A',
      seg: '#76604B', soft: '#F9E6CC', cardLine: '#EED8BC', cardShadow: '#E6C9A3', frame1: '#C8502A', frame2: '#B9862A',
      dot: 'rgba(200, 110, 40, 0.12)', timeline: '#DDB384', particle: '#D9783A'
    },
    sticker: {
      ink: '#3B2F22', bg1: '#FFF4E2', bg2: '#FFFAF2', accent: '#985316', accent2: '#5E6A1C', muted: '#6A5A45',
      seg: '#6E5D48', soft: '#FFF4E2', cardLine: '#E4BE82', cardShadow: '#F3DDB5', frame1: '#F0D9B0', frame2: '#E2703A',
      dot: 'rgba(255, 255, 255, 0.8)', timeline: '#E8B83A', particle: '#E8B83A'
    }
  }
}

export function seasonPalette(season: BookSeason, style: SeasonCardStyle): SeasonPalette {
  return PALETTES[season][style]
}

const VAR_NAMES: Record<keyof SeasonPalette, string> = {
  ink: '--sc-ink', bg1: '--sc-bg1', bg2: '--sc-bg2', accent: '--sc-accent', accent2: '--sc-accent2', muted: '--sc-muted',
  seg: '--sc-seg', soft: '--sc-soft', cardLine: '--sc-card-line', cardShadow: '--sc-card-shadow', frame1: '--sc-frame1',
  frame2: '--sc-frame2', dot: '--sc-dot', timeline: '--sc-timeline', particle: '--sc-particle'
}

/** 套在外層 :style，裡面的 CSS 用 var(--sc-*) */
export function seasonCssVars(season: BookSeason, style: SeasonCardStyle): Record<string, string> {
  const p = seasonPalette(season, style)
  return Object.fromEntries((Object.keys(VAR_NAMES) as Array<keyof SeasonPalette>).map((k) => [VAR_NAMES[k], p[k]]))
}
