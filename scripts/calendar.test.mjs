import assert from "node:assert/strict"
import test from "node:test"
import ical from "node-ical"
import { makeCalendar } from "./calendar.mjs"

const now = new Date("2026-06-01T00:00:00Z")
const calendar = (...events) => ["BEGIN:VCALENDAR", "VERSION:2.0", ...events.flatMap(lines => ["BEGIN:VEVENT", ...lines, "END:VEVENT"]), "END:VCALENDAR", ""].join("\r\n")

test("publishes manual all-day and Louisville timed events in a valid feed", () => {
  const { events, ics } = makeCalendar({ events: [
    { title: "Boishakh, music and food", date: "2026-04-14", details: "First line\nSecond line" },
    { title: "Dinner", date: "2026-06-04", startTime: "18:30", endTime: "20:00" },
  ] }, "", now)
  assert.deepEqual(events.map(({ day, time }) => [day, time]), [[14, undefined], [4, "6:30 PM – 8:00 PM ET"]])
  assert.match(ics, /DTSTART;VALUE=DATE:20260414/)
  assert.match(ics, /DTSTART:20260604T223000Z/)
  assert.match(ics, /DTEND:20260605T000000Z/)
  const result = Object.values(ical.sync.parseICS(ics)).filter(event => event.type === "VEVENT")
  assert.equal(result[0].summary, "Boishakh, music and food")
  assert.equal(result[0].description, "First line\nSecond line")
})

test("imports all-day, UTC, floating, and recurring events while excluding private entries", () => {
  const input = calendar(
    ["UID:one", "DTSTART;VALUE=DATE:20260602", "DTEND;VALUE=DATE:20260604", "SUMMARY:Festival"],
    ["UID:two", "DTSTART:20260603T010000Z", "SUMMARY:Evening Event"],
    ["UID:three", "DTSTART:20260606T180000", "SUMMARY:Floating Dinner"],
    ["UID:four", "DTSTART;TZID=America/New_York:20260607T120000", "RRULE:FREQ=WEEKLY;COUNT=3", "EXDATE;TZID=America/New_York:20260614T120000", "SUMMARY:Weekly Meeting"],
    ["UID:five", "CLASS:PRIVATE", "DTSTART;VALUE=DATE:20260608", "SUMMARY:Private Meeting"],
    ["UID:six", "STATUS:CANCELLED", "DTSTART;VALUE=DATE:20260609", "SUMMARY:Cancelled Event"],
  )
  const { events, ics } = makeCalendar({}, input, now)
  assert.deepEqual(events.map(event => [event.title, event.day]), [
    ["Festival", 2], ["Evening Event", 2], ["Floating Dinner", 6], ["Weekly Meeting", 7], ["Weekly Meeting", 21],
  ])
  assert.match(ics, /DTEND;VALUE=DATE:20260604/)
  assert.match(ics, /DTSTART:20260606T220000Z/)
})

test("matching poster keeps imported details, venue, and time while explicit fields override them", () => {
  const input = calendar(["UID:one", "DTSTART;TZID=America/New_York:20260604T180000", "DTEND;TZID=America/New_York:20260604T190000", "SUMMARY:Annual Event", "DESCRIPTION:Imported contact details", "LOCATION:Campus hall"])
  const posterOnly = makeCalendar({ posters: [{ title: "annual event", date: "2026-06-04", poster: "/calender_pics/poster.webp" }] }, input, now)
  assert.equal(posterOnly.events.length, 1)
  assert.equal(posterOnly.events[0].poster, "/calender_pics/poster.webp")
  assert.equal(posterOnly.events[0].details, "Imported contact details")
  assert.equal(posterOnly.events[0].venue, "Campus hall")
  assert.equal(posterOnly.events[0].time, "6:00 PM – 7:00 PM ET")
  const importedFeedEvent = Object.values(ical.sync.parseICS(posterOnly.ics)).find(event => event.type === "VEVENT")
  assert.equal(importedFeedEvent.description, "Imported contact details")
  assert.equal(importedFeedEvent.location, "Campus hall")

  const unmatched = makeCalendar({ posters: [{ title: "Another event", date: "2026-06-04", poster: "/calender_pics/other.webp" }] }, input, now)
  assert.equal(unmatched.events.length, 1)
  assert.equal(unmatched.events[0].poster, undefined)

  const details = "বাংলাদেশ ".repeat(30).trim()
  const { events, ics } = makeCalendar({ events: [{ title: "annual event", date: "2026-06-04", details, poster: "/poster.webp", startTime: "20:00" }] }, input, now)
  assert.equal(events.length, 1)
  assert.equal(events[0].poster, "/poster.webp")
  assert.equal(events[0].time, "8:00 PM ET")
  assert.ok(ics.split("\r\n").every(line => Buffer.byteLength(line) <= 75))
  assert.equal(Object.values(ical.sync.parseICS(ics)).find(event => event.type === "VEVENT").description, details)
})

test("rejects bad input and generates a valid empty calendar", () => {
  assert.throws(() => makeCalendar({ events: [{ title: "Untimed", date: "2026-06-04", endTime: "15:00" }] }), /end time/)
  assert.throws(() => makeCalendar({}, "not an iCal file"), /valid .ics/)
  assert.match(makeCalendar({}, "", now).ics, /END:VCALENDAR\r\n$/)
})
