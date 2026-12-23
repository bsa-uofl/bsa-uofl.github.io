import { createHash } from "node:crypto"
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { basename, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { readImport } from "./calendar.mjs"

const identity = event => `${event.icalUid}\0${event.occurrenceKey || ""}`
const titleYear = event => `${String(event.title || "").trim().toLocaleLowerCase()}\0${String(event.date || "").slice(0, 4)}`
const stableId = event => `ical-${createHash("sha256").update(identity(event)).digest("hex").slice(0, 20)}`
const filled = value => typeof value === "string" && value.trim() !== ""
const recordId = path => basename(path || "", ".json")

export function reconcile(records, incoming) {
  const oldByIdentity = new Map()
  const oldById = new Map()
  for (const record of records) {
    if (oldById.has(record.id)) throw new Error(`Duplicate event ID: ${record.id}`)
    oldById.set(record.id, record)
    if (record.source === "ical") {
      const key = identity(record)
      if (oldByIdentity.has(key)) throw new Error(`Duplicate saved iCal identity: ${key}`)
      oldByIdentity.set(key, record)
    }
  }
  const incomingKeys = new Set()
  const incomingTitleYears = new Map()
  for (const event of incoming) {
    const key = identity(event)
    if (incomingKeys.has(key)) throw new Error(`Duplicate iCal identity: ${key}`)
    incomingKeys.add(key)
    const group = titleYear(event)
    if (!incomingTitleYears.has(group)) incomingTitleYears.set(group, new Set())
    incomingTitleYears.get(group).add(event.icalUid)
  }

  const result = new Map(records.map(record => [record.id, { ...record }]))
  for (const event of incoming) {
    const existing = oldByIdentity.get(identity(event))
    const id = existing?.id || stableId(event)
    const current = result.get(id) || { id, source: "ical" }
    if (current.source !== "ical") throw new Error(`Imported event ID collides with a manual event: ${id}`)
    const prior = current.movedFrom ? oldById.get(recordId(current.movedFrom)) : undefined
    if (current.movedFrom && (!prior || prior.id === id)) throw new Error(`Invalid movedFrom on ${id}`)
    if (prior) {
      const previous = result.get(prior.id)
      result.set(prior.id, { ...previous, status: "superseded" })
    }
    const editorial = prior ? {
      poster: current.poster || prior.poster,
      recap: current.recap || prior.recap,
      photos: [...(prior.photos || []), ...(current.photos || [])].filter((photo, index, array) => array.findIndex(item => item.image === photo.image) === index),
      details: current.details || prior.details,
      venue: current.venue || prior.venue,
      contact: current.contact || prior.contact,
      contactEmail: current.contactEmail || prior.contactEmail,
    } : {}
    const candidates = records.filter(record => record.id !== id && titleYear(record) === titleYear(event) && (record.source !== "ical" || !incomingKeys.has(identity(record))))
    const duplicate = incomingTitleYears.get(titleYear(event)).size > 1
    const needsReview = !prior && !current.allowDuplicate && (current.status === "review" || (!existing && (duplicate || candidates.length > 0)))
    const next = {
      ...current,
      ...editorial,
      source: "ical",
      icalUid: event.icalUid,
      ...(event.occurrenceKey ? { occurrenceKey: event.occurrenceKey } : {}),
      title: event.title,
      date: event.date,
      allDay: event.allDay,
      ...(event.startTime ? { startTime: event.startTime } : {}),
      ...(event.endDate ? { endDate: event.endDate } : {}),
      ...(event.endTime ? { endTime: event.endTime } : {}),
      ...(filled(event.details) ? { details: event.details } : {}),
      ...(filled(event.venue) ? { venue: event.venue } : {}),
      status: event.hidden ? "cancelled" : needsReview ? "review" : "active",
      ...(needsReview ? { reviewReason: duplicate ? "Same event name appears more than once this year in the new iCal." : `Possible moved event: ${candidates.map(item => item.title + " on " + item.date).join(", ")}.` } : {}),
    }
    if (!event.startTime) delete next.startTime
    if (!event.endDate && current.endDate && current.endDate < event.date) delete next.endDate
    if (!event.startTime) delete next.endTime
    else if (!event.endTime && current.endTime && current.endTime <= event.startTime) delete next.endTime
    if (!needsReview) delete next.reviewReason
    result.set(id, next)
  }
  // A replacement can occur before or after its predecessor in the iCal file.
  for (const record of result.values()) {
    if (!record.movedFrom || record.status === "review") continue
    const priorId = recordId(record.movedFrom)
    const prior = result.get(priorId)
    if (prior) result.set(priorId, { ...prior, status: "superseded" })
  }
  for (const record of records) {
    if (record.source !== "ical" || incomingKeys.has(identity(record))) continue
    const current = result.get(record.id)
    if (!["superseded", "cancelled"].includes(current.status)) result.set(record.id, { ...current, status: "missing" })
  }
  return [...result.values()].sort((a, b) => a.id.localeCompare(b.id))
}

export function syncEvents(root, { check = false } = {}) {
  const dir = resolve(root, "content/events")
  if (!existsSync(dir)) throw new Error("Event records folder is missing; import stopped to protect existing content.")
  const files = readdirSync(dir).filter(file => file.endsWith(".json"))
  if (!files.length) throw new Error("No saved event records found; import stopped to protect existing content.")
  const records = files.map(file => ({ id: basename(file, ".json"), ...JSON.parse(readFileSync(resolve(dir, file), "utf8")) }))
  const incoming = readImport(root).events
  if (!incoming.length) throw new Error("The new iCal contains no events; existing records were left intact.")
  const next = reconcile(records, incoming)
  const changed = []
  for (const record of next) {
    const { id, ...stored } = record
    const path = resolve(dir, `${id}.json`)
    const desired = `${JSON.stringify(stored, null, 2)}\n`
    if (existsSync(path) && readFileSync(path, "utf8") === desired) continue
    changed.push(id)
    if (!check) writeFileSync(path, desired)
  }
  if (check && changed.length) throw new Error(`${changed.length} event records need syncing: ${changed.join(", ")}`)
  return { count: next.length, changed: changed.length, review: next.filter(event => event.status === "review").length, missing: next.filter(event => event.status === "missing").length }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const summary = syncEvents(process.cwd(), { check: process.argv.includes("--check") })
  console.log(`Events: ${summary.count}; updated: ${summary.changed}; needs review: ${summary.review}; missing from import: ${summary.missing}`)
}
