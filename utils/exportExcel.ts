import { getPlaceById } from '~/data/places'
import {
  computeDayTimeline,
  estimateTravelMinutes,
  formatTripDayDate,
  isAirportPlace
} from '~/utils/routeMath'
import type { HotelStayItem, ItineraryPassItem, Place, PlannerState } from '~/types/travel'
import { getDestinationCurrency, getRecommendedPassesFor, resolveDestinationCountry } from '~/utils/destination'

// 依城市判斷當地幣別與預設匯率（使用者下載後可在「航班與匯率」工作表自由修改）
function getCurrencyConfig(state: PlannerState) {
  const countryHint = state.customPlaces?.find((p) => p.country)?.country
  // 解析不到國家就不假裝日幣，費用欄直接用台幣
  return getDestinationCurrency(state.cityId, state.customDestination, countryHint)
    || { code: 'TWD', label: '台幣', rateToTwd: 1 }
}

// 格式化耗時（比照試算表習慣：40min、1hr、1.5hr）
function formatDurationLabel(minutes: number): string {
  if (!minutes || minutes <= 0) return ''
  if (minutes < 60) return `${minutes}min`
  const hours = minutes / 60
  const rounded = Math.round(hours * 10) / 10
  return `${rounded}hr`
}

// 將交通方式精簡成試算表簡短標籤（鐵路、巴士、步行、自駕、計程車、飛機）
function simplifyTransportLabel(modeLabel: string): string {
  if (!modeLabel) return ''
  if (modeLabel.includes('飛機')) return '飛機'
  if (modeLabel.includes('步行')) return '步行'
  if (modeLabel.includes('自駕') || modeLabel.includes('開車')) return '自駕'
  if (modeLabel.includes('計程車')) return '計程車'
  if (modeLabel.includes('巴士') || modeLabel.includes('公車')) return '巴士'
  if (modeLabel.includes('地鐵')) return '地鐵'
  if (modeLabel.includes('鐵路') || modeLabel.includes('電車') || modeLabel.includes('特急') || modeLabel.includes('JR')) {
    return '鐵路'
  }
  return modeLabel.slice(0, 4)
}

