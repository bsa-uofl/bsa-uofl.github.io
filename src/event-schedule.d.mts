import type { CalendarEvent } from "./community-content"

export function louisvilleToday(now?: Date): string
export function eventDate(event: CalendarEvent): string
export function upcomingEvents(events: CalendarEvent[], today?: string): CalendarEvent[]
export function nextEventAfterMonth(events: CalendarEvent[], year: number, month: number, today?: string): CalendarEvent | undefined
