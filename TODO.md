# BSA UofL website to-do list

Based on the owner's requests and `AGENT-HANDOFF.md`. Checked items are implemented and verified locally. Nothing has been pushed or deployed for this update.

## Homepage

- [x] Make **See upcoming events** the primary hero action and keep **Meet our community** linked to the directory.
- [x] Add a compact **Next up** card using the same published events as the Events page. Show the next public event's title, date, available time and venue, a shareable direct link, and an empty state when appropriate.

## Events and calendar

- [x] Show the next three public events above the month grid, sorted by date and available time using Louisville time. Keep this list independent of the selected month and year.
- [x] Show confirmed time and venue; label only unknown details **to be announced** and distinguish true all-day events.
- [x] Make event selection, direct links, refresh, browser back/forward, and keyboard navigation work together.
- [x] Make the next-event shortcut cross from December to January and avoid jumping back to past events.
- [x] Add an **Open in Google Calendar** button using the public viewing URL, separate from the existing website subscription and download controls.
- [x] Preserve the current iCal import workflow, event media and contacts, and publication rules. Treat automatic imports as a separate decision requiring source and missing/cancelled-event rules.

## Site identity and sharing

- [x] Replace the globe icon in the browser tab with a favicon made from the BSA logo and inspect the local asset at small sizes.
- [x] Create a branded 1200 × 630 share image and add static Open Graph and Twitter card metadata with an absolute HTTPS image URL.

## Content and editor guidance

- [x] Show the **Graduation year** filter in the **All members** directory view as well as the alumni view. Include a **Current student** dropdown option alongside graduation years, and filter to the matching group or year when selected.
- [x] Keep current students at the top of the unfiltered **All members** results, followed by alumni in most-recent-graduation order. Preserve that ordering across pagination and combined filters.
- [x] Preserve the existing News layout, posts, and publication dates.
- [x] Document Pages CMS sign-in, calendar import, event photos, News, directory editing, and where to check GitHub Actions publishing in the README.
- [x] Explain that an event marked `missing` may remain public until editors cancel it at the source or hide it from the website and feed.

## Verification

- [x] Run `pnpm install --frozen-lockfile` and `pnpm verify`.
- [x] Check homepage and Events at narrow and wide widths, empty and single-event logic, the December-to-January transition, and direct event links.
- [x] Inspect `dist/calendar.ics`, built HTML metadata, the share image, and the browser-tab favicon asset.
- [ ] After owner approval and publishing, verify the favicon, homepage, Events page, event links, and preview image on the live site.
