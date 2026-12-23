const zone = "America/Kentucky/Louisville"

export function louisvilleToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now)
  const value = name => parts.find(part => part.type === name)?.value
  return `${value("year")}-${value("month")}-${value("day")}`
}

export function eventDate(event) {
  return `${event.year}-${String(event.month + 1).padStart(2, "0")}-${String(event.day).padStart(2, "0")}`
}

export function upcomingEvents(events, today = louisvilleToday()) {
  return events.filter(event => eventDate(event) >= today).sort((a, b) =>
    eventDate(a).localeCompare(eventDate(b)) ||
    (a.allDay ? "00:00" : a.startTime || "99:99").localeCompare(b.allDay ? "00:00" : b.startTime || "99:99") ||
    a.title.localeCompare(b.title),
  )
}

export function nextEventAfterMonth(events, year, month, today = louisvilleToday()) {
  const endOfMonth = `${year}-${String(month + 1).padStart(2, "0")}-31`
  return upcomingEvents(events, today).find(event => eventDate(event) > endOfMonth)
}
