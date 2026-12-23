import { readFileSync, readdirSync } from "node:fs"
import { basename, resolve, sep } from "node:path"
import ical from "node-ical"
import { DateTime } from "luxon"

const zone = "America/Kentucky/Louisville"
const dateOnly = /^\d{4}-\d{2}-\d{2}$/
const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/

function importedTime(date, original, allDay) {
  if (allDay) return DateTime.fromJSDate(date, { zone: original?.tz || "local" })
  return original?.tz
    ? DateTime.fromJSDate(date, { zone })
    : DateTime.fromJSDate(date).setZone(zone, { keepLocalTime: true })
}

export function parseImport(text, now = new Date()) {
  if (!/^BEGIN:VCALENDAR\s*$/mi.test(text) || !/^END:VCALENDAR\s*$/mi.test(text)) {
    throw new Error("Calendar: the selected file is not a valid .ics calendar.")
  }
  const year = DateTime.fromJSDate(now, { zone }).year
  const from = new Date(Date.UTC(year - 1, 0, 1))
  const to = new Date(Date.UTC(year + 2, 0, 1))
  return Object.values(ical.sync.parseICS(text)).flatMap(event => {
    if (event.type !== "VEVENT" || !event.uid || !event.start) return []
    const instances = event.rrule
      ? ical.expandRecurringEvent(event, { from, to, maxIterations: 5000 })
      : ical.expandRecurringEvent(event, { from: new Date(event.start.getTime() - 86400000), to: new Date(event.start.getTime() + 86400000) })
    return instances.map(instance => {
      const original = instance.event
      const start = importedTime(instance.start, original.start, instance.isFullDay)
      const end = instance.end ? importedTime(instance.end, original.end || original.start, instance.isFullDay) : null
      const status = String(original.status || event.status || "").toUpperCase()
      const classification = String(original.class || event.class || "").toUpperCase()
      const occurrenceKey = instance.isRecurring
        ? (original.recurrenceid || instance.start).toISOString()
        : ""
      return {
        icalUid: event.uid,
        occurrenceKey,
        title: instance.summary || original.summary || event.summary || "Calendar event",
        date: start.toISODate(),
        allDay: instance.isFullDay,
        ...(instance.isFullDay ? {} : { startTime: start.toFormat("HH:mm") }),
        ...(end ? { endDate: end.toISODate() } : {}),
        ...(end && !instance.isFullDay ? { endTime: end.toFormat("HH:mm") } : {}),
        ...(original.description ? { details: original.description } : {}),
        ...(original.location ? { venue: original.location } : {}),
        hidden: status === "CANCELLED" || classification === "PRIVATE" || classification === "CONFIDENTIAL",
      }
    })
  })
}

export function readImport(root) {
  const configFile = resolve(root, "content/calendar.json")
  const config = JSON.parse(readFileSync(configFile, "utf8"))
  if (!config.importFile) return { events: [], dependencies: [configFile] }
  const dir = resolve(root, "content/imports")
  const prefix = "/calendar-imports/"
  const file = resolve(dir, config.importFile.slice(prefix.length))
  if (!config.importFile.startsWith(prefix) || !file.startsWith(`${dir}${sep}`) || !file.toLowerCase().endsWith(".ics")) {
    throw new Error("Calendar: select an .ics upload from the Calendar imports folder.")
  }
  const bytes = readFileSync(file)
  if (bytes.length > 5_000_000) throw new Error("Calendar: upload an .ics export smaller than 5 MB.")
  return { events: parseImport(bytes.toString("utf8").replace(/^\uFEFF/, "")), dependencies: [configFile, file] }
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

export function makeCalendar(records, now = new Date()) {
  const published = records.filter(record => !record.hideFromSite && !["cancelled", "review", "superseded"].includes(record.status))
  const all = published.map(record => {
    const title = record.title?.trim()
    const feedAllDay = !record.startTime
    const displayAllDay = record.allDay === true || (record.allDay === undefined && record.source === "ical" && !!record.endDate && feedAllDay)
    const start = DateTime.fromISO(feedAllDay ? record.date : `${record.date}T${record.startTime}`, { zone })
    if (!title || !dateOnly.test(record.date) || !start.isValid || (!feedAllDay && !clock.test(record.startTime)) || (record.allDay && !feedAllDay)) {
      throw new Error(`Calendar: check the title, date, and start time for “${title || "untitled event"}”.`)
    }
    const end = record.endDate || record.endTime
      ? DateTime.fromISO(feedAllDay ? record.endDate : `${record.endDate || record.date}T${record.endTime}`, { zone })
      : null
    if (end && ((record.endDate && !dateOnly.test(record.endDate)) || (!feedAllDay && !clock.test(record.endTime)) || !end.isValid || end <= start)) {
      throw new Error(`Calendar: the end time for “${title}” must be after its start time on the same day.`)
    }
    return { ...record, title, start, end, feedAllDay, displayAllDay }
  }).sort((a, b) => a.start.toMillis() - b.start.toMillis() || a.title.localeCompare(b.title))
  const timestamp = stamp(DateTime.fromJSDate(now))
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BSA UofL//Events//EN",
    "CALSCALE:GREGORIAN", "X-WR-CALNAME:BSA UofL Events",
    ...all.flatMap(event => [
      "BEGIN:VEVENT", `UID:${event.id}@bsa-uofl`, `DTSTAMP:${timestamp}`,
      event.feedAllDay ? `DTSTART;VALUE=DATE:${icalDate(event.start)}` : `DTSTART:${stamp(event.start)}`,
      ...(event.end ? [event.feedAllDay ? `DTEND;VALUE=DATE:${icalDate(event.end)}` : `DTEND:${stamp(event.end)}`] : []),
      `SUMMARY:${textValue(event.title)}`,
      ...(event.details ? [`DESCRIPTION:${textValue(event.details)}`] : []),
      ...(event.venue ? [`LOCATION:${textValue(event.venue)}`] : []),
      "END:VEVENT",
    ]),
    "END:VCALENDAR", "",
  ].map(fold).join("\r\n")
  const events = all.map(event => ({
    id: event.id, title: event.title, year: event.start.year, month: event.start.month - 1, day: event.start.day,
    time: event.feedAllDay ? undefined : `${event.start.toFormat("h:mm a")}${event.end ? ` – ${event.end.toFormat("h:mm a")}` : ""} ET`,
    startTime: event.feedAllDay ? undefined : event.startTime,
    allDay: event.displayAllDay,
    details: event.details, venue: event.venue, poster: event.poster, contact: event.contact, contactEmail: event.contactEmail,
  }))
  return { events, ics }
}

export function readCalendar(root) {
  const dir = resolve(root, "content/events")
  const files = readdirSync(dir).filter(file => file.endsWith(".json"))
  const records = files.map(file => ({ id: basename(file, ".json"), ...JSON.parse(readFileSync(resolve(dir, file), "utf8")) }))
  return { ...makeCalendar(records), dependencies: [dir, ...files.map(file => resolve(dir, file))] }
}
