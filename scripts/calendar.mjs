import { readFileSync } from "node:fs"
import { resolve, sep } from "node:path"
import ical from "node-ical"
import { DateTime } from "luxon"

const zone = "America/Kentucky/Louisville"
const dateOnly = /^\d{4}-\d{2}-\d{2}$/
const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/

function manualEvent(event) {
  const title = event.title?.trim()
  const allDay = !event.startTime
  const start = DateTime.fromISO(allDay ? event.date : `${event.date}T${event.startTime}`, { zone })
  if (!title || !dateOnly.test(event.date) || !start.isValid || (!allDay && !clock.test(event.startTime))) {
    throw new Error(`Calendar: check the title, date, and start time for “${title || "untitled event"}”.`)
  }
  const end = event.endTime ? DateTime.fromISO(`${event.date}T${event.endTime}`, { zone }) : null
  if (end && (allDay || !clock.test(event.endTime) || !end.isValid || end <= start)) {
    throw new Error(`Calendar: the end time for “${title}” must be after its start time on the same day.`)
  }
  return {
    id: `manual-${event.date}-${encodeURIComponent(title.toLowerCase())}@bsa-uofl`,
    title, start, end, allDay, hasStartTime: !allDay, details: event.details, venue: event.venue,
    poster: event.poster, contact: event.contact, contactEmail: event.contactEmail,
  }
}

const hidden = event => ["PRIVATE", "CONFIDENTIAL"].includes(String(event.class).toUpperCase()) || String(event.status).toUpperCase() === "CANCELLED"

function importedTime(date, original, allDay) {
  if (allDay) return DateTime.fromJSDate(date, { zone: original.tz || "local" })
  // An unzoned time in an iCal export is interpreted as Louisville wall time.
  return original.tz
    ? DateTime.fromJSDate(date, { zone })
    : DateTime.fromJSDate(date).setZone(zone, { keepLocalTime: true })
}

function importedEvents(text, now) {
  if (!text) return []
  if (!/^BEGIN:VCALENDAR\s*$/mi.test(text) || !/^END:VCALENDAR\s*$/mi.test(text)) {
    throw new Error("Calendar: the selected file is not a valid .ics calendar.")
  }
  const year = DateTime.fromJSDate(now, { zone }).year
  const from = new Date(Date.UTC(year - 1, 0, 1))
  const to = new Date(Date.UTC(year + 2, 0, 1))
  return Object.values(ical.sync.parseICS(text)).flatMap(event => {
    if (event.type !== "VEVENT" || !event.start || hidden(event)) return []
    const instances = event.rrule
      ? ical.expandRecurringEvent(event, { from, to, maxIterations: 5000 })
      : ical.expandRecurringEvent(event, { from: new Date(event.start.getTime() - 86400000), to: new Date(event.start.getTime() + 86400000) })
    return instances.filter(instance => !hidden(instance.event)).map(instance => {
      const original = instance.event
      const start = importedTime(instance.start, original.start, instance.isFullDay)
      const end = instance.end ? importedTime(instance.end, original.end || original.start, instance.isFullDay) : null
      return {
        id: `import-${encodeURIComponent(event.uid)}-${instance.start.getTime()}@bsa-uofl`,
        title: instance.summary || "Calendar event",
        start, end, allDay: instance.isFullDay, details: original.description, venue: original.location,
      }
    })
  })
}

const textValue = value => String(value).replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/([,;])/g, "\\$1")
const stamp = value => value.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'")
const icalDate = value => value.toFormat("yyyyMMdd")

function fold(line) {
  const parts = []
  let current = ""
  let bytes = 0
  for (const char of line) {
    const width = Buffer.byteLength(char)
    if (bytes + width > 75) {
      parts.push(current)
      current = " "
      bytes = 1
    }
    current += char
    bytes += width
  }
  return [...parts, current].join("\r\n")
}

