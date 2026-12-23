import assert from "node:assert/strict"
import test from "node:test"
import ical from "node-ical"
import { makeCalendar, parseImport } from "./calendar.mjs"
import { reconcile } from "./sync-events.mjs"
import { louisvilleToday, nextEventAfterMonth, upcomingEvents } from "../src/event-schedule.mjs"

const now = new Date("2026-06-01T00:00:00Z")
const calendar = (...events) => ["BEGIN:VCALENDAR", "VERSION:2.0", ...events.flatMap(lines => ["BEGIN:VEVENT", ...lines, "END:VEVENT"]), "END:VCALENDAR", ""].join("\r\n")
const imported = (...events) => parseImport(calendar(...events), now)
const day = (uid, date, title, extra = []) => [`UID:${uid}`, `DTSTART;VALUE=DATE:${date}`, `SUMMARY:${title}`, ...extra]

test("publishes saved records as a valid feed with Louisville times", () => {
  const { events, ics } = makeCalendar([
    { id: "festival", title: "Boishakh, music and food", date: "2026-04-14", details: "First line\nSecond line" },
    { id: "dinner", title: "Dinner", date: "2026-06-04", startTime: "18:30", endTime: "20:00" },
  ], now)
  assert.deepEqual(events.map(({ day, time }) => [day, time]), [[14, undefined], [4, "6:30 PM – 8:00 PM ET"]])
  assert.equal(events[1].startTime, "18:30")
  assert.match(ics, /DTSTART;VALUE=DATE:20260414/)
  assert.match(ics, /DTSTART:20260604T223000Z/)
  assert.match(ics, /DTEND:20260605T000000Z/)
  const result = Object.values(ical.sync.parseICS(ics)).filter(event => event.type === "VEVENT")
  assert.equal(result[0].description, "First line\nSecond line")
  assert.ok(ics.split("\r\n").every(line => Buffer.byteLength(line) <= 75))
})

test("reads recurring instances and hides cancelled or private imports", () => {
  const result = imported(
    day("one", "20260602", "Festival"),
    ["UID:two", "DTSTART;TZID=America/New_York:20260607T120000", "RRULE:FREQ=WEEKLY;COUNT=3", "EXDATE;TZID=America/New_York:20260614T120000", "SUMMARY:Weekly Meeting"],
    [...day("three", "20260608", "Private Meeting"), "CLASS:PRIVATE"],
    [...day("four", "20260609", "Cancelled Event"), "STATUS:CANCELLED"],
  )
  assert.deepEqual(result.map(event => [event.title, event.date, event.hidden]), [
    ["Festival", "2026-06-02", false], ["Weekly Meeting", "2026-06-07", false],
    ["Weekly Meeting", "2026-06-21", false], ["Private Meeting", "2026-06-08", true],
    ["Cancelled Event", "2026-06-09", true],
  ])
  assert.notEqual(result[1].occurrenceKey, result[2].occurrenceKey)
  assert.equal(reconcile([], result.filter(event => event.icalUid === "two")).filter(event => event.status === "review").length, 0)
})

test("a moved event keeps its poster, photos and old details when iCal omits them", () => {
  const first = reconcile([], imported(day("same-uid", "20260604", "Annual Event", ["DESCRIPTION:Point of contact", "LOCATION:Campus hall"])))
  const saved = [{ ...first[0], poster: "/calender_pics/poster.jpg", photos: [{ image: "/calender_pics/photo.jpg", alt: "Event" }], recap: "Great turnout" }]
  const moved = reconcile(saved, imported(day("same-uid", "20260611", "Annual Event")))
  assert.equal(moved.length, 1)
  assert.equal(moved[0].id, first[0].id)
  assert.equal(moved[0].date, "2026-06-11")
  assert.equal(moved[0].poster, "/calender_pics/poster.jpg")
  assert.deepEqual(moved[0].photos, saved[0].photos)
  assert.equal(moved[0].details, "Point of contact")
  assert.equal(moved[0].venue, "Campus hall")
  assert.equal(makeCalendar(moved, now).events.length, 1)
})

test("keeps multi-day event end dates in the published calendar feed", () => {
  const records = reconcile([], imported(["UID:weekend", "DTSTART;VALUE=DATE:20260612", "DTEND;VALUE=DATE:20260615", "SUMMARY:Festival weekend"]))
  assert.equal(records[0].endDate, "2026-06-15")
  assert.match(makeCalendar(records, now).ics, /DTEND;VALUE=DATE:20260615/)
})