// 取得地點地圖連結（韓國用 Naver Map，其餘用 Google Maps）
function buildPlaceMapUrl(place: Place, cityId: PlannerState['cityId']): string {
  const isKorea = place.country === '韓國' || (!place.country && (cityId === 'busan' || cityId === 'seoul'))
  if (isKorea) {
    return `https://map.naver.com/p/search/${encodeURIComponent(place.name)}`
  }
  if (place.lat && place.lng) {
    return `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name)}`
}

// 判斷是否為餐飲／美食類型（用來在備註欄標上暖鵝黃底色與「推薦吃」文案）
// 商圈／百貨就算有美食標籤也不是一間餐廳，不能寫「推薦吃『○○百貨』」。
function isFoodOrMealPlace(place: Place): boolean {
  if (
    place.id.startsWith('meal-breakfast-') ||
    place.id.startsWith('meal-lunch-') ||
    place.id.startsWith('meal-dinner-')
  ) {
    return true
  }
  if (['美食夜市', '餐廳', '美食', '咖啡廳'].includes(place.category)) return true
  const nonFoodCategory = ['商圈', '百貨', '景點', '文化', '購物', '住宿', '交通', '溫泉', '自然']
  if (nonFoodCategory.some((k) => (place.category || '').includes(k))) return false
  if (/百貨|商場|購物中心|outlet/i.test(place.name)) return false
  return (place.tags || []).some((t) =>
    ['燒肉', '拉麵', '海鮮', '早午餐'].includes(t)
  )
}

function transportModeLabelZh(mode: PlannerState['transportMode']): string {
  return mode === 'car' ? '自駕' : mode === 'taxi' ? '計程車' : '大眾運輸'
}

// 沒有已購票價時，用景點的台幣預估反推當地幣別估算，費用欄才不會整片空白；
// 已購票價優先，估算值在總計與說明列都有標示可自行修改。
function estimatedLocalCost(
  place: Place,
  currency: ReturnType<typeof getCurrencyConfig>
): number | '' {
  const twd = place.estimatedCostTwd
  if (!twd || twd <= 0 || isAirportPlace(place)) return ''
  const raw = twd / currency.rateToTwd
  const step = currency.code === 'KRW' || currency.code === 'VND' ? 1000 : currency.code === 'TWD' ? 10 : 100
  return Math.max(step, Math.round(raw / step) * step)
}

function getMealPrefix(place: Place, override?: string): string {
  if (override === 'none') return ''
  if (override === 'breakfast') return '(早餐)'
  if (override === 'lunch') return '(午餐)'
  if (override === 'tea') return '(下午茶)'
  if (override === 'dinner') return '(晚餐)'
  if (override === 'supper') return '(宵夜)'
  if (place.id.startsWith('meal-breakfast-')) return '(早餐)'
  if (place.id.startsWith('meal-lunch-')) return '(午餐)'
  if (place.id.startsWith('meal-dinner-')) return '(晚餐)'
  const mealTag = (place.tags || []).find((t) => ['早餐', '午餐', '下午茶', '晚餐', '宵夜'].includes(t))
  return mealTag ? `(${mealTag})` : ''
}

function isHotelPlace(place: Place): boolean {
  return place.id.startsWith('hotel-') || place.category === '住宿區域'
}

function resolvePlaceFromState(state: PlannerState, id: string): Place | undefined {
  if (state.hotel?.id === id) return state.hotel
  const stay = state.hotels?.find((h) => h.place.id === id)
  if (stay) return stay.place
  // 與規劃器一致：自訂站優先（同 id 時自訂資料才是使用者改過的版本）
  return state.customPlaces?.find((p) => p.id === id) || getPlaceById(id)
}

// 解析不到地點資料的站也不能從匯出消失：用站名覆寫或佔位名照樣出一列
function placeholderPlace(state: PlannerState, id: string, nameOverride?: string): Place {
  return {
    id,
    name: nameOverride?.trim() || '未命名站點（請回規劃器補站名）',
    cityId: state.cityId,
    cityName: '',
    country: '',
    category: '景點',
    lat: 0,
    lng: 0,
    stayMinutes: 60,
    openHours: '',
    summary: '',
    estimatedCostTwd: 0,
    tags: []
  }
}

function getAllHotels(state: PlannerState): HotelStayItem[] {
  if (state.hotels && state.hotels.length > 0) return state.hotels
  if (state.hotel) {
    return [
      {
        id: state.hotel.id,
        place: state.hotel,
        checkInDay: 1,
        checkOutDay: Math.max(2, state.days.length),
        note: state.hotelNote
      }
    ]
  }
  return []
}

// 找出指定天數當晚入住的飯店（最後一天退房不顯示當晚住宿）
function getHotelForNight(hotels: HotelStayItem[], dayNumber: number, totalDays: number): HotelStayItem | undefined {
  if (dayNumber >= totalDays && totalDays > 1) return undefined
  return hotels.find((h) => dayNumber >= h.checkInDay && dayNumber < h.checkOutDay) || hotels[0]
}

// 將分鐘數轉回 HH:MM
function addMinutesToTime(hhmm: string, delta: number): string {
  const [h, m] = hhmm.split(':').map((n) => Number(n) || 0)
  const total = Math.max(0, h * 60 + m + delta)
  const nh = Math.floor(total / 60) % 24
  const nm = total % 60
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`
}

export async function exportTripToExcel(state: PlannerState, cityLabel: string): Promise<void> {
  if (!import.meta.client) return

  // 動態載入 exceljs，避免影響首屏載入速度
  const ExcelJSModule = await import('exceljs')
  const ExcelJS = ExcelJSModule.default || ExcelJSModule
  const workbook = new ExcelJS.Workbook()
  workbook.creator = '走順路 SmoothWay'
  workbook.created = new Date()

  const currency = getCurrencyConfig(state)
  const allHotels = getAllHotels(state)
  const cityPasses: ItineraryPassItem[] = getRecommendedPassesFor(state.cityId, state.customDestination)
  const mustVisitSet = new Set((state as PlannerState & { mustVisitPlaceIds?: string[] }).mustVisitPlaceIds || [])

  // ─────────────────────────────────────────────
  // 工作表 1：每日行程表（比照 Google Sheets 經典粉灰配色）
  // ─────────────────────────────────────────────
  const sheet = workbook.addWorksheet('行程表', {
    views: [{ state: 'frozen', ySplit: 1 }]
  })

  sheet.columns = [
    { key: 'time', width: 16 },
    { key: 'place', width: 34 },
    { key: 'costLocal', width: 14 },
    { key: 'costTwd', width: 14 },
    { key: 'transport', width: 10 },
    { key: 'duration', width: 10 },
    { key: 'note', width: 48 }
  ]

  // 共用框線與字型樣式
  const thinBorder = {
    top: { style: 'thin' as const, color: { argb: 'FFD9D9D9' } },
    left: { style: 'thin' as const, color: { argb: 'FFD9D9D9' } },
    bottom: { style: 'thin' as const, color: { argb: 'FFD9D9D9' } },
    right: { style: 'thin' as const, color: { argb: 'FFD9D9D9' } }
  }
  const baseFontName = 'Microsoft JhengHei'

  // 第 1 列：深炭灰表頭
  const headerRow = sheet.addRow([
    '時間表',
    '地點',
    `費用(${currency.code})`,
    '費用(NTD)',
    '交通',
    '耗時',
    '備註'
  ])
  headerRow.height = 26
  headerRow.eachCell((cell, colNumber) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF434343' }
    }
    cell.font = {
      name: baseFontName,
      size: 11,
      bold: true,
      color: { argb: 'FFFFFFFF' }
    }
    cell.alignment = {
      vertical: 'middle',
      horizontal: colNumber === 3 || colNumber === 4 ? 'right' : colNumber === 5 || colNumber === 6 ? 'center' : 'left'
    }
    cell.border = thinBorder
  })

  // 紀錄所有可加總的金額列索引
  const firstDataRowIndex = 2

  // 輔助函式：套用一般內容列樣式與台幣公式
  function styleContentRow(
    row: ReturnType<typeof sheet.addRow>,
    options: {
      isPinkPlace?: boolean
      isFoodNote?: boolean
      linkUrl?: string
      linkText?: string
    } = {}
  ) {
    const rowIdx = row.number
    row.height = 24

    // 台幣欄位自動掛載公式（連動第二工作表「航班與匯率」的 B2 匯率）
    const twdCell = row.getCell(4)
    twdCell.value = {
      formula: `IF(C${rowIdx}="","",ROUND(C${rowIdx}*'航班與匯率'!$B$2,0))`
    }

    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      if (colNumber > 7) return
      cell.border = thinBorder
      cell.font = {
        name: baseFontName,
        size: 10.5,
        color: { argb: 'FF1F2937' }
      }
      cell.alignment = {
        vertical: 'middle',
        wrapText: colNumber === 2 || colNumber === 7,
        horizontal:
          colNumber === 3 || colNumber === 4
            ? 'right'
            : colNumber === 5 || colNumber === 6
              ? 'center'
              : 'left'
      }

      if (colNumber === 3 || colNumber === 4) {
        cell.numFmt = '#,##0'
      }

      if (colNumber === 2 && options.isPinkPlace) {
        cell.font = {
          name: baseFontName,
          size: 10.5,
          bold: true,
          color: { argb: 'FFC2185B' }
        }
      }

      if (colNumber === 7 && options.isFoodNote) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFCE8A6' }
        }
      }
    })

    // 若有地圖連結，在備註欄設為可點擊超連結（且非美食純文字備註時）
    if (options.linkUrl && !options.isFoodNote) {
      const noteCell = row.getCell(7)
      noteCell.value = {
        text: options.linkText || options.linkUrl,
        hyperlink: options.linkUrl
      }
      noteCell.font = {
        name: baseFontName,
        size: 10,
        underline: true,
        color: { argb: 'FF1D4ED8' }
      }
    }
  }

  // 逐日寫入資料
  state.days.forEach((day, dayIndex) => {
    const places = (day.placeIds || []).map((id, idx) => {
      const base = resolvePlaceFromState(state, id) || placeholderPlace(state, id, day.stopNameOverrides?.[idx])
      const customName = day.stopNameOverrides?.[idx]?.trim()
      return customName ? { ...base, name: customName } : base
    })

    const timeline = computeDayTimeline(
      places,
      day.dayNumber,
      state.transportMode,
      state.flight,
      day.stayOverrides,
      day.startTime,
      day.stopStartOverrides,
      day.segmentOverrides
    )
    const dateInfo = formatTripDayDate(state.startDate, day.dayNumber)

    // 組合當天桃紅標題摘要（例如：12/11(三) 關西機場 > 難波 > 心齋橋）
    const routeSpots = places
      .filter((p) => !isHotelPlace(p))
      .slice(0, 3)
      .map((p) => p.name.replace(/（.*?）|\(.*?\)/g, '').trim())
    const routeSummary = routeSpots.length > 0 ? routeSpots.join(' > ') : day.title || cityLabel
    const dayBannerTitle = dateInfo ? `${dateInfo.shortLabel} ${routeSummary}` : routeSummary

    // 桃紅色每日分隔列
    const dayRow = sheet.addRow([`DAY - ${day.dayNumber}`, dayBannerTitle, '', '', '', '', ''])
    dayRow.height = 25
    // 合併 B~G 欄讓標題文字寬敞不被截斷
    sheet.mergeCells(dayRow.number, 2, dayRow.number, 7)
    for (let c = 1; c <= 7; c++) {
      const cell = dayRow.getCell(c)
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE82E6B' }
      }
      cell.font = {
        name: baseFontName,
        size: 11,
        bold: true,
        color: { argb: 'FFFFFFFF' }
      }
      cell.alignment = {
        vertical: 'middle',
        horizontal: 'left'
      }
      cell.border = thinBorder
    }

    // Day 1 若有去程航班資訊，先補一列「飛機」移動列
    if (day.dayNumber === 1 && state.flight?.arrivalTime) {
      const firstAirport = places.find((p) => isAirportPlace(p))
      const depEst = addMinutesToTime(state.flight.arrivalTime, -180)
      const flightRow = sheet.addRow([
        `${depEst} > ${state.flight.arrivalTime}`,
        `台灣 > ${firstAirport ? firstAirport.name : `${cityLabel}機場`}`,
        '',
        '',
        '飛機',
        '3hr',
        state.flight.outboundFlightNo
          ? `去程班機 ${state.flight.outboundFlightNo}（${state.flight.arrivalTime} 抵達）`
          : `去程班機（${state.flight.arrivalTime} 抵達）`
      ])
      styleContentRow(flightRow)
    }

    // 逐站寫入：停留列 + 移動段列
    places.forEach((place, idx) => {
      const slot = timeline[idx]
      const next = places[idx + 1]
      const mealPrefix = getMealPrefix(place, day.stopMealOverrides?.[idx])
      const isFood = isFoodOrMealPlace(place)
      const isHotel = isHotelPlace(place)
      const isMust = mustVisitSet.has(place.id)
      const stayMins = slot?.stayMinutes || day.stayOverrides?.[idx] || place.stayMinutes || 60

      // 景點／餐廳／住宿列
      const timeRange = isHotel
        ? ''
        : slot
          ? `${slot.arrivalTime} > ${slot.departTime}`
          : ''

      const placeDisplayName = isHotel
        ? `(宿)${place.name}`
        : mealPrefix
          ? `${place.name} ${mealPrefix}`
          : place.name

      const ticket = day.tickets?.[idx]
      const hasTicket = Boolean(ticket?.purchased)
      const ticketPrefix = hasTicket
        ? `【已購票${ticket?.entryTime ? ` ${ticket.entryTime}` : ''}】`
        : ''
      const ticketUrl = (ticket?.ticketUrl || '').trim()
      const normalizedTicketUrl = ticketUrl
        ? /^https?:\/\//i.test(ticketUrl)
          ? ticketUrl
          : `https://${ticketUrl}`
        : ''

      let noteText = ''
      if (hasTicket) {
        noteText = `${ticketPrefix}${ticket?.note || place.summary || '點擊開啟票券'}`
      } else if (isFood) {
        noteText = place.summary
          ? `${mealPrefix ? `${mealPrefix.replace(/[()]/g, '')}推薦：` : '美食推薦：'}${place.summary}`
          : `推薦吃「${place.name}」`
      } else {
        noteText = [place.summary, place.openHours].filter(Boolean).join('｜')
      }
      const stopNote = day.stopNotes?.[idx]?.trim()
      if (stopNote) noteText = noteText ? `${stopNote}｜${noteText}` : stopNote

      const mapUrl = buildPlaceMapUrl(place, state.cityId)

      const stopRow = sheet.addRow([
        timeRange,
        placeDisplayName,
        hasTicket && ticket?.priceLocal ? ticket.priceLocal : estimatedLocalCost(place, currency),
        '',
        '',
        isHotel ? '' : formatDurationLabel(stayMins),
        noteText || mapUrl
      ])

      styleContentRow(stopRow, {
        isPinkPlace: isHotel || isMust || hasTicket,
        isFoodNote: isFood && !hasTicket,
        linkUrl: normalizedTicketUrl || (!isFood && !noteText ? mapUrl : undefined),
        linkText: normalizedTicketUrl ? `${noteText}（開啟票券）` : mapUrl
      })

      // 若沒有自填票券網址，且該景點本身有簡短文字說明，則附地圖連結
      if (!normalizedTicketUrl && !isFood && noteText && noteText.length < 36) {
        stopRow.getCell(7).value = {
          text: `${noteText}（點開地圖）`,
          hyperlink: mapUrl
        }
        stopRow.getCell(7).font = {
          name: baseFontName,
          size: 10,
          underline: true,
          color: { argb: 'FF1D4ED8' }
        }
      }

      // 若有下一站，加入兩站間的交通移動列（比照截圖「A站 > B站」）
      if (next) {
        const segOverride = day.segmentOverrides?.[idx]
        const segMode = segOverride?.mode || state.transportMode
        const seg = estimateTravelMinutes(
          place,
          next,
          segMode === 'car' ? 'car' : 'transit'
        )
        const segMinutes =
          typeof segOverride?.minutes === 'number'
            ? segOverride.minutes
            : segMode === 'walk'
              ? Math.max(3, Math.round((Math.max(0.2, seg.distanceKm) / 4.2) * 60))
              : seg.minutes
        const segModeLabel =
          segMode === 'walk'
            ? '步行'
            : segMode === 'car'
              ? state.carRental
                ? '自駕'
                : '計程車'
              : simplifyTransportLabel(seg.modeLabel)
        if (segMinutes >= 5) {
          const nextSlot = timeline[idx + 1]
          const segStart = slot?.departTime || ''
          const segEnd = nextSlot?.arrivalTime || (segStart ? addMinutesToTime(segStart, segMinutes) : '')
          const segPassId = day.segmentPasses?.[idx]
          const segPass = segPassId ? cityPasses.find((p) => p.id === segPassId) : undefined

          const segFrom = place.name.replace(/（.*?）|\(.*?\)/g, '').trim()
          const segTo = next.name.replace(/（.*?）|\(.*?\)/g, '').trim()
          const segNote = segPass
            ? `可使用套票：${segPass.name.split('（')[0]}`
            : ''

          const isKorea = resolveDestinationCountry(state.cityId, state.customDestination) === '韓國'
          const navUrl = isKorea
            ? `https://map.naver.com/p/search/${encodeURIComponent(next.name)}`
            : `https://www.google.com/maps/dir/?api=1&origin=${place.lat},${place.lng}&destination=${next.lat},${next.lng}&travelmode=${segMode === 'car' ? 'driving' : segMode === 'walk' ? 'walking' : 'transit'}`

          const segRow = sheet.addRow([
            segStart && segEnd ? `${segStart} > ${segEnd}` : '',
            `${segFrom} > ${segTo}`,
            '',
            '',
            segModeLabel,
            formatDurationLabel(segMinutes),
            segNote || navUrl
          ])

          styleContentRow(segRow, {
            linkUrl: !segNote ? navUrl : undefined,
            linkText: navUrl
          })
        }
      }
    })

    // 若當天尚未在時間軸放過住宿，自動補上當晚住宿列（桃紅字體）
    const hasHotelInTimeline = places.some((p) => isHotelPlace(p))
    const nightHotel = getHotelForNight(allHotels, day.dayNumber, state.days.length)
    if (!hasHotelInTimeline && nightHotel) {
      const hotelNote = nightHotel.note ? `★${nightHotel.note}` : ''
      const hotelLabel = hotelNote
        ? `(宿)${nightHotel.place.name}\n${hotelNote}`
        : `(宿)${nightHotel.place.name}`
      const hotelUrl = buildPlaceMapUrl(nightHotel.place, state.cityId)
      const hotelRow = sheet.addRow(['', hotelLabel, '', '', '', '', hotelUrl])
      styleContentRow(hotelRow, {
        isPinkPlace: true,
        linkUrl: hotelUrl,
        linkText: hotelUrl
      })
      if (hotelNote) {
        hotelRow.height = 36
      }
    }

    // 最後一天若有回程航班，補一列回程「飛機」
    if (dayIndex === state.days.length - 1 && state.flight?.departureTime) {
      const lastAirport = [...places].reverse().find((p) => isAirportPlace(p))
      const arrEst = addMinutesToTime(state.flight.departureTime, 180)
      const returnRow = sheet.addRow([
        `${state.flight.departureTime} > ${arrEst}`,
        `${lastAirport ? lastAirport.name : `${cityLabel}機場`} > 台灣`,
        '',
        '',
        '飛機',
        '3hr',
        state.flight.returnFlightNo
          ? `回程班機 ${state.flight.returnFlightNo}（${state.flight.departureTime} 起飛）`
          : `回程班機（${state.flight.departureTime} 起飛）`
      ])
      styleContentRow(returnRow)
    }

    // 每日之間保留 1 列空白列
    const blankRow = sheet.addRow(['', '', '', '', '', '', ''])
    blankRow.height = 14
  })

  // 底部「費用總計」列（使用 SUM 公式自動加總整張表）
  const lastDataRowIndex = sheet.rowCount
  const totalRow = sheet.addRow([
    'TOTAL',
    '整趟預估花費總計（費用為預估值，可直接修改 C 欄，台幣會自動換算）',
    { formula: `SUM(C${firstDataRowIndex}:C${lastDataRowIndex})` },
    { formula: `SUM(D${firstDataRowIndex}:D${lastDataRowIndex})` },
    '',
    '',
    `目前匯率 1 ${currency.code} = ${currency.rateToTwd} NTD（可至「航班與匯率」修改）`
  ])
  totalRow.height = 28
  totalRow.eachCell((cell, colNumber) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF3F4F6' }
    }
    cell.font = {
      name: baseFontName,
      size: 11,
      bold: true,
      color: { argb: colNumber === 1 ? 'FFE82E6B' : 'FF111827' }
    }
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF434343' } },
      bottom: { style: 'double', color: { argb: 'FF434343' } },
      left: thinBorder.left,
      right: thinBorder.right
    }
    cell.alignment = {
      vertical: 'middle',
      horizontal: colNumber === 3 || colNumber === 4 ? 'right' : 'left'
    }
    if (colNumber === 3 || colNumber === 4) {
      cell.numFmt = '#,##0'
    }
  })

  // ─────────────────────────────────────────────
  // 工作表 2：航班與匯率（提供動態匯率儲存格 B2 ＋ 機酒租車套票總覽）
  // ─────────────────────────────────────────────
  const infoSheet = workbook.addWorksheet('航班與匯率')
  infoSheet.columns = [
    { key: 'label', width: 22 },
    { key: 'value', width: 32 },
    { key: 'note', width: 42 }
  ]

  const infoHeader = infoSheet.addRow(['項目', '內容 / 數值', '說明'])
  infoHeader.height = 26
  infoHeader.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF434343' } }
    cell.font = { name: baseFontName, size: 11, bold: true, color: { argb: 'FFFFFFFF' } }
    cell.alignment = { vertical: 'middle', horizontal: 'left' }
  })

  // 第 2 列固定為匯率設定（B2 被第一工作表所有台幣公式引用）
  const rateRow = infoSheet.addRow([
    `匯率（1 ${currency.code} 兌 NTD）`,
    currency.rateToTwd,
    '直接修改 B2 數值，行程表所有台幣欄位會自動重新計算'
  ])
  rateRow.height = 24
  rateRow.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCE8A6' } }
  rateRow.getCell(2).font = { name: baseFontName, size: 11, bold: true, color: { argb: 'FFC2185B' } }
  rateRow.getCell(2).numFmt = '0.0000'

  infoSheet.addRow(['行程標題', state.title, ''])
  infoSheet.addRow(['目的地 / 天數', `${cityLabel} · ${state.days.length} 天`, state.startDate ? `出發日：${state.startDate}` : '未設定出發日'])
  infoSheet.addRow(['交通方式', transportModeLabelZh(state.transportMode), '每一段的實際方式以行程表交通欄為準'])
  infoSheet.addRow(['費用說明', '預估值（非即時票價）', '已購票券用你填的票價；其他景點用站內台幣預估反推當地幣別，下載後可直接修改 C 欄金額'])

  if (state.flight) {
    infoSheet.addRow([
      '去程班機',
      state.flight.outboundFlightNo || '未填班號',
      `抵達時間：${state.flight.arrivalTime}`
    ])
    infoSheet.addRow([
      '回程班機',
      state.flight.returnFlightNo || '未填班號',
      `起飛時間：${state.flight.departureTime}`
    ])
  }

  allHotels.forEach((h, i) => {
    infoSheet.addRow([
      `住宿 ${i + 1}（D${h.checkInDay}–D${h.checkOutDay}）`,
      h.place.name,
      h.note || buildPlaceMapUrl(h.place, state.cityId)
    ])
  })

  if (state.carRental) {
    infoSheet.addRow([
      '租車資訊',
      `${state.carRental.company || '自駕'} · ${state.carRental.pickupLocation}`,
      `取車 ${state.carRental.pickupTime} / 還車 ${state.carRental.returnTime}${state.carRental.note ? `（${state.carRental.note}）` : ''}`
    ])
  }

  const usedPassIds = new Set<string>()
  state.days.forEach((d) => {
    ;(d.passIds || []).forEach((id) => usedPassIds.add(id))
    Object.values(d.segmentPasses || {}).forEach((id) => {
      if (id) usedPassIds.add(id)
    })
  })
  const usedPasses = cityPasses.filter((p) => usedPassIds.has(p.id))
  usedPasses.forEach((p, i) => {
    infoSheet.addRow([`交通套票 ${i + 1}`, p.name, p.priceText])
  })

  infoSheet.eachRow((row, idx) => {
    if (idx === 1) return
    row.eachCell((cell) => {
      cell.border = thinBorder
      if (!cell.font?.name) {
        cell.font = { name: baseFontName, size: 10.5, color: { argb: 'FF1F2937' } }
      }
      cell.alignment = { vertical: 'middle', wrapText: true }
    })
  })

  // 輸出二進位並觸發瀏覽器下載
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const safeFileName = (state.title || `${cityLabel}行程表`).replace(/[\\/:*?"<>|]/g, '_')
  link.href = url
  link.download = `${safeFileName}.xlsx`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
