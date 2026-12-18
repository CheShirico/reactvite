// «Открыто ли сейчас» считает код, а не модель: она плохо сравнивает время с графиком.

/** [открытие, закрытие] в часах. Закрытие больше 24 значит «после полуночи»: 26 — до 02:00 следующего дня. null — выходной. */
export type Hours = [open: number, close: number] | null

/** Часы по дням недели: 0 — воскресенье, 1 — понедельник … 6 — суббота. */
export type Week = readonly [Hours, Hours, Hours, Hours, Hours, Hours, Hours]

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DAY_NAMES = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота']

const clock = (hour: number) => `${String(hour % 24).padStart(2, '0')}:00`

/** День недели и минуты от полуночи в Казахстане (вся страна живёт по UTC+5). */
function almatyNow(date: Date): { weekday: number; minutes: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Almaty', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  )
  return { weekday: WEEKDAYS.indexOf(parts.weekday), minutes: Number(parts.hour) * 60 + Number(parts.minute) }
}

/** Готовая фраза для консультанта: открыто или закрыто сейчас и что дальше. */
export function openStatus(week: Week, now = new Date()): string {
  const { weekday, minutes } = almatyNow(now)
  const today = week[weekday]
  const yesterday = week[(weekday + 6) % 7]

  if (today && minutes >= today[0] * 60 && minutes < today[1] * 60) return `ОТКРЫТО, сегодня работает до ${clock(today[1])}`
  // смена, начатая вчера, заканчивается после полуночи
  if (yesterday && yesterday[1] > 24 && minutes < (yesterday[1] - 24) * 60) return `ОТКРЫТО (вчерашняя смена), закроется в ${clock(yesterday[1])}`

  for (let ahead = 0; ahead <= 7; ahead++) {
    const day = (weekday + ahead) % 7
    const hours = week[day]
    if (hours && (ahead > 0 || minutes < hours[0] * 60)) {
      const when = ahead === 0 ? `сегодня (${DAY_NAMES[day]})` : ahead === 1 ? `завтра (${DAY_NAMES[day]})` : DAY_NAMES[day]
      // если сегодня уже отработали, так и пишем: иначе «сегодня закрыто» прозвучит как выходной
      const closed = today && minutes >= today[1] * 60 ? `ЗАКРЫТО (сегодня работали до ${clock(today[1])})` : 'ЗАКРЫТО'
      return `${closed}. Ближайшее открытие: ${when} в ${clock(hours[0])}`
    }
  }
  return 'ЗАКРЫТО'
}
