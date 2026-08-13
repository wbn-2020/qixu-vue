const ISO_INSTANT_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2})$/

function isLeapYear(year: number) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
}

function validCalendarDate(year: number, month: number, day: number) {
  const daysInMonth = [
    31,
    isLeapYear(year) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ]
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth[month - 1]
}

export function parseValidDate(value?: string | null) {
  if (!value) return undefined
  const match = ISO_INSTANT_PATTERN.exec(value)
  if (!match) return undefined

  const [, yearText, monthText, dayText, hourText, minuteText, secondText, fraction, zone] =
    match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const hour = Number(hourText)
  const minute = Number(minuteText)
  const second = Number(secondText)
  if (
    !validCalendarDate(year, month, day) ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return undefined
  }

  if (zone !== 'Z') {
    const offsetHour = Number(zone.slice(1, 3))
    const offsetMinute = Number(zone.slice(4, 6))
    if (
      offsetHour > 18 ||
      offsetMinute > 59 ||
      (offsetHour === 18 && offsetMinute !== 0)
    ) {
      return undefined
    }
  }

  const milliseconds = fraction
    ? `.${fraction.slice(0, 3).padEnd(3, '0')}`
    : ''
  const date = new Date(
    `${yearText}-${monthText}-${dayText}T${hourText}:${minuteText}:${secondText}${milliseconds}${zone}`,
  )
  return Number.isFinite(date.getTime()) ? date : undefined
}

export function validTimestamp(value?: string | null) {
  return parseValidDate(value)?.getTime()
}

export function safeHttpsUrl(value?: string | null) {
  if (!value) return undefined
  try {
    const url = new URL(value)
    if (
      url.protocol !== 'https:' ||
      !url.hostname ||
      url.username ||
      url.password ||
      url.port
    ) {
      return undefined
    }
    return url.href
  } catch {
    return undefined
  }
}