test("missing, cancelled and ambiguous same-year events retain content safely", () => {
  const initial = reconcile([], imported(day("old", "20260604", "Annual Event")))
  initial[0].poster = "/calender_pics/poster.jpg"
  initial[0].details = "Point of contact"
  initial[0].venue = "Campus hall"
  const missing = reconcile(initial, imported(day("other", "20260607", "Other Event")))
  assert.equal(missing.find(event => event.id === initial[0].id).status, "missing")
  assert.equal(missing.find(event => event.id === initial[0].id).poster, initial[0].poster)

  const changedUid = reconcile(initial, imported(day("new", "20260611", "Annual Event")))
  const proposed = changedUid.find(event => event.icalUid === "new")
  assert.equal(proposed.status, "review")
  assert.equal(makeCalendar(changedUid, now).events.length, 1)
  const linked = reconcile(changedUid.map(event => event.id === proposed.id ? { ...event, movedFrom: `content/events/${initial[0].id}.json` } : event), imported(day("new", "20260611", "Annual Event")))
  assert.equal(linked.find(event => event.icalUid === "old").status, "superseded")
  assert.equal(linked.find(event => event.icalUid === "new").poster, initial[0].poster)
  assert.equal(linked.find(event => event.icalUid === "new").details, initial[0].details)
  assert.equal(linked.find(event => event.icalUid === "new").venue, initial[0].venue)
  assert.deepEqual(makeCalendar(linked, now).events.map(event => event.day), [11])
  for (const order of [
    [day("old", "20260604", "Annual Event"), day("new", "20260611", "Annual Event")],
    [day("new", "20260611", "Annual Event"), day("old", "20260604", "Annual Event")],
  ]) {
    const both = reconcile(linked, imported(...order))
    assert.equal(both.find(event => event.icalUid === "old").status, "superseded")
    assert.deepEqual(makeCalendar(both, now).events.map(event => event.day), [11])
  }

  const duplicate = reconcile([], imported(day("a", "20260604", "Dinner"), day("b", "20260804", "Dinner")))
  assert.deepEqual(duplicate.map(event => event.status), ["review", "review"])
  assert.equal(reconcile(duplicate, imported(day("a", "20260604", "Dinner"), day("b", "20260804", "Dinner"))).filter(event => event.status === "review").length, 2)
  const confirmed = reconcile(duplicate.map(event => ({ ...event, allowDuplicate: true })), imported(day("a", "20260604", "Dinner"), day("b", "20260804", "Dinner")))
  assert.equal(makeCalendar(confirmed, now).events.length, 2)

  const cancelled = reconcile(initial, imported([...day("old", "20260604", "Annual Event"), "STATUS:CANCELLED"]))
  assert.equal(cancelled[0].status, "cancelled")
  assert.equal(cancelled[0].poster, initial[0].poster)
  assert.equal(makeCalendar(cancelled, now).events.length, 0)
  assert.equal(reconcile(cancelled, [])[0].status, "cancelled")
})

test("rejects invalid event data and iCal", () => {
  assert.throws(() => makeCalendar([{ id: "bad", title: "Untimed", date: "2026-06-04", endTime: "15:00" }]), /end time/)
  assert.throws(() => parseImport("not an iCal file", now), /valid .ics/)
  assert.match(makeCalendar([], now).ics, /END:VCALENDAR\r\n$/)
})

test("upcoming events use Louisville dates and cross year boundaries without wrapping", () => {
  const records = [
    { id: "old", title: "Past", year: 2026, month: 10, day: 1, allDay: true },
    { id: "jan", title: "January", year: 2027, month: 0, day: 3, allDay: true },
    { id: "evening", title: "Evening", year: 2026, month: 11, day: 22, startTime: "18:00" },
    { id: "morning", title: "Morning", year: 2026, month: 11, day: 22, startTime: "09:00" },
  ]
  assert.equal(louisvilleToday(new Date("2026-12-23T03:00:00Z")), "2026-12-22")
  assert.deepEqual(upcomingEvents(records, "2026-12-22").map(event => event.id), ["morning", "evening", "jan"])
  assert.equal(nextEventAfterMonth(records, 2026, 11, "2026-12-22")?.id, "jan")
  assert.equal(nextEventAfterMonth(records, 2027, 0, "2026-12-22"), undefined)
  assert.deepEqual(upcomingEvents([], "2026-12-22"), [])
  assert.deepEqual(upcomingEvents([records[1]], "2026-12-22").map(event => event.id), ["jan"])
})

test("all-day status is explicit while an unknown time stays unconfirmed on the website", () => {
  const importedEvent = reconcile([], imported(day("all-day", "20260604", "Festival")))[0]
  assert.equal(importedEvent.allDay, true)
  assert.equal(makeCalendar([importedEvent], now).events[0].allDay, true)
  const unknown = makeCalendar([{ id: "manual", title: "Meeting", date: "2026-06-04" }], now)
  assert.equal(unknown.events[0].allDay, false)
  assert.equal(unknown.events[0].time, undefined)
  assert.match(unknown.ics, /DTSTART;VALUE=DATE:20260604/)
})
