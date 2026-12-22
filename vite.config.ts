import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { readCalendar } from "./scripts/calendar.mjs"

export default defineConfig(({ mode }) => ({
  base: "./",
  build: {
    sourcemap: mode === "development" ? "inline" : false,
    minify: mode !== "development",
  },
  plugins: [react(), tailwindcss(), bsaCalendar()],
}))

function bsaCalendar(): Plugin {
  const moduleId = "\0virtual:bsa-calendar"
  let root = "."

  return {
    name: "bsa-calendar",
    configResolved(config) {
      root = config.root
    },
    resolveId(id) {
      if (id === "virtual:bsa-calendar") return moduleId
    },
    load(id) {
      if (id !== moduleId) return
      const { events, dependencies } = readCalendar(root)
      for (const file of dependencies) this.addWatchFile(file)
      return `export const calendarEvents = ${JSON.stringify(events)}`
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "calendar.ics", source: readCalendar(root).ics })
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split("?")[0] !== "/calendar.ics") return next()
        res.setHeader("Content-Type", "text/calendar; charset=utf-8")
        res.end(readCalendar(root).ics)
      })
    },
  }
}
