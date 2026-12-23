import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { isAbsolute, relative, resolve } from "node:path"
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
      for (const file of dependencies) {
        if (file !== resolve(root, "content/events")) this.addWatchFile(file)
      }
      return `export const calendarEvents = ${JSON.stringify(events)}`
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "calendar.ics", source: readCalendar(root).ics })
    },
    configureServer(server) {
      const eventDir = resolve(root, "content/events")
      server.watcher.add(eventDir)
      const refreshEvents = (file: string) => {
        const child = relative(eventDir, file)
        if (child.startsWith("..") || isAbsolute(child) || !child.endsWith(".json")) return
        const module = server.moduleGraph.getModuleById(moduleId)
        if (module) server.moduleGraph.invalidateModule(module)
        server.ws.send({ type: "full-reload" })
      }
      server.watcher.on("add", refreshEvents)
      server.watcher.on("unlink", refreshEvents)
      server.middlewares.use((req, res, next) => {
        if (req.url?.split("?")[0] !== "/calendar.ics") return next()
        res.setHeader("Content-Type", "text/calendar; charset=utf-8")
        res.end(readCalendar(root).ics)
      })
    },
  }
}
