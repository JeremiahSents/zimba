import { useState } from "react"
import { Text } from "react-native"
import { ProjectCard } from "@/components/projects/project"
import { Filters, Page, Search, s } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
export default function Projects() {
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState("all")
  const {
    data: { projects },
  } = useWorkspace()
  const items = projects.filter(
    (item) =>
      (status === "all" || item.status === status) &&
      [item.name, item.location].some((field) =>
        field.toLowerCase().includes(query.trim().toLowerCase())
      )
  )
  return (
    <Page title="Projects" tab>
      <Search
        value={query}
        onChange={setQuery}
        placeholder="Search by project or location"
      />
      <Filters
        items={["all", ...new Set(projects.map((p) => p.status))]}
        value={status}
        onChange={setStatus}
      />
      {items.length ? (
        items.map((item) => <ProjectCard key={item.id} project={item} />)
      ) : (
        <Text style={s.note}>
          No matching projects. Try another name or status.
        </Text>
      )}
    </Page>
  )
}
