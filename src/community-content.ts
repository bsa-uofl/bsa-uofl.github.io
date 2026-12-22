export type CalendarEvent = {
  id: string
  year: number
  month: number
  day: number
  title: string
  poster?: string
  details?: string
  contact?: string
  contactEmail?: string
  time?: string
  venue?: string
  preview?: boolean
}

export function exampleSchedule(year: number): CalendarEvent[] {
  return [
    { id: "boishakh", year, month: 3, day: 14, title: "Pohela Boishakh", poster: "events/pohela-boishakh.webp", details: "A Bengali New Year celebration with music, festive attire, and food.", contact: "Cultural events team" },
    { id: "picnic", year, month: 6, day: 18, title: "Community Picnic", poster: "events/community-picnic.webp", details: "An outdoor get-together for students, alumni, and friends.", contact: "Community events team" },
    { id: "welcome", year, month: 7, day: 29, title: "Student Welcome", poster: "campus-community.webp", details: "Meet fellow students and get to know the BSA UofL community.", contact: "Student welcome team" },
    { id: "culture", year, month: 9, day: 17, title: "Cultural Night", poster: "events/cultural-night.webp", details: "An evening of performances celebrating Bangladeshi culture.", contact: "Cultural events team" },
    { id: "dinner", year, month: 11, day: 12, title: "Community Dinner", poster: "events/eid-dinner.webp", details: "Share a meal and reconnect with fellow students and alumni at the end of the semester.", contact: "Community events team" },
  ].map(event => ({ ...event, preview: true }))
}

type SocialChannel = { label: string; icon: "instagram" | "facebook" | "people" | "mail" | "video"; href?: string }

export const socialChannels: SocialChannel[] = [
  { label: "Instagram", icon: "instagram", href: "https://www.instagram.com/bsa_uofl/" },
  { label: "Facebook page", icon: "facebook", href: "https://www.facebook.com/profile.php?id=61596951713360" },
  { label: "Facebook group", icon: "people", href: "https://www.facebook.com/groups/993000250746362/" },
  { label: "Email", icon: "mail", href: "mailto:bsa.louisville@gmail.com" },
  { label: "YouTube channel", icon: "video", href: "https://www.youtube.com/@bsauofl5132" },
]

export type NewsPost = {
  title: string
  subtitle?: string
  date: string
  image?: string
  imageAlt?: string
  link?: string
  linkLabel?: string
  summary: string
}

export type PastEvent = {
  title: string
  date: string
  details?: string
  photos: { image: string; alt: string }[]
}
