import { existsSync, statSync } from "node:fs"
import type { IncomingMessage, ServerResponse } from "node:http"
import path from "path"
import { pathToFileURL } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Connect, type Plugin } from "vite"

const here = (p: string) => path.resolve(__dirname, p).replace(/\\/g, "/")
const nm = (p: string) => here(`./node_modules/${p}`)

// The sibling checkout only exists inside the TSP workspace. A standalone clone
// (Vercel, CI) falls back to a stub so the build still succeeds.
const localSdkDir = here("../vault-client-sdk")
const hasLocalSdk =
  !process.env.PLAYGROUND_NO_LOCAL_SDK && existsSync(`${localSdkDir}/src/Vault.js`)

// Serves api/server-call.js in dev and preview the way Vercel does when deployed. It is imported
// by Node itself, not through Vite, so the browser shims and aliases never reach the server SDK.
function serverCallApi(): Plugin {
  const file = here("./api/server-call.js")
  type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void>
  const middleware: Connect.NextHandleFunction = async (req, res, next) => {
    if (req.url?.split("?")[0] !== "/api/server-call") return next()
    try {
      const url = `${pathToFileURL(file).href}?v=${statSync(file).mtimeMs}`
      const { default: handler } = (await import(/* @vite-ignore */ url)) as { default: Handler }
      await handler(req, res)
    } catch (error) {
      next(error)
    }
  }
  return {
    name: "server-call-api",
    configureServer: (server) => void server.middlewares.use(middleware),
    configurePreviewServer: (server) => void server.middlewares.use(middleware),
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serverCallApi()],
  resolve: {
    alias: [
      { find: "@", replacement: here("./src") },
      // The unpublished SDK source has no node_modules of its own, so its bare
      // imports below must resolve from this project.
      { find: /^vault-sdk-local\//, replacement: `${hasLocalSdk ? localSdkDir : here("./src/stub-sdk")}/` },
      // The packages export only their code; the type file and package.json are read raw for the method list.
      { find: /^vault-connect-(dev|staging)-files\//, replacement: `${nm("vault-connect-$1")}/` },
      { find: /^vault-connect-prod-files\//, replacement: `${nm("vault-connect")}/` },
      { find: /^axios$/,replacement: nm("axios/dist/esm/axios.js") },
      { find: /^events$/, replacement: nm("events/events.js") },
      { find: /^crypto$/, replacement: nm("crypto-browserify/index.js") },
      { find: /^stream$/, replacement: nm("stream-browserify/index.js") },
      { find: /^ws$/, replacement: here("./src/shims/ws.ts") },
      { find: /^fs$/, replacement: here("./src/shims/fs.ts") },
    ],
  },
  server: {
    fs: { allow: [here("..")] },
  },
  build: {
    rollupOptions: {
      input: { main: here("./index.html"), connectCallback: here("./connect-callback.html") },
    },
  },
  define: {
    "process.env": {},
    global: "window",
    __HAS_LOCAL_SDK__: JSON.stringify(hasLocalSdk),
  },
  optimizeDeps: {
    include: ["events", "crypto-browserify", "stream-browserify", "buffer"],
    exclude: [
      "vault-sdk-dev",
      "vault-sdk-staging",
      "vault-sdk-prod",
      "vault-connect-dev",
      "vault-connect-staging",
      "vault-connect",
      "vault-connect-dev-files",
      "vault-connect-staging-files",
      "vault-connect-prod-files",
    ],
  },
})
