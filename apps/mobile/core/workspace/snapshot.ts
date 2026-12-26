import {
  type MobilePayroll,
  type MobileWorkspace,
  mobilePayrollSchema,
  mobileWorkspaceSchema,
} from "@workspace/api/schemas"
import { Directory, File, Paths } from "expo-file-system"

type Snapshots = { workspace: MobileWorkspace; payroll: MobilePayroll }

const schemas = {
  workspace: mobileWorkspaceSchema,
  payroll: mobilePayrollSchema,
}

/** Escapes every character that is unsafe, or equal in another case, in a file name. */
function fileName(value: string) {
  return value.replace(
    /[^a-z0-9-]/g,
    (character) => `_${character.charCodeAt(0).toString(16)}_`
  )
}

/** The last data each workspace loaded from one server, kept on disk so the app can open at once. */
export function snapshotStore(origin: string) {
  const folder = () => new Directory(Paths.cache, "snapshots", fileName(origin))
  const fileOf = (kind: keyof Snapshots, slug: string) =>
    new File(folder(), `${fileName(slug)}.${kind}.json`)
  const remove = (target: () => File | Directory) => {
    try {
      const found = target()
      if (found.exists) found.delete()
    } catch {}
  }

  return {
    read<K extends keyof Snapshots>(
      kind: K,
      slug: string
    ): Snapshots[K] | null {
      try {
        const saved = JSON.parse(fileOf(kind, slug).textSync())
        return schemas[kind].parse(saved) as Snapshots[K]
      } catch {
        return null
      }
    },
    write<K extends keyof Snapshots>(
      kind: K,
      slug: string,
      data: Snapshots[K]
    ) {
      try {
        const file = fileOf(kind, slug)
        file.create({ intermediates: true, overwrite: true })
        file.writeSync(JSON.stringify(data))
      } catch {}
    },
    drop(slug: string) {
      remove(() => fileOf("workspace", slug))
      remove(() => fileOf("payroll", slug))
    },
    clear() {
      remove(folder)
    },
  }
}
