import Filter from "@hugeicons/core-free-icons/FilterHorizontalIcon"
import SearchIcon from "@hugeicons/core-free-icons/Search01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router } from "expo-router"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import {
  compact,
  Dashboard,
  health,
  Pills,
  ProjectCard,
  p,
  Sheet,
} from "@/components/projects/project"
import { Action, a } from "@/components/shared/controls"
import { colors as c, Search } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"

export default function Projects() {
  const { data } = useWorkspace()
  const [status, select] = useState("Active")
  const [query, set] = useState("")
  const [search, toggle] = useState(false)
  const [filters, show] = useState(false)
  const [chosen, choose] = useState<Record<string, string>>({})
  const all = data.projects.filter((q) => q.status === status.toLowerCase())
  const groups = all.map((q) => ({
    "Budget health": health(q).name,
    Location: q.location,
    "Building type": q.buildingType,
    Client: q.clientName,
  }))
  const keys = ["Budget health", "Location", "Building type", "Client"] as const
  const items = all
    .filter(
      (q, i) =>
        [q.name, q.location, q.clientName].some((n) =>
          n?.toLowerCase().includes(query.trim().toLowerCase())
        ) && keys.every((k) => !chosen[k] || groups[i][k] === chosen[k])
    )
    .sort((x, y) => health(y).pct - health(x).pct)
  const needs = items.filter((q) => health(q).pct >= 80).length
  const count = Object.values(chosen).filter(Boolean).length
  return (
    <Dashboard
      header={
        <>
          <View style={p.row}>
            <Text style={[a.title, { flex: 1 }]}>Projects</Text>
            <Pressable
              style={p.circle}
              accessibilityLabel="Search projects"
              onPress={() => {
                toggle(!search)
                set("")
              }}
            >
              <HugeiconsIcon icon={SearchIcon} size={21} color={c.ink} />
            </Pressable>
            <Pressable
              accessibilityLabel="Filters"
              style={p.circle}
              onPress={() => show(true)}
            >
              <HugeiconsIcon
                icon={Filter}
                size={21}
                color={count ? c.green : c.ink}
              />
              {count > 0 && <Text style={p.small}>{count}</Text>}
            </Pressable>
            {data.canManageProjects && (
              <Pressable
                style={[p.pill, { backgroundColor: c.ink }]}
                onPress={() => router.push("/projects/new")}
              >
                <Text style={[a.label, { color: "white" }]}>＋ New</Text>
              </Pressable>
            )}
          </View>
          {search && (
            <Search
              value={query}
              onChange={set}
              placeholder="Project, client or location"
            />
          )}
          <View style={{ gap: 4 }}>
            <Text style={p.small}>
              Spent across {items.length} {status.toLowerCase()}{" "}
              {items.length === 1 ? "project" : "projects"}
            </Text>
            {Array.from(new Set(items.map((q) => q.currency))).map(
              (currency) => {
                const list = items.filter((q) => q.currency === currency)
                return (
                  <Text key={currency} style={p.num}>
                    {compact(list.reduce((s, q) => s + q.spent, 0))}
                    <Text style={p.unitCopy}>
                      {" "}
                      of {compact(list.reduce((s, q) => s + q.budget, 0))}{" "}
                      {currency}
                    </Text>
                  </Text>
                )
              }
            )}
            {needs > 0 && (
              <Text style={[p.small, { color: "#ac241c" }]}>
                ⓘ {needs} {needs === 1 ? "project needs" : "projects need"}{" "}
                attention
              </Text>
            )}
          </View>
          <Pills
            items={["Active", "Archived"]}
            value={status}
            change={(v) => {
              select(v)
              choose({})
            }}
          />
        </>
      }
    >
      {!items.length && (
        <Text style={a.copy}>
          {query || count
            ? "No matching projects. Try another search or clear filters."
            : `No ${status.toLowerCase()} projects yet.`}
        </Text>
      )}
      <View>
        {items.map((q) => (
          <ProjectCard key={q.id} project={q} />
        ))}
      </View>
      {filters && (
        <Sheet title="Filters" close={() => show(false)}>
          {keys.map((k) => {
            const options = Array.from(
              new Set(groups.map((g) => g[k]).filter((v): v is string => !!v))
            )
            return options.length ? (
              <View key={k} style={{ gap: 8 }}>
                <Text style={a.label}>{k}</Text>
                <Pills
                  items={["All", ...options]}
                  value={chosen[k] || "All"}
                  change={(v) =>
                    choose({ ...chosen, [k]: v === "All" ? "" : v })
                  }
                />
              </View>
            ) : null
          })}
          <Action label="Clear all" quiet onPress={() => choose({})} />
          <Action
            label={`Show projects (${items.length})`}
            onPress={() => show(false)}
          />
        </Sheet>
      )}
    </Dashboard>
  )
}
