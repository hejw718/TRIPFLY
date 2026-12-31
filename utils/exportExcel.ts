import type { Place, PlannerState } from '~/types/travel'
import { getDestinationCurrency } from '~/utils/destination'
import { buildNaverPlaceUrl, buildPlaceMapLink } from '~/utils/placeMapLink'
import { isAirportPlace } from '~/utils/routeMath'
import { buildTripExportModel, type TripExportModel } from '~/utils/tripExportModel'
import { cleanOpenHours } from '~/utils/openHours'
import { carRentalTimesText } from '~/utils/carRentalText'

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
function simplifyTransportLabel(modeLabel: string, displayMode?: string): string {
  if (displayMode === 'walk') return '步行'
  if (displayMode === 'taxi') return '計程車'
  if (displayMode === 'car') return '自駕'
  if (!modeLabel) return ''
  if (modeLabel.includes('飛機')) return '飛機'
  if (modeLabel.includes('步行')) return '步行'
  if (modeLabel.includes('計程車')) return '計程車'
  if (modeLabel.includes('自駕') || modeLabel.includes('開車')) return '自駕'
  if (modeLabel.includes('巴士') || modeLabel.includes('公車')) return '巴士'
  if (modeLabel.includes('地鐵')) return '地鐵'
  if (modeLabel.includes('鐵路') || modeLabel.includes('電車') || modeLabel.includes('特急') || modeLabel.includes('JR')) {
    return '鐵路'
  }
  return modeLabel.slice(0, 4)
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

// 將分鐘數轉回 HH:MM
function addMinutesToTime(hhmm: string, delta: number): string {
  const [h, m] = hhmm.split(':').map((n) => Number(n) || 0)
  const total = Math.max(0, h * 60 + m + delta)
  const nh = Math.floor(total / 60) % 24
  const nm = total % 60
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`
}

export async function exportTripToExcel(
  state: PlannerState,
  cityLabel?: string,
  prebuiltModel?: TripExportModel
): Promise<void> {
  if (!import.meta.client) return

  // 動態載入 exceljs，避免影響首屏載入速度
  const ExcelJSModule = await import('exceljs')
  const ExcelJS = ExcelJSModule.default || ExcelJSModule
  const workbook = new ExcelJS.Workbook()
  workbook.creator = '直直走 SmoothWay'
  workbook.created = new Date()

  const model = prebuiltModel || buildTripExportModel(state, cityLabel)
  const resolvedCityLabel = model.cityLabel
  const currency = getCurrencyConfig(state)
  const isTwdOnly = currency.code === 'TWD'
  const colCount = isTwdOnly ? 6 : 7
  const noteColIdx = isTwdOnly ? 6 : 7
  const transportColIdx = isTwdOnly ? 4 : 5
  const durationColIdx = isTwdOnly ? 5 : 6
  const mustVisitSet = new Set((state as PlannerState & { mustVisitPlaceIds?: string[] }).mustVisitPlaceIds || [])

  // 統一組列 helper：當幣別本身就是台幣（TWD）時省略重複的換算欄
  const buildRowCells = (
    time: string,
    place: string,
    costLocal: number | '' | { formula: string },
    transport: string,
    duration: string,
    note: string,
    costTwd: number | '' | { formula: string } = ''
  ) =>
    isTwdOnly
      ? [time, place, costLocal, transport, duration, note]
      : [time, place, costLocal, costTwd, transport, duration, note]

  // ─────────────────────────────────────────────
  // 工作表 1：每日行程表（比照 Google Sheets 經典粉灰配色）
  // ─────────────────────────────────────────────
  const sheet = workbook.addWorksheet('行程表', {
    views: [{ state: 'frozen', ySplit: 1 }]
  })

  sheet.columns = isTwdOnly
    ? [
        { key: 'time', width: 16 },
        { key: 'place', width: 34 },
        { key: 'costLocal', width: 14 },
        { key: 'transport', width: 10 },
        { key: 'duration', width: 10 },
        { key: 'note', width: 48 }
      ]
    : [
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
  const headerRow = sheet.addRow(
    isTwdOnly
      ? ['時間表', '地點', '費用(NTD)', '交通', '耗時', '備註']
      : ['時間表', '地點', `費用(${currency.code})`, '費用(NTD)', '交通', '耗時', '備註']
  )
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
    const isCostCol = colNumber === 3 || (!isTwdOnly && colNumber === 4)
    const isCenterCol = colNumber === transportColIdx || colNumber === durationColIdx
    cell.alignment = {
      vertical: 'middle',
      horizontal: isCostCol ? 'right' : isCenterCol ? 'center' : 'left'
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

    // 外幣時，台幣欄位自動掛載公式（連動第二工作表「航班與匯率」的 B2 匯率）
    if (!isTwdOnly) {
      const twdCell = row.getCell(4)
      twdCell.value = {
        formula: `IF(C${rowIdx}="","",ROUND(C${rowIdx}*'航班與匯率'!$B$2,0))`
      }
    }

    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      if (colNumber > colCount) return
      cell.border = thinBorder
      cell.font = {
        name: baseFontName,
        size: 10.5,
        color: { argb: 'FF1F2937' }
      }
      const isCostCol = colNumber === 3 || (!isTwdOnly && colNumber === 4)
      const isCenterCol = colNumber === transportColIdx || colNumber === durationColIdx
      cell.alignment = {
        vertical: 'middle',
        wrapText: colNumber === 2 || colNumber === noteColIdx,
        horizontal: isCostCol ? 'right' : isCenterCol ? 'center' : 'left'
      }

      if (isCostCol) {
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

      if (colNumber === noteColIdx && options.isFoodNote) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFCE8A6' }
        }
      }
    })

    // 若有地圖連結，在備註欄設為可點擊超連結（且非美食純文字備註時）
    if (options.linkUrl && !options.isFoodNote) {
      const noteCell = row.getCell(noteColIdx)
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

  // 逐日寫入資料（統一吃共用 buildTripExportModel，不重算時間軸與交通）
  model.days.forEach((day, dayIndex) => {
    const stops = day.exportStops

    // 組合當天桃紅標題摘要（例如：12/11(三) 關西機場 > 難波 > 心齋橋）
    const routeSpots = stops
      .filter((s) => !s.isHotel)
      .slice(0, 3)
      .map((s) => s.displayName.replace(/（.*?）|\(.*?\)/g, '').trim())
    const routeSummary = routeSpots.length > 0 ? routeSpots.join(' > ') : day.title || resolvedCityLabel
    const dayBannerTitle = day.dateLabel ? `${day.dateLabel} ${routeSummary}` : routeSummary

    // 桃紅色每日分隔列
    const dayRow = sheet.addRow(buildRowCells(`DAY - ${day.dayNumber}`, dayBannerTitle, '', '', '', ''))
    dayRow.height = 25
    // 合併 B~最後一欄讓標題文字寬敞不被截斷
    sheet.mergeCells(dayRow.number, 2, dayRow.number, colCount)
    for (let c = 1; c <= colCount; c++) {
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
    if (day.dayNumber === 1 && model.flight?.arrivalTime) {
      const firstAirport = stops.find((s) => s.isAirport)
      const depEst = addMinutesToTime(model.flight.arrivalTime, -180)
      const flightRow = sheet.addRow(
        buildRowCells(
          `${depEst} > ${model.flight.arrivalTime}`,
          `台灣 > ${firstAirport ? firstAirport.displayName : `${resolvedCityLabel}機場`}`,
          '',
          '飛機',
          '3hr',
          model.flight.outboundFlightNo
            ? `去程班機 ${model.flight.outboundFlightNo}（${model.flight.arrivalTime} 抵達）`
            : `去程班機（${model.flight.arrivalTime} 抵達）`
        )
      )
      styleContentRow(flightRow)
    }

    // 逐站寫入：停留列 + 移動段列
    stops.forEach((stop, idx) => {
      const { place, time: slot, isHotel, mealLabel, stayMinutes: stayMins, ticket } = stop
      const nextStop = stops[idx + 1]
      const isFood = isFoodOrMealPlace(place)
      const isMust = mustVisitSet.has(place.id)

      // 景點／餐廳／住宿列
      const timeRange = isHotel
        ? ''
        : slot.arrivalTime && slot.departTime
          ? `${slot.arrivalTime} > ${slot.departTime}`
          : ''

      const placeDisplayName = isHotel
        ? /^(\(宿\)|住宿)/.test(stop.displayName)
          ? stop.displayName
          : `(宿)${stop.displayName}`
        : mealLabel
          ? `${stop.displayName} (${mealLabel})`
          : stop.displayName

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
          ? `${mealLabel ? `${mealLabel}推薦：` : '美食推薦：'}${place.summary}`
          : `推薦吃「${stop.displayName}」`
      } else {
        noteText = [place.summary, stop.openHoursLabel || cleanOpenHours(place.openHours)].filter(Boolean).join('｜')
      }
      if (stop.note) noteText = noteText ? `${stop.note}｜${noteText}` : stop.note

      const mapUrl = stop.mapLink?.url || ''

      const stopRow = sheet.addRow(
        buildRowCells(
          timeRange,
          placeDisplayName,
          isHotel
            ? ''
            : hasTicket && ticket?.priceLocal
              ? ticket.priceLocal
              : estimatedLocalCost(place, currency),
          '',
          isHotel ? '' : formatDurationLabel(stayMins),
          noteText || (mapUrl ? '開啟地圖' : '')
        )
      )

      styleContentRow(stopRow, {
        isPinkPlace: isHotel || isMust || hasTicket,
        isFoodNote: isFood && !hasTicket,
        linkUrl: normalizedTicketUrl || (!isFood && !noteText && mapUrl ? mapUrl : undefined),
        linkText: normalizedTicketUrl ? `${noteText}（開啟票券）` : '開啟地圖'
      })

      // 若沒有自填票券網址，且該景點本身有簡短文字說明，則附地圖連結
      if (!normalizedTicketUrl && !isFood && mapUrl && noteText && noteText.length < 36) {
        stopRow.getCell(noteColIdx).value = {
          text: `${noteText}（點開地圖）`,
          hyperlink: mapUrl
        }
        stopRow.getCell(noteColIdx).font = {
          name: baseFontName,
          size: 10,
          underline: true,
          color: { argb: 'FF1D4ED8' }
        }
      }

      // 若有下一站，加入兩站間的交通移動列（吃共用 resolveSegmentDisplay，完整支援計程車／自駕／步行／大眾運輸）
      if (nextStop && stop.segmentToNext) {
        const seg = stop.segmentToNext
        const segMinutes = seg.minutes
        const segModeLabel = simplifyTransportLabel(seg.modeLabel, seg.displayMode)
        if (segMinutes >= 5) {
          const segStart = slot.departTime || ''
          const segEnd =
            nextStop.time.arrivalTime || (segStart ? addMinutesToTime(segStart, segMinutes) : '')
          const segFrom = stop.displayName.replace(/（.*?）|\(.*?\)/g, '').trim()
          const segTo = nextStop.displayName.replace(/（.*?）|\(.*?\)/g, '').trim()
          const segNote = stop.segmentPass
            ? `可使用套票：${stop.segmentPass.name.split('（')[0]}`
            : ''

          const isKorea = model.countryHint === '韓國'
          const travelQueryMode =
            seg.displayMode === 'car' || seg.displayMode === 'taxi'
              ? 'driving'
              : seg.displayMode === 'walk'
                ? 'walking'
                : 'transit'
          const navUrl = isKorea
            ? buildNaverPlaceUrl(nextStop.place)
            : `https://www.google.com/maps/dir/?api=1&origin=${place.lat},${place.lng}&destination=${nextStop.place.lat},${nextStop.place.lng}&travelmode=${travelQueryMode}`

          const segRow = sheet.addRow(
            buildRowCells(
              segStart && segEnd ? `${segStart} > ${segEnd}` : '',
              `${segFrom} > ${segTo}`,
              '',
              segModeLabel,
              formatDurationLabel(segMinutes),
              segNote || '開啟路線導航'
            )
          )

          styleContentRow(segRow, {
            linkUrl: !segNote ? navUrl : undefined,
            linkText: '開啟路線導航'
          })
        }
      }
    })

    // 若當天尚未在時間軸放過真實住宿，自動補上當晚真實住宿列（不印佔位飯店）
    const hasHotelInTimeline = stops.some((s) => s.isHotel)
    const nightHotel = day.nightHotel
    if (!hasHotelInTimeline && nightHotel) {
      const hotelNote = nightHotel.note ? `★${nightHotel.note}` : ''
      const hotelName = /^(\(宿\)|住宿)/.test(nightHotel.place.name)
        ? nightHotel.place.name
        : `(宿)${nightHotel.place.name}`
      const hotelLabel = hotelNote ? `${hotelName}\n${hotelNote}` : hotelName
      const hotelUrl = buildPlaceMapLink(nightHotel.place, model.countryHint)?.url || ''
      const hotelRow = sheet.addRow(buildRowCells('', hotelLabel, '', '', '', hotelUrl ? '開啟地圖' : ''))
      styleContentRow(hotelRow, {
        isPinkPlace: true,
        linkUrl: hotelUrl || undefined,
        linkText: '開啟地圖'
      })
      if (hotelNote) {
        hotelRow.height = 36
      }
    }

    // 最後一天若有回程航班，補一列回程「飛機」
    if (dayIndex === model.days.length - 1 && model.flight?.departureTime) {
      const lastAirport = [...stops].reverse().find((s) => s.isAirport)
      const arrEst = addMinutesToTime(model.flight.departureTime, 180)
      const returnRow = sheet.addRow(
        buildRowCells(
          `${model.flight.departureTime} > ${arrEst}`,
          `${lastAirport ? lastAirport.displayName : `${resolvedCityLabel}機場`} > 台灣`,
          '',
          '飛機',
          '3hr',
          model.flight.returnFlightNo
            ? `回程班機 ${model.flight.returnFlightNo}（${model.flight.departureTime} 起飛）`
            : `回程班機（${model.flight.departureTime} 起飛）`
        )
      )
      styleContentRow(returnRow)
    }

    // 每日之間保留 1 列空白列
    const blankRow = sheet.addRow(buildRowCells('', '', '', '', '', ''))
    blankRow.height = 14
  })

  // 底部「費用總計」列（使用 SUM 公式自動加總整張表）
  const lastDataRowIndex = sheet.rowCount
  const totalRow = sheet.addRow(
    buildRowCells(
      'TOTAL',
      isTwdOnly
        ? '整趟預估花費總計（費用為預估值，可直接修改金額）'
        : '整趟預估花費總計（費用為預估值，可直接修改 C 欄，台幣會自動換算）',
      { formula: `SUM(C${firstDataRowIndex}:C${lastDataRowIndex})` },
      '',
      '',
      isTwdOnly
        ? '費用皆以台幣估算，可依實際花費直接修改'
        : `目前匯率 1 ${currency.code} = ${currency.rateToTwd} NTD（可至「航班與匯率」修改）`,
      { formula: `SUM(D${firstDataRowIndex}:D${lastDataRowIndex})` }
    )
  )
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
    const isCostCol = colNumber === 3 || (!isTwdOnly && colNumber === 4)
    cell.alignment = {
      vertical: 'middle',
      horizontal: isCostCol ? 'right' : 'left'
    }
    if (isCostCol) {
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

  // 外幣行程第 2 列固定為匯率設定（B2 被第一工作表所有台幣公式引用）
  if (!isTwdOnly) {
    const rateRow = infoSheet.addRow([
      `匯率（1 ${currency.code} 兌 NTD）`,
      currency.rateToTwd,
      '直接修改 B2 數值，行程表所有台幣欄位會自動重新計算'
    ])
    rateRow.height = 24
    rateRow.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCE8A6' } }
    rateRow.getCell(2).font = { name: baseFontName, size: 11, bold: true, color: { argb: 'FFC2185B' } }
    rateRow.getCell(2).numFmt = '0.0000'
  }

  infoSheet.addRow(['行程標題', model.title, ''])
  infoSheet.addRow(['目的地 / 天數', `${resolvedCityLabel} · ${model.daysCount} 天`, model.startDate ? `出發日：${model.startDate}` : '未設定出發日'])
  infoSheet.addRow(['交通方式', model.transportModeLabel, '每一段的實際方式以行程表交通欄為準'])
  infoSheet.addRow(['費用說明', '預估值（非即時票價）', '已購票券用你填的票價；其他景點用站內台幣預估反推當地幣別，下載後可直接修改 C 欄金額'])

  if (model.flight) {
    infoSheet.addRow([
      '去程班機',
      model.flight.outboundFlightNo || '未填班號',
      `抵達時間：${model.flight.arrivalTime}`
    ])
    infoSheet.addRow([
      '回程班機',
      model.flight.returnFlightNo || '未填班號',
      `起飛時間：${model.flight.departureTime}`
    ])
  }

  if (model.hasRealHotel) {
    model.hotels.forEach((h, i) => {
      infoSheet.addRow([
        `住宿 ${i + 1}（D${h.checkInDay}–D${h.checkOutDay}）`,
        h.place.name,
        h.note || buildPlaceMapLink(h.place, model.countryHint)?.url || ''
      ])
    })
  } else if (!model.isLocal) {
    // 只排當地的行程不住宿，不提醒「尚未填寫住宿」
    infoSheet.addRow(['住宿', '尚未填寫住宿', ''])
  }

  if (model.carRental) {
    infoSheet.addRow([
      '租車資訊',
      `${model.carRental.company || '自駕'} · ${model.carRental.pickupLocation}`,
      `${carRentalTimesText(model.carRental, ' / ')}${model.carRental.note ? `（${model.carRental.note}）` : ''}`
    ])
  }

  model.usedPasses.forEach((p, i) => {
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
  const safeFileName = (model.title || `${resolvedCityLabel}行程表`).replace(/[\\/:*?"<>|]/g, '_')
  link.href = url
  link.download = `${safeFileName}.xlsx`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
