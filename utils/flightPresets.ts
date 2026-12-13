// 還沒訂機票時的常見排列：先用預估時間排首尾日，訂好再改成實際時間。
// arrival = 去程抵達當地時間，departure = 回程當地起飛時間。
export const FLIGHT_TIME_PRESETS = [
  { id: 'early-late', label: '早去晚回', arrival: '09:00', departure: '21:00' },
  { id: 'early-noon', label: '早去午回', arrival: '09:00', departure: '14:00' },
  { id: 'noon-late', label: '午去晚回', arrival: '14:00', departure: '21:00' },
  { id: 'noon-noon', label: '午去午回', arrival: '14:00', departure: '14:00' },
  { id: 'late-late', label: '晚去晚回', arrival: '19:00', departure: '21:00' },
  { id: 'late-early', label: '晚去早回', arrival: '19:00', departure: '09:00' },
] as const
