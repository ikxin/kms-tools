import dayjs, { type Dayjs } from 'dayjs'
import timezone from 'dayjs/plugin/timezone.js'
import utc from 'dayjs/plugin/utc.js'

dayjs.extend(utc)
dayjs.extend(timezone)

export function getMonitorDate(value: Date | number, timeZone: string) {
  return dayjs(value).tz(timeZone)
}

function startOfMonitorDay(
  calendarDate: Dayjs,
  timeZone: string,
  previousOffset = calendarDate.subtract(1, 'day').tz(timeZone).utcOffset()
) {
  // calendarDate 的 UTC 年月日代表访客的本地日期。午夜回拨时，前一天的偏移对应第一次零点。
  const candidate = calendarDate.subtract(previousOffset, 'minute')
  if (candidate.tz(timeZone).utcOffset() === previousOffset) {
    return candidate.valueOf()
  }
  return dayjs.tz(calendarDate.format('YYYY-MM-DD'), timeZone).valueOf()
}

export function getMonitorRange(
  year?: number,
  today = new Date(),
  timeZone = dayjs.tz.guess()
) {
  if (year !== undefined) {
    const january = dayjs.utc(`${year}-01-01`)
    return {
      start: startOfMonitorDay(january, timeZone),
      end: startOfMonitorDay(january.add(1, 'year'), timeZone)
    }
  }

  const localToday = dayjs.utc(
    getMonitorDate(today, timeZone).format('YYYY-MM-DD')
  )
  return {
    start: startOfMonitorDay(localToday.subtract(364, 'day'), timeZone),
    end: startOfMonitorDay(localToday.add(1, 'day'), timeZone)
  }
}

export function getMonitorDayBoundaries(
  start: number,
  end: number,
  timeZone: string
) {
  const boundaries: number[] = []
  let boundary = start
  while (boundary < end) {
    boundaries.push(boundary)
    const localDay = getMonitorDate(boundary, timeZone)
    const nextDate = dayjs.utc(localDay.format('YYYY-MM-DD')).add(1, 'day')
    boundary = startOfMonitorDay(nextDate, timeZone, localDay.utcOffset())
  }
  boundaries.push(end)
  return boundaries
}
