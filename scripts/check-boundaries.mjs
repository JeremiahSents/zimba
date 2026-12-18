import { access, readdir, readFile } from "node:fs/promises"
import { join, relative, sep } from "node:path"

const root = process.cwd()
const violations = []

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === ".next") continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) files.push(...(await walk(path)))
    else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) files.push(path)
  }
  return files
}

function add(file, message) {
  violations.push(`${relative(root, file)}: ${message}`)
}

async function exists(path) {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

// packages/api owns business logic: it may reach down into the database, but
// never up into a framework.
const apiFiles = await walk(join(root, "packages", "api"))
for (const file of apiFiles) {
  const source = await readFile(file, "utf8")
  if (/from ["'](?:next|react)(?:\/|["'])/.test(source))
    add(file, "packages/api must not import Next.js or React")
  if (source.includes("better-auth"))
    add(file, "packages/api must not import Better Auth")
}

// Apps consume @workspace/api only. Database access lives behind the use cases.
for (const app of ["web", "admin", "mobile"]) {
  for (const file of await walk(join(root, "apps", app))) {
    const source = await readFile(file, "utf8")
    if (app === "mobile" && /from ["']@workspace\/api["']/.test(source))
      add(file, "mobile must not bundle server use cases")
    if (/from ["']@workspace\/db(?:["'/])/.test(source))
      add(file, `apps/${app} must not import @workspace/db; call a use case`)
    if (/from ["']drizzle-orm/.test(source))
      add(file, `apps/${app} must not import Drizzle; call a use case`)
  }
}

const webFiles = await walk(join(root, "apps", "web"))
if (await exists(join(root, "apps", "web", "domains")))
  add(join(root, "apps", "web", "domains"), "apps/web/domains is obsolete")
for (const file of webFiles) {
  const source = await readFile(file, "utf8")
  if (source.includes("apps/web/domains") || source.includes("@/domains/"))
    add(file, "legacy domains import")
  if (/['"`]\/admin(?:\/|['"`])/.test(source))
    add(file, "customer code must not reference /admin")
}

// Dissolved packages: importing them means a stale merge.
for (const dir of ["apps", "packages"]) {
  for (const file of await walk(join(root, dir))) {
    const source = await readFile(file, "utf8")
    if (source.includes("@workspace/api-runtime"))
      add(file, "@workspace/api-runtime was removed; import @workspace/api")
  }
}

// Tests live in their package's tests/ folder, never beside the code.
for (const dir of ["apps", "packages"]) {
  for (const file of await walk(join(root, dir))) {
    if (!/\.test\.tsx?$/.test(file)) continue
    if (!file.split(sep).includes("tests"))
      add(file, "test files belong in the package's tests/ folder")
  }
}

const routeFiles = (await walk(join(root, "apps", "web", "app"))).filter(
  (file) => file.endsWith(`${sep}actions.ts`)
)
const allowed = new Set([
  join(root, "apps", "web", "app", "invite", "[token]", "actions.ts"),
  join(root, "apps", "web", "app", "onboarding", "actions.ts"),
])
for (const file of routeFiles)
  if (!allowed.has(file))
    add(file, "route-owned Server Action; move it to apps/web/core")

const adminRouteActions = (
  await walk(join(root, "apps", "admin", "app"))
).filter((file) => file.endsWith(`${sep}actions.ts`))
for (const file of adminRouteActions)
  add(file, "route-owned admin Server Action; move it to apps/admin/core")

const oversizedExceptions = new Set([
  "receipt-detail-page.tsx",
  "project-expense-create-page.tsx",
  "project-detail-page.tsx",
  "project-allocation-create-page.tsx",
  "supplier-table.tsx",
  "supplier-detail-page.tsx",
  "allocation-table.tsx",
  "projects-page.tsx",
  "project-files-page.tsx",
  "project-expenses-table.tsx",
])
for (const file of await walk(join(root, "apps", "web", "components"))) {
  if (!file.endsWith(".tsx")) continue
  const lineCount = (await readFile(file, "utf8")).split("\n").length
  if (lineCount > 300 && !oversizedExceptions.has(file.split(sep).pop()))
    add(
      file,
      "oversized component regression; extract a cohesive responsibility or add an explicit exception"
    )
}

if (violations.length) {
  console.error("Architectural boundary check failed:")
  for (const violation of violations) console.error(`- ${violation}`)
  process.exit(1)
}
console.log("Architectural boundary check passed.")
