/** An in-memory stand-in for the parts of expo-file-system the app uses. */
export const files = new Map<string, string>()

type Part = string | { uri: string }
const join = (parts: Part[]) =>
  parts.map((part) => (typeof part === "string" ? part : part.uri)).join("/")

export class Directory {
  uri: string
  constructor(...parts: Part[]) {
    this.uri = join(parts)
  }
  get exists() {
    return [...files.keys()].some((path) => path.startsWith(`${this.uri}/`))
  }
  delete() {
    for (const path of [...files.keys()])
      if (path.startsWith(`${this.uri}/`)) files.delete(path)
  }
}

export class File {
  uri: string
  constructor(...parts: Part[]) {
    this.uri = join(parts)
  }
  get exists() {
    return files.has(this.uri)
  }
  create() {
    files.set(this.uri, "")
  }
  writeSync(content: string) {
    files.set(this.uri, content)
  }
  textSync() {
    const content = files.get(this.uri)
    if (content === undefined) throw new Error("Missing file")
    return content
  }
  delete() {
    files.delete(this.uri)
  }
}

export const Paths = { cache: new Directory("cache") }
