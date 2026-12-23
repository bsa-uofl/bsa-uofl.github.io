# BSA UofL website

The site is built with Vite and React and published from this repository through GitHub Pages. The public site is [bsa-uofl.github.io](https://bsa-uofl.github.io/). Content editors use Pages CMS, configured in `.pages.yml`.

## Editing in Pages CMS

Sign in to Pages CMS with the GitHub account that has access to `bsa-uofl/bsa-uofl.github.io`, then select that repository. Saving content creates a repository change and starts the GitHub Actions publishing workflow. Check **Actions → Deploy website to GitHub Pages** in the repository to see whether the update built and published.

### Calendar import and event records

Google Calendar supplies event dates and times. Export its public `.ics` calendar, open **Calendar import** in Pages CMS, upload the file to **Import an iCal file**, and save. The publishing workflow syncs imported events into the **Events** collection and regenerates the website calendar feed at `/calendar.ics`. This is a file import; changes in Google Calendar do not reach the website until a new `.ics` is uploaded.

The sync keeps saved posters, photos, recaps, and editorial details when the same iCal event is imported again. It also keeps records absent from a new import with status `missing`. **A `missing` event can still appear on the public website and calendar feed.** To remove it, cancel it in the source calendar and reimport, or turn on **Hide from website and calendar feed** in its Pages CMS event record. Records marked `cancelled`, `review`, or `superseded` are not published.

If an event was recreated with a different iCal identity, the new record may need review as a possible moved event. In Pages CMS, link **This event replaces** to the previous record, then save so its media and details carry forward. For genuinely separate events with the same title and year, use **Confirm this is a separate event with the same name**.

To add a poster, open the event in **Events**, upload its image in **Poster**, and save. To add photos after the event, add them under **Past event photos** with descriptive alt text, newest first. Posters and past-event photos use the `calender_pics` media folder. Add a **Short recap for past event gallery** if useful. The homepage gallery displays the latest five published past-event photos.

For manual events, enter a start time when confirmed. Select **Confirmed all-day event** only for an event that truly runs all day. When no start time is announced, the website labels the time as **to be announced**. The downloadable `.ics` feed represents untimed records as date-only events.

### News and directory

Use **News** to create or edit one post at a time. The list can be searched by headline, subheading, story, or date and is sorted newest first. Each post is a separate file under `content/news`, so the editor stays manageable as the archive grows. Upload the **Website photo** in the News photos folder, enter the publication date and story, and save. The public News page shows six posts at a time, newest first.

For social planning, optionally add a **Suggested social caption** and **Suggested social image**. These fields do not post to social media or change the website's sharing card. Open [News preview](https://bsa-uofl.github.io/#/news/preview) to select a saved post and switch between website, Instagram, Facebook, and shared-link mockups. To inspect an unsaved draft, enter its details in **Draft fields** and choose **Preview draft**. The draft stays in that browser tab and is never published by the preview page. Shared links currently use one sitewide card for all pages.

Use **Students and alumni** to add or update directory profiles. Set **Directory category** to Current student or Alumni; add a graduation year for alumni when known. The website lists current students first in All members and lists alumni by most recent graduation year.

## Local checks

Run `pnpm install --frozen-lockfile` and `pnpm verify`. The verification command runs calendar and news content tests, TypeScript checks, and the production build. The generated `dist/calendar.ics`, `dist/index.html`, `dist/favicon-bsa.png`, and `dist/share-card.png` can be inspected before publishing. Run `pnpm dev` for local UI review.
