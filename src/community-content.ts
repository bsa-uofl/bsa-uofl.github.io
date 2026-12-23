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
  startTime?: string
  allDay?: boolean
  venue?: string
  preview?: boolean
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
  id?: string
  title: string
  subtitle?: string
  date: string
  image?: string
  imageAlt?: string
  link?: string
  linkLabel?: string
  summary: string
  socialCaption?: string
  socialImage?: string
}

export type PastEvent = {
  title: string
  date: string
  details?: string
  photos: { image: string; alt: string }[]
}
