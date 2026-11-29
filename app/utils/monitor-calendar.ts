import { getMonitorDate } from '#shared/utils/monitor'

export const monitorColors = {
  empty: 'bg-(--color-fill-3)',
  failed: 'bg-red-500',
  low: 'bg-green-200',
  medium: 'bg-green-400',
  high: 'bg-green-600',
  full: 'bg-green-800 in-[.dark-mode]:bg-green-700'
}

export function getMonitorDayColor(counts?: MonitorCounts) {
  if (!counts?.total) return monitorColors.empty
  if (counts.success === 0) return monitorColors.failed
  if (counts.success === counts.total) return monitorColors.full
  const rate = counts.success / counts.total
  if (rate >= 0.99) return monitorColors.high
  if (rate >= 0.9) return monitorColors.medium
  return monitorColors.low
}

export function resolveMonitorTimeZone(...candidates: unknown[]): string {
  for (const timeZone of candidates) {
    if (typeof timeZone !== 'string' || !timeZone) continue
    try {
      return new Intl.DateTimeFormat('en', { timeZone }).resolvedOptions()
        .timeZone
    } catch {
      // Cookie 中的旧时区名称可能已失效，继续尝试请求提供的时区。
    }
  }
  return 'UTC'
}

export function getMonitorCalendar(
  boundaries: number[],
  locale: string,
  timeZone: string
) {
  const dateFormat = new Intl.DateTimeFormat(locale, {
    calendar: 'gregory',
    timeZone,
    dateStyle: 'full'
  })
  const monthFormat = new Intl.DateTimeFormat(locale, {
    calendar: 'gregory',
    timeZone,
    month: 'short'
  })
  const weekdayFormat = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    timeZone: 'UTC'
  })
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    weekdayFormat.format(Date.UTC(2023, 0, 1 + i))
  )
  const offset = getMonitorDate(boundaries[0]!, timeZone).day()
  const months: { column: number; label: string }[] = []
  const days = boundaries.slice(0, -1).map((start, i) => {
    const dayOfMonth = getMonitorDate(start, timeZone).date()
    // 首月太短时给下个月的月份标签留出空间。
    if (dayOfMonth === 1 || (i === 0 && dayOfMonth <= 15)) {
      months.push({
        column: Math.floor((offset + i) / 7) + 1,
        label: monthFormat.format(start)
      })
    }
    return { start, label: dateFormat.format(start) }
  })
  return { offset, months, weekdays, days }
}
