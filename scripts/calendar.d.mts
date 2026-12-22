import type { CalendarEvent } from "../src/community-content"

export function readCalendar(root: string): { events: CalendarEvent[]; ics: string; dependencies: string[] }
