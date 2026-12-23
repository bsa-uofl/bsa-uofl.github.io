import { useEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import { createHashRouter, Link, NavLink, Outlet, RouterProvider, useLocation, useSearchParams } from "react-router"
import { calendarEvents } from "virtual:bsa-calendar"
import { socialChannels } from "./community-content"
import type { CalendarEvent, NewsPost, PastEvent } from "./community-content"
import { eventDate, louisvilleToday, nextEventAfterMonth, upcomingEvents } from "./event-schedule.mjs"

type Group = "all" | "current" | "alumni"
type Profile = {
  id: string
  name: string
  group: Exclude<Group, "all">
  program: string
  year?: number
  portrait?: string
  email?: string
  linkedin?: string
  bio?: string
}

const profiles = Object.values(import.meta.glob("../content/people/*.json", { eager: true, import: "default" })) as Profile[]
const posts = (Object.values(import.meta.glob("../content/news/*.json", { eager: true, import: "default" })) as NewsPost[])
  .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title))
type EventRecord = { title: string; date: string; status?: string; hideFromSite?: boolean; recap?: string; photos?: PastEvent["photos"] }
const pastEvents = (Object.values(import.meta.glob("../content/events/*.json", { eager: true, import: "default" })) as EventRecord[])
  .map(event => ({ title: event.title, date: event.date, status: event.status, hideFromSite: event.hideFromSite, details: event.recap, photos: event.photos ?? [] }))
  .sort((a, b) => b.date.localeCompare(a.date))
const publishedPastEvents = () => {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Kentucky/Louisville" })
  return pastEvents.filter(event => event.date <= today && !event.hideFromSite && !["cancelled", "review", "superseded"].includes(event.status ?? "active") && event.photos.some(photo => photo.image))
}
const contentDate = (date: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`))
const webUrl = (value?: string) => value && /^https?:\/\/\S+$/i.test(value) ? value : undefined

const filters: { id: Group; label: string }[] = [
  { id: "all", label: "All members" },
  { id: "current", label: "Current students" },
  { id: "alumni", label: "Alumni" },
]
const directoryPageSize = 12
const programs = [...new Set(profiles.map(profile => profile.program))].sort((a, b) => a.localeCompare(b))
const graduationYears = [...new Set(profiles.filter(profile => profile.group === "alumni" && profile.year).map(profile => profile.year!))].sort((a, b) => b - a)

const mainLinks = [
  { id: "directory", label: "Directory", title: "Meet our community", description: "Find current students and alumni.", icon: "people" },
  { id: "events", label: "Events", title: "Events calendar", description: "Browse the year’s events and details.", icon: "calendar" },
  { id: "news", label: "News", title: "News", description: "Read the latest from BSA UofL.", icon: "news" },
  { id: "about", label: "About BSA", title: "About BSA", description: "Get to know our roots and mission.", icon: "heart" },
  { id: "connect", label: "Connect", title: "Connect with us", description: "Find BSA UofL’s social channels.", icon: "mail" },
] as const

const paths = {
  arrow: <><path d="M4 12h15M13 6l6 6-6 6" /></>,
  upRight: <path d="M6 18 18 6M8 6h10v10" />,
  search: <><circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 4 4" /></>,
  previous: <path d="m14 6-6 6 6 6" />,
  next: <path d="m10 6 6 6-6 6" />,
  pause: <path d="M9 5v14m6-14v14" />,
  play: <path d="m8 5 11 7-11 7Z" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18" /></>,
  instagram: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17 7h.01" strokeWidth="2.6" /></>,
  facebook: <path d="M14 21v-7h2.5l.5-3h-3V9c0-1 .5-1.5 1.5-1.5H17V4.7c-.7-.2-1.5-.2-2.2-.2-2.6 0-4.3 1.6-4.3 4.4V11H8v3h2.5v7" />,
  people: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1m2-14a3 3 0 0 1 0 6m4 8v-1a4 4 0 0 0-3-4" /></>,
  video: <><rect x="2.5" y="5" width="19" height="14" rx="4" /><path d="m10 9 5 3-5 3Z" /></>,
  graduate: <><path d="m2 10 10-5 10 5-10 5Z" /><path d="M6 12v4c3 3 9 3 12 0v-4m4-2v5" /></>,
  news: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8m-8 4h8m-8 4h5" /></>,
  heart: <path d="M12 20 4.7 13a4.5 4.5 0 0 1 6.4-6.4l.9.9.9-.9a4.5 4.5 0 0 1 6.4 6.4Z" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
}

function Icon({ name, size = 19 }: { name: keyof typeof paths; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{paths[name]}</svg>
}

const asset = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\/+/, "")}`
const eventLink = (event: CalendarEvent) => `/events?event=${encodeURIComponent(event.id)}`
const eventTime = (event: CalendarEvent) => event.allDay ? "All day" : event.time || "Time to be announced"
const eventVenue = (event: CalendarEvent) => event.venue || "Venue to be announced"
const shell = "mx-auto w-full max-w-[1440px] px-5 sm:px-9 lg:px-14 xl:px-[76px]"
const redButton = "inline-flex min-h-12 items-center justify-center gap-3 rounded-md bg-cardinal px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#97182a]"

const eventDetailTags = new Set(["b", "strong", "i", "em", "br", "p", "ul", "ol", "li", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "colgroup", "col"])
const eventDetailAttributes = new Set(["colspan", "rowspan", "scope"])
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!)

function sanitizeEventDetails(value: string) {
  if (!/<[a-z][\s\S]*>/i.test(value)) return ""
  const parsed = new DOMParser().parseFromString(value, "text/html")
  const serialize = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return escapeHtml(node.textContent ?? "")
    if (node.nodeType !== Node.ELEMENT_NODE) return ""
    const element = node as HTMLElement
    const tag = element.tagName.toLowerCase()
    const children = Array.from(element.childNodes).map(serialize).join("")
    if (!eventDetailTags.has(tag)) return children
    const attributes = Array.from(element.attributes)
      .filter(attribute => eventDetailAttributes.has(attribute.name.toLowerCase()))
      .map(attribute => ` ${attribute.name.toLowerCase()}="${escapeHtml(attribute.value)}"`)
      .join("")
    if (tag === "br" || tag === "col") return `<${tag}${attributes}>`
    return `<${tag}${attributes}>${children}</${tag}>`
  }
  return Array.from(parsed.body.childNodes).map(serialize).join("")
}

function EventDetails({ details }: { details?: string }) {
  if (!details) return null
  const html = sanitizeEventDetails(details)
  return html
    ? <div className="event-details mt-2 text-sm leading-relaxed text-muted" dangerouslySetInnerHTML={{ __html: html }} />
    : <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted">{details}</p>
}

function Brand({ inverted = false }: { inverted?: boolean }) {
  const [missing, setMissing] = useState(false)
  return <Link to="/" className="inline-flex min-h-12 shrink-0 items-center gap-3" aria-label="BSA UofL home">
    <span className="flex h-12 w-15 shrink-0 items-center justify-center rounded-md bg-white p-1">
      {missing ? <span aria-hidden="true" className="h-6 w-9 rounded-sm bg-heritage"><span className="mx-auto mt-1 block size-4 rounded-full bg-cardinal" /></span> :
        <img className="max-h-full w-full object-contain" src={asset("bsa-logo.webp")} alt="" width="320" height="206" onError={() => setMissing(true)} />}
    </span>
    <span className="flex flex-col">
      <span className={`text-[19px] leading-tight font-extrabold tracking-[-.04em] ${inverted ? "text-white" : "text-heritage"}`}>BSA UofL</span>
      <span className={`text-sm leading-tight ${inverted ? "text-[#e2eee7]" : "text-muted"}`}>University of Louisville</span>
    </span>
  </Link>
}

