const LOCAL_DATE_TIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(?:[zZ]|[+-]\d{2}:?\d{2})?$/

const pad = (value: number, length = 2) => `${value}`.padStart(length, '0')

export const parseLocalDateTime = (value: Date | string): Date => {
  if (value instanceof Date) return new Date(value.getTime())
  const match = value.match(LOCAL_DATE_TIME_RE)
  if (match) {
    const [, year, month, day, hour, minute, second = '0', millisecond = '0'] = match
    return new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second),
      Number(millisecond.padEnd(3, '0'))
    )
  }
  return new Date(value)
}

export const toLocalIso = (value: Date | string): string => {
  const date = parseLocalDateTime(value)
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`
}

export const toIso = (value: Date | string): string => parseLocalDateTime(value).toISOString()

export const toTimestamp = (value: Date | string): number => parseLocalDateTime(value).getTime()

export const startOfToday = (): Date => {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

export const endOfDay = (value: Date): Date =>
  new Date(value.getFullYear(), value.getMonth(), value.getDate(), 23, 59, 59, 999)

export const addDays = (value: Date, days: number): Date =>
  new Date(value.getFullYear(), value.getMonth(), value.getDate() + days, value.getHours(), value.getMinutes())

export const formatDate = (value?: string | null): string => {
  if (!value) return '-'
  const date = parseLocalDateTime(value)
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

export const formatDateTime = (value?: string | null): string => {
  if (!value) return '-'
  const date = parseLocalDateTime(value)
  const minutes = `${date.getMinutes()}`.padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${date.getHours()}:${minutes}`
}

export const formatTimeRange = (start?: string | null, end?: string | null): string => {
  if (!start) return '-'
  const startDate = parseLocalDateTime(start)
  const startMinutes = `${startDate.getMinutes()}`.padStart(2, '0')
  if (!end) return `${startDate.getHours()}:${startMinutes}`
  const endDate = parseLocalDateTime(end)
  const endMinutes = `${endDate.getMinutes()}`.padStart(2, '0')
  return `${startDate.getHours()}:${startMinutes}-${endDate.getHours()}:${endMinutes}`
}

export const isoFromDateAndTime = (date: string, time: string): string => {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  return toLocalIso(new Date(year, month - 1, day, hour, minute))
}

export const todayInputValue = (): string => {
  const now = new Date()
  const month = `${now.getMonth() + 1}`.padStart(2, '0')
  const day = `${now.getDate()}`.padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}
