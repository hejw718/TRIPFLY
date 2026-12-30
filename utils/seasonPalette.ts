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
      ink: '#3D2C24', bg1: '#F9F6EF', bg2: '#F5EFE3', accent: '#4A6B5D', accent2: '#AA4120', muted: '#655A53',
      seg: '#655A53', soft: '#F4EFE6', cardLine: '#D8CEC0', cardShadow: '#E6DDD0', frame1: '#5E806C', frame2: '#E26D5C',
      dot: 'rgba(61, 44, 36, 0.06)', timeline: '#5E806C', particle: '#DCE7F2'
    },
    sticker: {
      ink: '#3D2C24', bg1: '#F9F6EF', bg2: '#F5EFE3', accent: '#AA4120', accent2: '#4A6B5D', muted: '#655A53',
      seg: '#655A53', soft: '#F4EFE6', cardLine: '#D8CEC0', cardShadow: '#E6DDD0', frame1: '#3D2C24', frame2: '#E26D5C',
      dot: 'rgba(61, 44, 36, 0.06)', timeline: '#5E806C', particle: '#DCE7F2'
    }
  },
  spring: {
    cozy: {
      ink: '#3D2C24', bg1: '#F9F6EF', bg2: '#F7F0EA', accent: '#A83E58', accent2: '#4A6B5D', muted: '#655A53',
      seg: '#655A53', soft: '#F6ECEE', cardLine: '#EAD5DA', cardShadow: '#F0DCE1', frame1: '#E07A93', frame2: '#5E806C',
      dot: 'rgba(224, 122, 147, 0.1)', timeline: '#F0B8C7', particle: '#F4A6B8'
    },
    sticker: {
      ink: '#3D2C24', bg1: '#F9F6EF', bg2: '#F5F2EA', accent: '#4A6B5D', accent2: '#AA4120', muted: '#655A53',
      seg: '#655A53', soft: '#F1F5EE', cardLine: '#D3DEC9', cardShadow: '#E3ECDC', frame1: '#5E806C', frame2: '#E26D5C',
      dot: 'rgba(94, 128, 108, 0.08)', timeline: '#5E806C', particle: '#F7B6C6'
    }
  },
  summer: {
    cozy: {
      ink: '#3D2C24', bg1: '#F9F6EF', bg2: '#F3F7F7', accent: '#126982', accent2: '#AA4120', muted: '#655A53',
      seg: '#655A53', soft: '#EBF4F6', cardLine: '#C4DFE6', cardShadow: '#D7EBF0', frame1: '#2BA3A0', frame2: '#E26D5C',
      dot: 'rgba(18, 105, 130, 0.08)', timeline: '#8ED3DF', particle: '#8ED3DF'
    },
    sticker: {
      ink: '#3D2C24', bg1: '#F9F6EF', bg2: '#F7F4EC', accent: '#AA4120', accent2: '#126982', muted: '#655A53',
      seg: '#655A53', soft: '#F6EFE6', cardLine: '#E8D5BC', cardShadow: '#F0E3D1', frame1: '#E26D5C', frame2: '#5E806C',
      dot: 'rgba(226, 109, 92, 0.08)', timeline: '#5E806C', particle: '#F5C04A'
    }
  },
  autumn: {
    cozy: {
      ink: '#3D2C24', bg1: '#F9F6EF', bg2: '#F6EFE4', accent: '#A8421E', accent2: '#4A6B5D', muted: '#655A53',
      seg: '#655A53', soft: '#F5ECE0', cardLine: '#E5D0B8', cardShadow: '#EEDEC9', frame1: '#C8502A', frame2: '#B9862A',
      dot: 'rgba(168, 66, 30, 0.08)', timeline: '#DDB384', particle: '#D9783A'
    },
    sticker: {
      ink: '#3D2C24', bg1: '#F9F6EF', bg2: '#F5F0E6', accent: '#8E4E15', accent2: '#4A6B5D', muted: '#655A53',
      seg: '#655A53', soft: '#F4EDE0', cardLine: '#E2CCA8', cardShadow: '#EDE0C7', frame1: '#B9862A', frame2: '#5E806C',
      dot: 'rgba(142, 78, 21, 0.08)', timeline: '#C89B54', particle: '#E8B83A'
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
