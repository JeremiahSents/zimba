import Filter from "@hugeicons/core-free-icons/FilterHorizontalIcon"
import SearchIcon from "@hugeicons/core-free-icons/Search01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router } from "expo-router"
import { useMemo, useState } from "react"
import { Pressable, Text, View } from "react-native"
import {
  compact,
  Dashboard,
  health,
  Pills,
  ProjectCard,
  p,
} from "@/components/projects/project"
import { Action, a } from "@/components/shared/controls"
import { colors as c, Search } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"

const keys = ["Budget health", "Location", "Building type", "Client"] as const

export default function Projects() {
  const { data } = useWorkspace()
  const [status, select] = useState("Active")
  const [query, set] = useState("")
  const [search, toggle] = useState(false)
  const [filters, show] = useState(false)
  const [chosen, choose] = useState<Record<string, string>>({})
  const all = useMemo(
    () =>
      data.projects
        .filter((q) => q.status === status.toLowerCase())
        .map((project) => {
          const { name, pct } = health(project)
          return {
            project,
            pct,
            groups: {
              "Budget health": name,
              Location: project.location,
              "Building type": project.buildingType,
              Client: project.clientName,
            },
          }
        }),
    [data.projects, status]
  )
  const options = useMemo(
    () =>
      keys
        .map((key) => ({
          key,
          values: Array.from(
            new Set(
              all.map((q) => q.groups[key]).filter((v): v is string => !!v)
            )
          ),
        }))
        .filter(({ values }) => values.length),
    [all]
  )
  const items = useMemo(() => {
    const text = query.trim().toLowerCase()
    return all
      .filter(
        ({ project, groups }) =>
          [project.name, project.location, project.clientName].some((n) =>
            n?.toLowerCase().includes(text)
          ) && keys.every((k) => !chosen[k] || groups[k] === chosen[k])
      )
      .sort((x, y) => y.pct - x.pct)
  }, [all, query, chosen])
  const totals = useMemo(() => {
    const sums = new Map<string, { spent: number; budget: number }>()
    for (const { project } of items) {
      const sum = sums.get(project.currency) ?? { spent: 0, budget: 0 }
      sums.set(project.currency, {
        spent: sum.spent + project.spent,
        budget: sum.budget + project.budget,
      })
    }
    return Array.from(sums)
  }, [items])
  const needs = items.filter((q) => q.pct >= 80).length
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
              accessibilityRole="button"
              accessibilityLabel={count ? `Filters, ${count} on` : "Filters"}
              accessibilityState={{ expanded: filters }}
              style={p.circle}
              onPress={() => show(!filters)}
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
            {totals.map(([currency, { spent, budget }]) => (
              <Text key={currency} style={p.num}>
                {compact(spent)}
                <Text style={p.unitCopy}>
                  {" "}
                  of {compact(budget)} {currency}
                </Text>
              </Text>
            ))}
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
      {filters && (
        <View
          style={{
            gap: 14,
            paddingBottom: 10,
            borderBottomWidth: 1,
            borderColor: c.line,
          }}
        >
          {options.map(({ key, values }) => (
            <View key={key} style={{ gap: 8 }}>
              <Text style={a.label}>{key}</Text>
              <Pills
                items={["All", ...values]}
                value={chosen[key] || "All"}
                change={(v) =>
                  choose({ ...chosen, [key]: v === "All" ? "" : v })
                }
              />
            </View>
          ))}
          <Action
            label="Clear all"
            quiet
            disabled={!count}
            onPress={() => choose({})}
          />
        </View>
      )}
      {!items.length && (
        <Text style={a.copy}>
          {query || count
            ? "No matching projects. Try another search or clear filters."
            : `No ${status.toLowerCase()} projects yet.`}
        </Text>
      )}
      <View>
        {items.map(({ project }) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </View>
    </Dashboard>
  )
}