export function makeCalendar(data, importText = "", now = new Date()) {
  const manual = (data.events ?? []).map(manualEvent)
  const eventKey = event => `${event.start.toISODate()}|${String(event.title).trim().toLowerCase()}`
  const imported = importedEvents(importText, now)
  const importedKeys = new Set(imported.map(eventKey))
  const manualByKey = new Map(manual.map(event => [eventKey(event), event]))
  const posterByKey = new Map((data.posters ?? []).map(entry => [`${entry.date}|${String(entry.title).trim().toLowerCase()}`, entry.poster]))
  const all = [
    ...imported.map(event => {
      const override = manualByKey.get(eventKey(event))
      return {
        ...event,
        ...(override?.poster && { poster: override.poster }),
        ...(override?.details && { details: override.details }),
        ...(override?.venue && { venue: override.venue }),
        ...(override?.contact && { contact: override.contact }),
        ...(override?.contactEmail && { contactEmail: override.contactEmail }),
        ...(override?.hasStartTime && { start: override.start, end: override.end, allDay: override.allDay }),
        ...(posterByKey.get(eventKey(event)) && { poster: posterByKey.get(eventKey(event)) }),
      }
    }),
    ...manual.filter(event => !importedKeys.has(eventKey(event))),
  ]
    .sort((a, b) => a.start.toISODate().localeCompare(b.start.toISODate()) || a.start.toMillis() - b.start.toMillis())
  const timestamp = stamp(DateTime.fromJSDate(now))
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BSA UofL//Events//EN",
    "CALSCALE:GREGORIAN", "X-WR-CALNAME:BSA UofL Events",
    ...all.flatMap(event => [
      "BEGIN:VEVENT", `UID:${event.id}`, `DTSTAMP:${timestamp}`,
      event.allDay ? `DTSTART;VALUE=DATE:${icalDate(event.start)}` : `DTSTART:${stamp(event.start)}`,
      ...(event.end && event.end > event.start ? [event.allDay ? `DTEND;VALUE=DATE:${icalDate(event.end)}` : `DTEND:${stamp(event.end)}`] : []),
      `SUMMARY:${textValue(event.title)}`,
      ...(event.details ? [`DESCRIPTION:${textValue(event.details)}`] : []),
      ...(event.venue ? [`LOCATION:${textValue(event.venue)}`] : []),
      "END:VEVENT",
    ]),
    "END:VCALENDAR", "",
  ].map(fold).join("\r\n")
  const events = all.map(event => ({
    id: event.id, title: event.title, year: event.start.year, month: event.start.month - 1, day: event.start.day,
    time: event.allDay ? undefined : `${event.start.toFormat("h:mm a")}${event.end && event.end > event.start ? ` – ${event.end.toFormat("h:mm a")}` : ""} ET`,
    details: event.details, venue: event.venue, poster: event.poster, contact: event.contact, contactEmail: event.contactEmail,
  }))
  return { events, ics }
}

export function readCalendar(root) {
  const configFile = resolve(root, "content/calendar.json")
  const config = JSON.parse(readFileSync(configFile, "utf8"))
  const dependencies = [configFile]
  let importText = ""
  if (config.importFile) {
    const dir = resolve(root, "content/imports")
    const prefix = "/calendar-imports/"
    const file = resolve(dir, config.importFile.slice(prefix.length))
    if (!config.importFile.startsWith(prefix) || !file.startsWith(`${dir}${sep}`) || !file.toLowerCase().endsWith(".ics")) {
      throw new Error("Calendar: select an .ics upload from the Calendar imports folder.")
    }
    dependencies.push(file)
    const bytes = readFileSync(file)
    if (bytes.length > 5_000_000) throw new Error("Calendar: upload an .ics export smaller than 5 MB.")
    importText = bytes.toString("utf8").replace(/^\uFEFF/, "")
  }
  return { ...makeCalendar(config, importText), dependencies }
}