function Weave({ className = "" }: { className?: string }) {
  return <svg aria-hidden="true" className={className} viewBox="0 0 1440 24" preserveAspectRatio="xMidYMid slice">
    <defs>
      <pattern id="woven-strip" width="72" height="24" patternUnits="userSpaceOnUse">
        <path fill="#064c3a" d="M0 0h72v24H0z" />
        <path d="m0 12 12-9 12 9-12 9Zm24 0 12-9 12 9-12 9Zm24 0 12-9 12 9-12 9Z" stroke="#edc899" strokeWidth="1" fill="none" />
        <path d="m6 12 6-4 6 4-6 4Zm48 0 6-4 6 4-6 4Z" fill="#edc899" />
        <path d="m29 12 7-5 7 5-7 5Z" fill="#c52e42" />
      </pattern>
    </defs>
    <rect width="1440" height="24" fill="url(#woven-strip)" />
  </svg>
}

function Kicker({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return <p className={`flex items-center gap-2.5 text-sm font-extrabold tracking-[.12em] uppercase ${light ? "text-[#f6dab0]" : "text-heritage"}`}>
    <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${light ? "bg-[#ff8490]" : "bg-cardinal"}`} />{children}
  </p>
}

function ProfileCard({ profile }: { profile: Profile }) {
  const [missing, setMissing] = useState(false)
  const isStudent = profile.group === "current"
  return <article className="flex h-full flex-col rounded-xl border border-line bg-white p-5 shadow-[0_3px_12px_#123a2810] sm:p-6">
    <div className="flex items-center gap-3.5">
      <div className="flex size-[62px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#e9f2ec] font-display text-xl font-bold text-heritage">
        {missing || !profile.portrait ? <span aria-hidden="true">{profile.name.split(" ").slice(0, 2).map(part => part[0]).join("")}</span> :
          <img loading="lazy" width="62" height="62" alt="" src={asset(profile.portrait)} onError={() => setMissing(true)} className="size-full object-cover object-[center_30%]" />}
      </div>
      <span className={`rounded-full px-2.5 py-1 text-xs leading-5 font-extrabold tracking-wide ${isStudent ? "bg-[#e8f2eb] text-heritage" : "bg-[#fae8e9] text-[#8d2030]"}`}>{isStudent ? "Current student" : profile.year ? `Alumni · ${profile.year}` : "Alumni"}</span>
    </div>
    <h3 className="mt-4 font-display text-[23px] leading-tight font-bold tracking-[-.025em] text-ink">{profile.name}</h3>
    <p className="mt-1.5 text-sm leading-relaxed font-bold text-heritage">{profile.program}</p>
    <p className="mt-3 mb-4 flex-1 text-sm leading-relaxed text-muted">{profile.bio}</p>
    {(profile.email || webUrl(profile.linkedin)) && <div className="flex flex-wrap gap-x-5 border-t border-line pt-1.5">
      {profile.email && <a className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-heritage hover:underline" href={`mailto:${profile.email}`} aria-label={`Email ${profile.name}`}><Icon name="mail" size={16} /> Email</a>}
      {webUrl(profile.linkedin) && <a className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-heritage hover:underline" href={webUrl(profile.linkedin)} target="_blank" rel="noreferrer" aria-label={`${profile.name} on LinkedIn (opens in a new tab)`}>LinkedIn <Icon name="upRight" size={15} /></a>}
    </div>}
  </article>
}

function SiteLayout() {
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const priorPath = useRef(pathname)
  const isHome = pathname === "/"
  const currentPage = pathname === "/news/preview" ? { label: "News preview", title: "News preview" } : mainLinks.find(link => `/${link.id}` === pathname)

  useEffect(() => {
    document.title = isHome ? "BSA UofL | Bangladeshi Student Association" : `${currentPage?.title ?? "Page not found"} | BSA UofL`
    window.scrollTo({ top: 0, behavior: "instant" })
    if (priorPath.current !== pathname) mainRef.current?.focus({ preventScroll: true })
    priorPath.current = pathname
  }, [pathname, isHome, currentPage])

  return <div className="flex min-h-screen flex-col bg-paper text-ink">
    <button type="button" onClick={() => mainRef.current?.focus()} className="sr-only z-50 min-h-11 rounded bg-white p-3 focus:not-sr-only focus:absolute focus:top-3 focus:left-3">Skip to content</button>
    <header className="relative z-10 border-b border-line bg-[#fffdf8]">
      <div className={`${shell} flex min-h-[78px] items-center justify-between gap-5`}>
        <Brand />
        <nav aria-label="Main navigation" className="hidden items-center gap-4 text-sm font-bold text-muted md:flex lg:gap-9">
          <NavLink to="/" end className="flex min-h-11 items-center underline-offset-4 hover:text-heritage hover:underline aria-[current=page]:text-heritage aria-[current=page]:underline">Home</NavLink>
          {mainLinks.filter(link => link.id !== "directory").map(link => <NavLink key={link.id} className="flex min-h-11 items-center underline-offset-4 hover:text-heritage hover:underline aria-[current=page]:text-heritage aria-[current=page]:underline" to={`/${link.id}`}>{link.label}</NavLink>)}
        </nav>
        <NavLink className={`${redButton} max-md:hidden md:inline-flex aria-[current=page]:underline`} to="/directory">Explore Directory <Icon name="arrow" size={17} /></NavLink>
        <button ref={menuButton} type="button" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} aria-controls="mobile-nav" onClick={() => setMenuOpen(!menuOpen)} className="grid size-11 place-items-center rounded-md border border-line text-heritage md:hidden"><Icon name={menuOpen ? "close" : "menu"} /></button>
      </div>
      <nav id="mobile-nav" aria-label="Mobile navigation" hidden={!menuOpen} className="border-t border-line px-5 py-3 font-bold text-heritage md:hidden" onKeyDown={event => {
        if (event.key === "Escape") {
          setMenuOpen(false)
          menuButton.current?.focus()
        }
      }}>
        {[{ id: "", label: "Home" }, ...mainLinks].map(link => <NavLink end key={link.id} className="flex min-h-11 items-center underline-offset-4 aria-[current=page]:underline" to={`/${link.id}`} onClick={() => { setMenuOpen(false); menuButton.current?.focus() }}>{link.label}</NavLink>)}
      </nav>
    </header>
    <main id="main" ref={mainRef} tabIndex={-1} className="flex-1 focus:outline-none">
      {!isHome && <nav aria-label="Breadcrumb" className="border-b border-line bg-[#fffdf8]">
        <ol className={`${shell} flex min-h-[52px] items-center gap-2 text-sm text-muted`}>
          <li><Link to="/" className="inline-flex min-h-11 items-center font-bold text-heritage hover:underline">Home</Link></li>
          <li aria-hidden="true"><Icon name="next" size={15} /></li>
          <li aria-current="page">{currentPage?.label ?? "Page not found"}</li>
        </ol>
      </nav>}
      <Outlet />
    </main>
    <footer className="bg-[#073d30] text-white">
      <div className={`${shell} flex flex-wrap items-center justify-between gap-x-10 gap-y-4 py-7`}>
        <Brand inverted />
        <p className="text-sm text-[#e2eee7]">© {new Date().getFullYear()} Bangladeshi Student Association at UofL</p>
        <Link to="/connect" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-white hover:underline">Connect with us <Icon name="arrow" size={16} /></Link>
      </div>
    </footer>
  </div>
}

function Home() {
  const nextEvent = upcomingEvents(calendarEvents, louisvilleToday())[0]
  return <>
      <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-heritage text-white">
        <div className={`${shell} relative flex min-h-[510px] items-center max-md:min-h-0`}>
          <svg aria-hidden="true" viewBox="0 0 270 270" className="pointer-events-none absolute -bottom-18 -left-22 size-65 text-[#468070]">
            {[36, 57, 78, 99, 120].map(radius => <path key={radius} d={`M135 ${135 - radius} ${135 + radius} 135 135 ${135 + radius} ${135 - radius} 135Z`} stroke="currentColor" strokeWidth="1" fill="none" />)}
          </svg>
          <div className="relative w-full py-12 md:w-[49%] md:py-14 md:pr-6 lg:pr-8">
            <Kicker light>University of Louisville</Kicker>
            <h1 id="hero-title" className="mt-5 font-display text-[clamp(3rem,5.25vw,5.55rem)] leading-[.98] font-semibold tracking-[-.06em] text-[#fff9ee]">Bangladeshi<br />roots. <br /><span className="font-medium text-[#f6d6aa] italic">Cardinal spirit.</span></h1>
            <p className="mt-6 max-w-[420px] text-base leading-relaxed text-[#eff6ef] lg:text-[17px]">Welcome to the Bangladeshi Student Association at UofL. Find fellow students and alumni, and stay connected to our community.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/events" className={redButton}>See upcoming events <Icon name="arrow" size={18} /></Link>
              <Link to="/directory" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-[#a2bcb1] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#286553]">Meet our community <Icon name="arrow" size={16} /></Link>
            </div>
          </div>
        </div>
        <EventCarousel />
      </section>
      <Weave className="block h-6 w-full" />
      <section aria-labelledby="next-up-title" className={`${shell} pt-9 sm:pt-11`}>
        <div className="flex flex-wrap items-center justify-between gap-5 rounded-xl border border-line bg-white p-5 shadow-[0_3px_12px_#123a280a] sm:p-6">
          <div>
            <Kicker>Coming up</Kicker>
            <h2 id="next-up-title" className="mt-2 font-display text-2xl font-semibold text-heritage sm:text-3xl">Next up</h2>
            {nextEvent ? <>
              <p className="mt-2 text-lg font-bold text-ink">{nextEvent.title}</p>
              <p className="mt-1 text-sm text-muted">{contentDate(eventDate(nextEvent))} · {eventTime(nextEvent)} · {eventVenue(nextEvent)}</p>
            </> : <p className="mt-2 text-sm text-muted">No upcoming events are listed yet. Check back soon.</p>}
          </div>
          {nextEvent && <Link to={eventLink(nextEvent)} className={redButton}>View event <Icon name="arrow" size={16} /></Link>}
        </div>
      </section>
      <section aria-labelledby="explore-title" className={`${shell} pt-10 pb-12 sm:pt-12 sm:pb-14`}>
        <h2 id="explore-title" className="font-display text-3xl leading-tight font-semibold tracking-[-.045em] text-heritage sm:text-4xl">Explore BSA UofL</h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {mainLinks.map(link => <li key={link.id} className="min-w-0">
            <Link to={`/${link.id}`} className="group flex h-full min-h-24 flex-col rounded-xl border border-line bg-white p-4 shadow-[0_3px_12px_#123a280a] transition-colors hover:border-heritage hover:bg-[#edf4eb]">
              <span className="flex items-center justify-between gap-2 text-heritage">
                <span className="grid size-10 place-items-center rounded-md bg-[#e8f2eb]"><Icon name={link.icon} size={21} /></span>
                <Icon name="arrow" size={18} />
              </span>
              <span className="mt-3 text-base leading-snug font-extrabold text-heritage group-hover:underline">{link.title}</span>
              <span className="mt-1 text-sm leading-relaxed text-muted">{link.description}</span>
            </Link>
          </li>)}
        </ul>
      </section>
  </>
}

function Directory() {
  const [params, setParams] = useSearchParams()
  const resultsRef = useRef<HTMLParagraphElement>(null)
  const selected = params.get("group")
  const group: Group = selected === "alumni" || selected === "current" ? selected : "all"
  const query = params.get("q") ?? ""
  const search = query.trim().toLowerCase()
  const program = programs.includes(params.get("program") ?? "") ? params.get("program")! : ""
  const selectedYear = params.get("year") ?? ""
  const year = group === "current" ? "current" :
    selectedYear === "current" && group === "all" ? "current" :
      graduationYears.includes(Number(selectedYear)) ? selectedYear : ""
  const results = profiles.filter(profile =>
    (group === "all" || group === profile.group) &&
    (!program || profile.program === program) &&
    (!year || (year === "current" ? profile.group === "current" : profile.group === "alumni" && profile.year === Number(year))) &&
    [profile.name, profile.program, profile.bio, profile.email, profile.year, profile.group === "current" ? "current student" : "alumni"].join(" ").toLowerCase().includes(search),
  ).sort((a, b) => {
    if (a.group !== b.group) return a.group === "current" ? -1 : 1
    if (a.group === "alumni" && b.group === "alumni") return (b.year ?? 0) - (a.year ?? 0) || a.name.localeCompare(b.name)
    return a.name.localeCompare(b.name)
  })
  const pageCount = Math.max(1, Math.ceil(results.length / directoryPageSize))
  const requestedPage = Number(params.get("page") ?? 1)
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, pageCount) : 1
  const pageResults = results.slice((page - 1) * directoryPageSize, page * directoryPageSize)
  const pageNumbers = Array.from({ length: pageCount }, (_, index) => index + 1)
    .filter(number => pageCount <= 7 || number === 1 || number === pageCount || Math.abs(number - page) <= 1)

  function updateFilters(changes: { group?: Group; query?: string; program?: string; year?: string; page?: number }, replace = true) {
    const nextGroup = changes.group ?? group
    const nextQuery = changes.query ?? query
    const nextProgram = changes.program ?? program
    const requestedYear = changes.year ?? (nextGroup === group ? year : "")
    const nextYear = nextGroup === "current" ? "" : nextGroup === "alumni" && requestedYear === "current" ? "" : requestedYear
    const nextPage = changes.page ?? 1
    const next = new URLSearchParams()
    if (nextGroup !== "all") next.set("group", nextGroup)
    if (nextQuery) next.set("q", nextQuery)
    if (nextProgram) next.set("program", nextProgram)
    if (nextYear) next.set("year", nextYear)
    if (nextPage > 1) next.set("page", String(nextPage))
    setParams(next, { replace })
  }

  function changePage(nextPage: number) {
    updateFilters({ page: nextPage }, false)
    window.requestAnimationFrame(() => {
      resultsRef.current?.focus({ preventScroll: true })
      resultsRef.current?.scrollIntoView({ block: "start" })
    })
  }

  return <section id="directory" aria-labelledby="directory-title" className={`${shell} pt-13 pb-16 sm:pt-15 sm:pb-20`}>
        <div className="flex flex-col items-center text-center">
          <h1 id="directory-title" className="font-display text-[clamp(2.4rem,4.3vw,4rem)] leading-none font-semibold tracking-[-.05em] text-heritage">Meet our community</h1>
          <p className="mt-4 max-w-[580px] text-base leading-relaxed text-muted">Get to know the students and alumni who make BSA UofL feel like home.</p>
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
          <div role="group" aria-label="Filter member directory" className="flex flex-wrap gap-1 rounded-lg border border-line bg-[#efeee5] p-1">
            {filters.map(filter => <button key={filter.id} type="button" aria-pressed={group === filter.id} onClick={() => updateFilters({ group: filter.id })} className={`min-h-11 cursor-pointer rounded-md px-2.5 py-2 text-sm font-bold transition-colors sm:px-4 ${group === filter.id ? "bg-heritage text-white" : "text-muted hover:bg-white hover:text-heritage"}`}>{filter.label}</button>)}
          </div>
          <div className="flex min-h-[50px] w-full items-center gap-2.5 rounded-lg border border-line bg-white px-3 text-muted focus-within:border-heritage sm:w-[310px]">
            <Icon name="search" size={20} />
            <input type="search" value={query} onChange={event => updateFilters({ query: event.target.value })} aria-label="Search members" placeholder="Search by name or program" className="min-h-12 min-w-0 flex-1 text-sm text-ink placeholder:text-muted [&::-webkit-search-cancel-button]:hidden" />
            {query && <button type="button" aria-label="Clear search" className="-mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-paper" onClick={() => updateFilters({ query: "" })}><Icon name="close" size={17} /></button>}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-bold text-heritage sm:max-w-[360px]">
            Program
            <select value={program} onChange={event => updateFilters({ program: event.target.value })} className="min-h-11 w-full rounded-md border border-line bg-white px-3 text-sm font-normal text-ink">
              <option value="">All programs</option>
              {programs.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="flex min-w-[165px] flex-col gap-1 text-sm font-bold text-heritage">
            Graduation year
            <select value={year} onChange={event => updateFilters({ year: event.target.value })} className="min-h-11 rounded-md border border-line bg-white px-3 text-sm font-normal text-ink">
              {group !== "current" && <option value="">All years</option>}
              {group !== "alumni" && <option value="current">Current student</option>}
              {group !== "current" && graduationYears.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          {(query || program || (year && group !== "current")) && <button type="button" onClick={() => updateFilters({ group: "all", query: "", program: "", year: "" })} className="min-h-11 text-sm font-bold text-heritage underline">Clear filters</button>}
        </div>
        <p ref={resultsRef} tabIndex={-1} className="mt-4 mb-4 scroll-mt-5 text-sm font-semibold text-muted" role="status">{results.length ? `Showing ${(page - 1) * directoryPageSize + 1}–${(page - 1) * directoryPageSize + pageResults.length} of ${results.length} ${results.length === 1 ? "member" : "members"}` : "0 members found"}</p>
        {results.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {pageResults.map(profile => <ProfileCard key={profile.id} profile={profile} />)}
        </div> : <div className="rounded-xl border border-line bg-white p-8 text-center">
          <h3 className="font-display text-2xl font-semibold text-heritage">No members found</h3>
          <p className="mt-2 text-sm text-muted">Try another name or program, or reset the filters.</p>
          <button type="button" onClick={() => updateFilters({ group: "all", query: "", program: "", year: "" })} className={`${redButton} mt-4 cursor-pointer`}>Reset filters</button>
        </div>}
        {pageCount > 1 && <nav aria-label="Directory pages" className="mt-8 flex flex-wrap items-center justify-center gap-2">
          <button type="button" disabled={page === 1} onClick={() => changePage(page - 1)} className="min-h-11 rounded-md border border-line bg-white px-3 text-sm font-bold text-heritage disabled:opacity-45">Previous</button>
          {pageNumbers.map((number, index) => <span key={number} className="inline-flex items-center gap-2">
            {index > 0 && number > pageNumbers[index - 1] + 1 && <span aria-hidden="true" className="px-1 text-muted">…</span>}
            <button type="button" aria-label={`Page ${number}`} aria-current={page === number ? "page" : undefined} onClick={() => changePage(number)} className={`min-h-11 min-w-11 rounded-md border px-2 text-sm font-bold ${page === number ? "border-heritage bg-heritage text-white" : "border-line bg-white text-heritage hover:bg-paper"}`}>{number}</button>
          </span>)}
          <button type="button" disabled={page === pageCount} onClick={() => changePage(page + 1)} className="min-h-11 rounded-md border border-line bg-white px-3 text-sm font-bold text-heritage disabled:opacity-45">Next</button>
        </nav>}
      </section>
}

function About() {
  return <section id="about" aria-labelledby="about-title" className="border-b border-line bg-[#eeeee3]">
        <div className={`${shell} grid items-center gap-8 py-12 sm:py-16 md:grid-cols-[.8fr_1fr] md:gap-12 lg:gap-20`}>
          <div className="relative grid min-h-[230px] overflow-hidden rounded-xl bg-heritage place-items-center">
            <svg aria-hidden="true" viewBox="0 0 420 245" className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice">
              <circle cx="193" cy="122" r="60" fill="#ba2238" />
              {[75, 91, 107, 123, 139, 155, 171, 187, 203].map(radius => <path key={radius} d={`M193 ${122 - radius} ${193 + radius} 122 193 ${122 + radius} ${193 - radius} 122Z`} fill="none" stroke="#d4b587" strokeWidth=".8" />)}
            </svg>
          </div>
          <div>
            <Kicker>About BSA UofL</Kicker>
            <h1 id="about-title" className="mt-3 font-display text-4xl leading-tight font-semibold tracking-[-.045em] text-heritage lg:text-5xl">A home away from home</h1>
            <p className="mt-4 max-w-[580px] text-base leading-relaxed text-muted">We’re a student-led organization celebrating Bangladeshi culture and supporting Bangladeshi students at the University of Louisville. Through cultural programs, social events, and academic and professional networking, we share our heritage and build lasting connections across campus.</p>
            <p className="mt-3 text-base leading-relaxed font-bold text-heritage">Everyone interested in learning about Bangladesh is welcome.</p>
            <Link to="/connect" className={`${redButton} mt-5`}>Connect with us <Icon name="arrow" size={16} /></Link>
          </div>
        </div>
      </section>
}

function NotFound() {
  return <section className={`${shell} py-14 sm:py-20`}>
    <h1 className="font-display text-4xl font-semibold text-heritage">Page not found</h1>
    <p className="mt-3 text-muted">That address doesn’t match a page on the BSA UofL site.</p>
    <Link to="/" className={`${redButton} mt-6`}>Back to home <Icon name="arrow" size={16} /></Link>
  </section>
}

const months = Array.from({ length: 12 }, (_, index) => new Intl.DateTimeFormat("en-US", { month: "long" }).format(new Date(2024, index, 1)))
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const heading = "mt-3 font-display text-[clamp(2.35rem,4.3vw,4rem)] leading-[1.05] font-semibold tracking-[-.05em] text-heritage"
const calendarControl = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-md border border-line bg-white text-heritage hover:bg-paper disabled:cursor-default disabled:text-muted"

function EventsCalendar() {
  const [today] = useState(() => new Date())
  const [params, setParams] = useSearchParams()
  const todayKey = louisvilleToday(today)
  const currentYear = Number(todayKey.slice(0, 4))
  const currentMonth = Number(todayKey.slice(5, 7)) - 1
  const currentDay = Number(todayKey.slice(8, 10))
  const selectedEvent = calendarEvents.find(event => event.id === params.get("event"))
  const requestedYear = Number(params.get("year"))
  const year = selectedEvent?.year ?? (Number.isInteger(requestedYear) && requestedYear >= 1900 && requestedYear <= 2100 ? requestedYear : currentYear)
  const requestedMonth = Number(params.get("month"))
  const month = selectedEvent?.month ?? (requestedMonth >= 1 && requestedMonth <= 12 ? requestedMonth - 1 : currentMonth)
  const requestedDay = Number(params.get("day"))
  const day = selectedEvent?.day ?? (requestedDay >= 1 && requestedDay <= new Date(year, month + 1, 0).getDate() ? requestedDay : undefined)
  const events = calendarEvents.filter(event => event.year === year)
  const monthEvents = events.filter(event => event.month === month)
  const selectedEvents = day === undefined ? monthEvents : monthEvents.filter(event => event.day === day)
  const upcoming = upcomingEvents(calendarEvents, todayKey).slice(0, 3)
  const nextEvent = nextEventAfterMonth(calendarEvents, year, month, todayKey)
  const monthStart = new Date(year, month, 1).getDay()
  const dayCount = new Date(year, month + 1, 0).getDate()
  const monthTitle = `${months[month]} ${year}`

  useEffect(() => {
    if (!selectedEvent) return
    const frame = window.requestAnimationFrame(() => {
      const card = document.getElementById(`event-${selectedEvent.id}`)
      card?.focus({ preventScroll: true })
      card?.scrollIntoView({ block: "center" })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [selectedEvent])

  function navigateCalendar(nextYear: number, nextMonth: number, nextDay?: number) {
    const next = new URLSearchParams({ year: String(nextYear), month: String(nextMonth + 1) })
    if (nextDay !== undefined) next.set("day", String(nextDay))
    setParams(next)
  }

  return <><section id="events" aria-labelledby="events-title" className="scroll-mt-4 border-y border-line bg-[#eeeee3]">
    <div className={`${shell} py-13 sm:py-16`}>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <Kicker>What’s on</Kicker>
          <h1 id="events-title" className={heading}>Events calendar</h1>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-line bg-paper p-1" role="group" aria-label="Calendar year">
          <button type="button" className={calendarControl} aria-label="Previous year" onClick={() => navigateCalendar(year - 1, month)}><Icon name="previous" /></button>
          <span className="min-w-[56px] text-center font-bold text-heritage tabular-nums" aria-live="polite">{year}</span>
          <button type="button" className={calendarControl} aria-label="Next year" onClick={() => navigateCalendar(year + 1, month)}><Icon name="next" /></button>
        </div>
      </div>
      <CalendarSharing />
      <section aria-labelledby="upcoming-title" className="mt-6">
        <h2 id="upcoming-title" className="font-display text-2xl font-semibold text-heritage">Upcoming events</h2>
        {upcoming.length ? <ul className="mt-3 grid gap-3 md:grid-cols-3">{upcoming.map(event => <li key={event.id}>
          <Link to={eventLink(event)} className="flex h-full min-h-40 flex-col rounded-xl border border-line bg-white p-4 transition-colors hover:border-heritage hover:bg-[#f7faf4]">
            <time dateTime={eventDate(event)} className="text-sm font-bold text-cardinal">{contentDate(eventDate(event))}</time>
            <span className="mt-2 font-display text-xl font-semibold text-heritage">{event.title}</span>
            <span className="mt-2 text-sm text-muted">{eventTime(event)} · {eventVenue(event)}</span>
            <span className="mt-auto pt-3 text-sm font-bold text-heritage underline">View event</span>
          </Link>
        </li>)}</ul> : <p className="mt-3 rounded-xl border border-line bg-white p-5 text-sm text-muted">No upcoming events are listed yet.</p>}
      </section>
      <div className="mt-5 grid grid-cols-4 gap-1.5 rounded-xl border border-line bg-paper p-2 sm:grid-cols-6 lg:grid-cols-12" role="group" aria-label={`Months in ${year}`}>
        {months.map((name, index) => {
          const hasEvents = events.some(event => event.month === index)
          return <button key={name} type="button" aria-label={`${name}${hasEvents ? ", has events" : ""}`} aria-pressed={month === index} onClick={() => navigateCalendar(year, index)} className={`flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md px-1 text-sm font-bold ${month === index ? "bg-heritage text-white" : "text-heritage hover:bg-[#e5eee5]"}`}>
            {name.slice(0, 3)}{hasEvents && <span aria-hidden="true" className={`size-1.5 rounded-full ${month === index ? "bg-[#f6d6aa]" : "bg-cardinal"}`} />}
          </button>
        })}
      </div>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.05fr_1fr]">
        <div className="hidden rounded-xl border border-line bg-white p-5 sm:block">
          <h3 className="flex items-center gap-2.5 font-display text-2xl font-semibold text-heritage"><Icon name="calendar" />{monthTitle}</h3>
          <table className="mt-4 w-full table-fixed text-center text-sm" aria-label={monthTitle}>
            <thead><tr>{weekdays.map(name => <th key={name} scope="col" className="pb-2 font-bold text-muted">{name}</th>)}</tr></thead>
            <tbody>{Array.from({ length: Math.ceil((monthStart + dayCount) / 7) }, (_, row) => <tr key={row}>
              {weekdays.map((name, col) => {
                const date = row * 7 + col - monthStart + 1
                const dayEvents = monthEvents.filter(event => event.day === date)
                const isToday = date === currentDay && year === currentYear && month === currentMonth
                return <td key={name} className="h-[50px] border-t border-line">
                  {date >= 1 && date <= dayCount && (dayEvents.length ? <button
                    type="button" aria-label={`${months[month]} ${date}: ${dayEvents.map(event => event.title).join(", ")}`} aria-pressed={day === date} aria-current={isToday ? "date" : undefined} onClick={() => navigateCalendar(year, month, day === date ? undefined : date)}
                    className={`relative inline-grid size-11 cursor-pointer place-items-center rounded-md font-bold ${day === date ? "bg-heritage text-white" : "bg-[#e8f2eb] text-heritage hover:bg-[#d8eadf]"}`}
                  >{date}<span aria-hidden="true" className={`absolute bottom-1 size-1.5 rounded-full ${day === date ? "bg-[#f6d6aa]" : "bg-cardinal"}`} /></button> : <span aria-current={isToday ? "date" : undefined} className={`inline-grid size-10 place-items-center rounded-md ${isToday ? "border border-heritage font-bold text-heritage" : "text-muted"}`}>{date}</span>)}
                </td>
              })}
            </tr>)}</tbody>
          </table>
        </div>
        <div className="min-w-0">
          <div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-x-3">
            <h3 className="font-display text-2xl font-semibold text-heritage" aria-live="polite">{day !== undefined ? `${months[month]} ${day}` : months[month]} events</h3>
            {day !== undefined && <button type="button" onClick={() => navigateCalendar(year, month)} className="min-h-11 cursor-pointer text-sm font-bold text-heritage underline">Show all in {months[month]}</button>}
          </div>
          {selectedEvents.length ? <div className="grid gap-4">{selectedEvents.map(event => <CalendarEventCard key={event.id} event={event} />)}</div> :
            <div className="rounded-xl border border-line bg-white p-6">
              <p className="font-bold text-heritage">No events listed for {monthTitle}.</p>
              {nextEvent && <button type="button" className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-heritage underline" onClick={() => navigateCalendar(nextEvent.year, nextEvent.month)}>Browse {months[nextEvent.month]} {nextEvent.year} events <Icon name="arrow" size={16} /></button>}
            </div>}
        </div>
      </div>
    </div>
  </section><PastEventGallery /></>
}

function CalendarSharing() {
  const [feedback, setFeedback] = useState("")
  const [showLink, setShowLink] = useState(false)
  const feed = new URL(asset("calendar.ics"), window.location.href).href

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(feed)
      setFeedback("Calendar subscription link copied.")
    } catch {
      setShowLink(true)
      setFeedback("Copy the subscription link below.")
    }
  }

  return <><div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-line bg-paper px-3 py-1">
    <span className="inline-flex items-center gap-2 text-sm font-extrabold text-heritage"><Icon name="calendar" size={17} /> Share calendar</span>
    <button type="button" className="min-h-11 cursor-pointer text-sm font-bold text-heritage underline" onClick={copyLink}>Copy subscription link</button>
    <a className="inline-flex min-h-11 items-center text-sm font-bold text-heritage underline" href={feed} download="bsa-uofl-calendar.ics">Download .ics</a>
    {!!feedback && <p role="status" className="text-sm text-muted">{feedback}</p>}
    {showLink && <input aria-label="Calendar subscription link" readOnly value={feed} onFocus={event => event.currentTarget.select()} className="mb-2 min-h-11 w-full rounded border border-line bg-white px-2 text-sm" />}
  </div>
  <a className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-heritage underline" href="https://calendar.google.com/calendar/embed?src=bsa.louisville%40gmail.com&ctz=America%2FNew_York" target="_blank" rel="noreferrer">Open in Google Calendar <Icon name="upRight" size={15} /></a>
  </>
}

function CalendarEventCard({ event }: { event: CalendarEvent }) {
  const [missing, setMissing] = useState(false)
  const date = new Date(event.year, event.month, event.day)
  const label = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", weekday: "short" }).format(date)
  return <article id={`event-${event.id}`} tabIndex={-1} className={`grid scroll-mt-5 overflow-hidden rounded-xl border border-line bg-white focus:outline-2 focus:outline-heritage ${event.poster ? "sm:grid-cols-[minmax(145px,.8fr)_1fr]" : ""}`}>
    {event.poster && <div className="relative isolate flex min-h-[180px] flex-col items-start justify-between gap-8 overflow-hidden bg-heritage p-4 text-white">
      {!missing && <img src={asset(event.poster)} alt={event.preview ? "" : `Poster for ${event.title}`} loading="lazy" className={`absolute inset-0 -z-10 size-full ${event.preview ? "object-cover brightness-[.54]" : "object-contain"}`} onError={() => setMissing(true)} />}
      {(event.preview || missing) && <>
        <span className="rounded-full bg-[#073d30] px-2.5 py-1 text-xs font-extrabold">{missing ? "Poster unavailable" : "Sample poster"}</span>
        <span className="rounded-sm bg-[#073d30] px-2 py-1 font-display text-2xl leading-tight font-semibold text-[#fff9ee]">{event.title}</span>
      </>}
    </div>}
    <div className="min-w-0 p-4 sm:p-5">
      <p className="flex items-start gap-2 text-sm font-bold text-cardinal"><Icon name="calendar" size={17} /><time dateTime={eventDate(event)}>{label}</time></p>
      <h4 className="mt-2 font-display text-2xl leading-tight font-semibold text-heritage">{event.title}</h4>
      <p className="mt-2 text-sm text-muted">{eventTime(event)} · {eventVenue(event)}</p>
      <EventDetails details={event.details} />
      {(event.contact || event.contactEmail) && <div className="mt-3 border-t border-line pt-3 text-sm leading-relaxed text-muted"><strong className="text-heritage">Contact:</strong>{" "}
        {event.contactEmail ? <a className="inline-flex min-h-11 items-center font-bold text-heritage underline" href={`mailto:${event.contactEmail}`}>{event.contact || event.contactEmail}</a> : <>{event.contact}{event.preview && <span className="block">Contact details not confirmed</span>}</>}
      </div>}
    </div>
  </article>
}

function PastEventGallery() {
  const events = publishedPastEvents()
  return <section aria-labelledby="past-events-title" className={`${shell} py-12 sm:py-14`}>
    <h2 id="past-events-title" className={heading}>Past events</h2>
    {events.length ? <div className="mt-6 grid gap-5 lg:grid-cols-2">{events.map(event => <article key={`${event.date}-${event.title}`} className="rounded-xl border border-line bg-white p-5">
      <time dateTime={event.date} className="text-sm font-bold text-muted">{contentDate(event.date)}</time>
      <h3 className="mt-1 font-display text-2xl font-semibold text-heritage">{event.title}</h3>
      {event.details && <p className="mt-2 text-base text-muted">{event.details}</p>}
      <div className="mt-4 grid grid-cols-2 gap-3">{event.photos.filter(photo => photo.image).map((photo, index) => <GalleryPhoto key={`${photo.image}-${index}`} photo={photo} />)}</div>
    </article>)}</div> : <p className="mt-3 text-base text-muted">No event photos have been published yet.</p>}
  </section>
}

function GalleryPhoto({ photo }: { photo: PastEvent["photos"][number] }) {
  const [missing, setMissing] = useState(false)
  return missing ? <p className="grid aspect-[4/3] place-items-center rounded-md bg-paper px-2 text-center text-sm text-muted">Photo unavailable</p> :
    <a href={asset(photo.image)} target="_blank" rel="noreferrer" aria-label={`Open photo: ${photo.alt || "Event photo"}`} className="block aspect-[4/3] overflow-hidden rounded-md bg-paper">
      <img src={asset(photo.image)} alt={photo.alt || "Event photo"} loading="lazy" onError={() => setMissing(true)} className="size-full object-cover" />
    </a>
}

function News() {
  const [params, setParams] = useSearchParams()
  const pageSize = 6
  const pageCount = Math.max(1, Math.ceil(posts.length / pageSize))
  const requestedPage = Number(params.get("page") ?? 1)
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, pageCount) : 1
  const pagePosts = posts.slice((page - 1) * pageSize, page * pageSize)
  const pageNumbers = Array.from({ length: pageCount }, (_, index) => index + 1)
    .filter(number => pageCount <= 7 || number === 1 || number === pageCount || Math.abs(number - page) <= 1)

  function changePage(nextPage: number) {
    setParams(nextPage === 1 ? new URLSearchParams() : new URLSearchParams({ page: String(nextPage) }))
    window.requestAnimationFrame(() => document.getElementById("news-title")?.scrollIntoView({ block: "start" }))
  }

  return <section id="news" aria-labelledby="news-title" className={`${shell} scroll-mt-4 py-13 sm:py-16`}>
    <h1 id="news-title" className={heading}>News</h1>
    {posts.length ? <>
      <p className="mt-3 text-sm text-muted">Showing {(page - 1) * pageSize + 1}–{(page - 1) * pageSize + pagePosts.length} of {posts.length} posts</p>
      {pagePosts.map(post => <NewsCard key={post.id ?? `${post.date}-${post.title}`} post={post} />)}
      {pageCount > 1 && <nav aria-label="News pages" className="mt-8 flex flex-wrap items-center justify-center gap-2">
        <button type="button" disabled={page === 1} onClick={() => changePage(page - 1)} className="min-h-11 rounded-md border border-line bg-white px-3 text-sm font-bold text-heritage disabled:opacity-45">Previous</button>
        {pageNumbers.map((number, index) => <span key={number} className="inline-flex items-center gap-2">
          {index > 0 && number > pageNumbers[index - 1] + 1 && <span aria-hidden="true" className="px-1 text-muted">…</span>}
          <button type="button" aria-label={`Page ${number}`} aria-current={page === number ? "page" : undefined} onClick={() => changePage(number)} className={`min-h-11 min-w-11 rounded-md border px-2 text-sm font-bold ${page === number ? "border-heritage bg-heritage text-white" : "border-line bg-white text-heritage hover:bg-paper"}`}>{number}</button>
        </span>)}
        <button type="button" disabled={page === pageCount} onClick={() => changePage(page + 1)} className="min-h-11 rounded-md border border-line bg-white px-3 text-sm font-bold text-heritage disabled:opacity-45">Next</button>
      </nav>}
    </> : <p className="mt-4 text-muted">No news has been published yet.</p>}
  </section>
}

const newsImageSrc = (value: string) => value.startsWith("blob:") ? value : asset(value)

function NewsCard({ post }: { post: NewsPost }) {
  const [missing, setMissing] = useState(false)
  const link = webUrl(post.link)
  const instagram = link && /^https?:\/\/(?:www\.)?instagram\.com\//i.test(link)
  return <article className="mt-7 grid overflow-hidden rounded-xl border border-line bg-white shadow-[0_3px_12px_#123a280a] sm:grid-cols-[minmax(185px,.8fr)_1.5fr] lg:grid-cols-[320px_1fr]">
    <div className="relative grid aspect-square max-h-[350px] w-full place-items-center overflow-hidden bg-heritage text-[#fff9ee] sm:max-h-none">
      {missing || !post.image ? <Icon name="news" size={52} /> :
        <img src={newsImageSrc(post.image)} alt={post.imageAlt ?? ""} width="640" height="640" className="absolute inset-0 size-full object-cover object-[center_36%]" onError={() => setMissing(true)} />}
    </div>
    <div className="flex min-w-0 flex-col items-start justify-center p-5 sm:p-7 lg:p-9">
      <div className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
        {instagram && <span className="inline-flex items-center gap-2 font-extrabold text-heritage"><Icon name="instagram" /> Instagram</span>}
        <time dateTime={post.date}>{contentDate(post.date)}</time>
      </div>
      <h2 className="mt-2 font-display text-3xl leading-tight font-semibold tracking-[-.035em] text-heritage lg:text-4xl">{post.title}</h2>
      {post.subtitle && <p className="mt-2 text-sm font-bold text-heritage">{post.subtitle}</p>}
      <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">{post.summary}</p>
      {link && <a href={link} target="_blank" rel="noreferrer" className={`${redButton} mt-5`}>{post.linkLabel || (instagram ? "View on Instagram" : "Read more")} <Icon name="upRight" size={16} /></a>}
    </div>
  </article>
}

type NewsPreviewView = "website" | "instagram" | "facebook" | "shared"

function NewsPreview() {
  const [params, setParams] = useSearchParams()
  const [source, setSource] = useState<"saved" | "draft">("saved")
  const [selected, setSelected] = useState(params.get("post") ?? posts[0]?.id ?? "")
  const [draftFields, setDraftFields] = useState<NewsPost>({ title: "", date: "", summary: "" })
  const [draft, setDraft] = useState<NewsPost | null>(null)
  const [error, setError] = useState("")
  const [view, setView] = useState<NewsPreviewView>("website")
  const saved = posts.find(post => post.id === selected) ?? posts[0]
  const post = source === "saved" ? saved : draft
  const socialImage = post?.socialImage || post?.image
  const socialCaption = post?.socialCaption || post?.summary

  function previewDraft() {
    if (!draftFields.title.trim()) { setError("The draft needs a headline."); setDraft(null); return }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draftFields.date) || Number.isNaN(Date.parse(`${draftFields.date}T00:00:00Z`))) { setError("The draft needs a publication date."); setDraft(null); return }
    if (!draftFields.summary.trim()) { setError("The draft needs a story or summary."); setDraft(null); return }
    setDraft({ ...draftFields })
    setError("")
  }

  function updateDraft(name: keyof NewsPost, value: string) {
    setDraftFields(current => ({ ...current, [name]: value }))
  }

  return <section className={`${shell} py-13 sm:py-16`} aria-labelledby="preview-title">
    <Kicker>Editor tool</Kicker>
    <h1 id="preview-title" className={heading}>News preview</h1>
    <p className="mt-4 max-w-2xl text-muted">Check a saved news post or enter a draft manually. Draft details stay in this browser tab. Social previews are mockups for planning; this page does not publish anything.</p>
    <div role="group" aria-label="Preview source" className="mt-6 inline-flex rounded-lg border border-line bg-[#efeee5] p-1">
      {(["saved", "draft"] as const).map(option => <button key={option} type="button" aria-pressed={source === option} onClick={() => setSource(option)} className={`min-h-11 rounded-md px-4 text-sm font-bold ${source === option ? "bg-heritage text-white" : "text-heritage hover:bg-white"}`}>{option === "saved" ? "Saved post" : "Draft fields"}</button>)}
    </div>
    {source === "saved" ? <label className="mt-5 flex max-w-xl flex-col gap-2 text-sm font-bold text-heritage">Choose a saved post
      <select value={saved?.id ?? ""} onChange={event => { setSelected(event.target.value); setParams(new URLSearchParams({ post: event.target.value })) }} className="min-h-11 rounded-md border border-line bg-white px-3 font-normal text-ink">
        {posts.map(item => <option key={item.id ?? `${item.date}-${item.title}`} value={item.id ?? ""}>{item.date} · {item.title}</option>)}
      </select>
    </label> : <div className="mt-5 grid max-w-2xl gap-4 sm:grid-cols-2">
      {([ ["title", "Headline"], ["date", "Publication date"], ["subtitle", "Subheading"], ["image", "Website photo path"], ["socialImage", "Social image path"], ["link", "Original post URL"] ] as const).map(([name, label]) => <label key={name} className="flex flex-col gap-1 text-sm font-bold text-heritage">{label}
        <input type={name === "date" ? "date" : "text"} value={draftFields[name] ?? ""} onChange={event => updateDraft(name, event.target.value)} className="min-h-11 rounded-md border border-line bg-white px-3 font-normal text-ink" placeholder={name === "image" || name === "socialImage" ? "/news/photo.webp" : undefined} />
      </label>)}
      {([ ["summary", "Story or summary"], ["socialCaption", "Suggested social caption"] ] as const).map(([name, label]) => <label key={name} className="flex flex-col gap-1 text-sm font-bold text-heritage sm:col-span-2">{label}
        <textarea value={draftFields[name] ?? ""} onChange={event => updateDraft(name, event.target.value)} rows={4} className="rounded-md border border-line bg-white p-3 font-normal text-ink" />
      </label>)}
      <button type="button" onClick={previewDraft} className={`${redButton} justify-self-start`}>Preview draft</button>
      {error && <p role="alert" className="mt-2 text-sm font-bold text-cardinal">{error}</p>}
    </div>}
    {post && <>
      <div role="group" aria-label="Preview format" className="mt-8 flex flex-wrap gap-2">
        {([ ["website", "Website"], ["instagram", "Instagram"], ["facebook", "Facebook"], ["shared", "Shared link"] ] as const).map(([option, label]) => <button key={option} type="button" aria-pressed={view === option} onClick={() => setView(option)} className={`min-h-11 rounded-md border px-4 text-sm font-bold ${view === option ? "border-heritage bg-heritage text-white" : "border-line bg-white text-heritage hover:bg-paper"}`}>{label}</button>)}
      </div>
      {view === "website" && <div className="max-w-5xl"><NewsCard key={`${source}-${post.id ?? post.title}-${post.image ?? ""}`} post={post} /></div>}
      {(view === "instagram" || view === "facebook") && <article className={`mt-6 overflow-hidden rounded-xl border border-line bg-white ${view === "instagram" ? "max-w-[470px]" : "max-w-[620px]"}`}>
        <div className="flex items-center gap-3 p-4"><span className="grid size-10 place-items-center rounded-full bg-heritage font-bold text-white">B</span><div><p className="font-bold text-heritage">BSA UofL</p><p className="text-xs text-muted">{view === "instagram" ? "Instagram post mockup" : "Facebook post mockup"}</p></div></div>
        {view === "facebook" && <p className="px-4 pb-4 text-sm whitespace-pre-wrap text-ink">{socialCaption}</p>}
        <div className="grid aspect-square place-items-center bg-heritage text-white">{socialImage ? <img src={newsImageSrc(socialImage)} alt={post.imageAlt || "Suggested social image"} className="size-full object-contain" /> : <Icon name="news" size={48} />}</div>
        {view === "instagram" && <p className="p-4 text-sm whitespace-pre-wrap text-ink"><strong>BSA UofL</strong> {socialCaption}</p>}
      </article>}
      {view === "shared" && <div className="mt-6 max-w-[620px] overflow-hidden rounded-xl border border-line bg-white">
        <img src={asset("share-card.png")} alt="BSA UofL website sharing card" className="aspect-[1200/630] w-full object-cover" />
        <div className="p-4"><p className="text-xs text-muted">bsa-uofl.github.io</p><p className="mt-1 font-bold text-heritage">BSA UofL | Bangladeshi Student Association</p><p className="mt-2 text-sm text-muted">The website currently uses this sitewide image and description when a link is shared. News images and captions are separate editorial assets.</p></div>
      </div>}
    </>}
    <Link to="/news" className="mt-8 inline-flex min-h-11 items-center text-sm font-bold text-heritage underline">Back to News</Link>
  </section>
}

function SocialLinks() {
  return <section id="connect" aria-labelledby="connect-title" className={`${shell} py-13 sm:py-16`}>
    <Kicker>Stay connected</Kicker>
    <h1 id="connect-title" className={heading}>Find BSA UofL online</h1>
    <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">Follow the association on social media or get in touch by email.</p>
    <ul className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {socialChannels.map(({ label, icon, href }) => <li key={label} className="min-w-0 rounded-xl border border-line bg-white">
        {href ? <a href={href} target={href.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer" className="flex min-h-20 items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold text-heritage hover:bg-[#e8f2eb]"><span className="grid size-10 shrink-0 place-items-center rounded-md bg-[#e8f2eb]"><Icon name={icon} /></span><span className="min-w-0 flex-1"><span className="block">{label}</span>{href.startsWith("mailto:") && <span className="block break-all text-xs font-normal text-muted">{href.slice(7)}</span>}</span><Icon name="upRight" size={16} /></a> :
          <div className="flex min-h-20 items-center gap-3 px-4 py-3 text-sm text-muted"><span className="grid size-10 shrink-0 place-items-center rounded-md bg-[#e8f2eb] text-heritage"><Icon name={icon} /></span><div><p className="font-bold text-heritage">{label}</p><p>{icon === "mail" ? "Address not listed" : "Link not listed"}</p></div></div>}
      </li>)}
    </ul>
  </section>
}

function EventCarousel() {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  const [hovered, setHovered] = useState(false)
  const [failed, setFailed] = useState<string[]>([])
  const [announcement, setAnnouncement] = useState("")
  const slides = publishedPastEvents().flatMap(event =>
    event.photos.filter(photo => photo.image).map(photo => ({ title: event.title, image: photo.image, alt: photo.alt, date: event.date })),
  ).slice(0, 5)
  const count = slides.length

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)")
    const honorPreference = (event: MediaQueryListEvent) => {
      if (event.matches) setPlaying(false)
    }
    preference.addEventListener("change", honorPreference)
    return () => preference.removeEventListener("change", honorPreference)
  }, [])

  useEffect(() => {
    if (!playing || hovered || count < 2) return
    const timer = window.setTimeout(() => setIndex(current => (current + 1) % count), 6500)
    return () => window.clearTimeout(timer)
  }, [playing, hovered, index, count])

  function navigate(offset: number) {
    const next = (index + offset + count) % count
    setPlaying(false)
    setIndex(next)
    setAnnouncement(`${next + 1} of ${count}: ${slides[next].title}`)
  }

  const control = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-[#b8c9bf] bg-[#073d30] text-white transition-colors hover:bg-[#286553]"

  return <section
    aria-label="BSA event gallery"
    aria-roledescription="carousel"
    className="relative isolate aspect-[5/3] min-w-0 min-h-66 overflow-hidden bg-[#286553] max-md:aspect-auto max-md:w-full md:absolute md:inset-y-0 md:right-0 md:left-[49%] md:aspect-auto"
    onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(true) }}
    onPointerLeave={() => setHovered(false)}
    onKeyDown={event => {
      if (count < 2 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return
      event.preventDefault()
      navigate(event.key === "ArrowLeft" ? -1 : 1)
    }}
  >
    {slides.map((slide, slideIndex) => <div
      key={`${slide.image}-${slideIndex}`}
      id={`event-slide-${slideIndex}`}
      role="group"
      aria-roledescription="slide"
      aria-label={`${slideIndex + 1} of ${count}: ${slide.title}`}
      aria-hidden={slideIndex !== index}
      className={`absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none ${slideIndex === index ? "opacity-100" : "pointer-events-none opacity-0"}`}
    >
      {failed.includes(slide.image) ? <div className="absolute inset-0 grid place-content-center gap-3 bg-[#286553] pb-10 text-center text-white">
        <svg aria-hidden="true" viewBox="0 0 120 72" className="mx-auto w-24 rounded-md"><path fill="#00543f" d="M0 0h120v72H0z" /><circle cx="54" cy="36" r="21" fill="#de273d" /></svg>
        <p className="text-sm font-semibold">Image unavailable</p>
      </div> : <>
        <img className="absolute inset-0 size-full scale-110 object-cover blur-2xl opacity-40" src={asset(slide.image)} alt="" aria-hidden="true" loading="lazy" />
        <img className="absolute inset-0 size-full object-contain object-center" src={asset(slide.image)} alt={slide.alt} fetchPriority={slideIndex === 0 ? "high" : "low"} onError={() => setFailed(current => [...current, slide.image])} />
      </>}
    </div>)}
    {count === 0 && <div className="absolute inset-0 grid place-content-center gap-3 bg-[#286553] px-6 text-center text-white">
      <Icon name="calendar" size={48} />
      <p className="font-display text-2xl font-semibold">Event photos coming soon</p>
    </div>}
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] bg-linear-to-t from-[#051e17] via-[#051e17]/75 to-transparent" />
    <span className="absolute top-4 left-4 inline-flex items-center gap-2 rounded-md bg-[#073d30] px-3 py-2 text-sm font-bold text-white sm:top-6 sm:left-6">
      <span aria-hidden="true" className="size-2 rounded-full bg-[#ff8490]" /> Event gallery
    </span>
    {count > 1 && <button type="button" className={`${control} absolute top-4 right-4 sm:top-6 sm:right-6`} aria-label={playing ? "Pause slideshow" : "Play slideshow"} onClick={() => setPlaying(value => !value)}>
      <Icon name={playing ? "pause" : "play"} />
    </button>}
    {count > 0 && <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 sm:gap-4 sm:p-6">
      <div className="min-w-0">
        <p className="text-sm leading-snug font-bold text-[#f6d6aa]">{contentDate(slides[index].date)}</p>
        <p className="mt-1 font-display text-[clamp(1.3rem,3.2vw,2.8rem)] leading-[1.08] font-semibold tracking-[-.04em] text-[#fff9ee]">{slides[index].title}</p>
      </div>
      {count > 1 && <div className="flex shrink-0 items-center gap-1.5 sm:gap-2" onFocus={() => setPlaying(false)}>
        <span aria-hidden="true" className="hidden pr-1 text-sm font-bold whitespace-nowrap text-white tabular-nums lg:block">{index + 1} / {count}</span>
        <button type="button" className={control} aria-label="Previous event" onClick={() => navigate(-1)}><Icon name="previous" /></button>
        <button type="button" className={control} aria-label="Next event" onClick={() => navigate(1)}><Icon name="next" /></button>
      </div>}
    </div>}
    <p role="status" className="sr-only">{announcement}</p>
  </section>
}

// Hash routes can be refreshed directly on static hosts without server rewrites.
const router = createHashRouter([
  {
    path: "/",
    Component: SiteLayout,
    children: [
      { index: true, Component: Home },
      { path: "directory", Component: Directory },
      { path: "events", Component: EventsCalendar },
      { path: "news", Component: News },
      { path: "news/preview", Component: NewsPreview },
      { path: "about", Component: About },
      { path: "connect", Component: SocialLinks },
      { path: "*", Component: NotFound },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
