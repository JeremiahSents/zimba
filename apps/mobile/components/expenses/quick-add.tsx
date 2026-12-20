import Camera from "@hugeicons/core-free-icons/Camera01Icon"
import Folder from "@hugeicons/core-free-icons/Folder01Icon"
import Invoice from "@hugeicons/core-free-icons/Invoice01Icon"
import Money from "@hugeicons/core-free-icons/MoneyBag02Icon"
import Shop from "@hugeicons/core-free-icons/Store01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router } from "expo-router"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { p, Sheet } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
import { money } from "@/lib/format"
import { receiptName } from "@/lib/ledger"

export function QuickAdd({ close }: { close: () => void }) {
  const { data, lastProject, selectProject } = useWorkspace()
  const [picker, show] = useState(false)
  const projects = data.projects.filter((q) => q.status === "active")
  const project = projects.find((q) => q.id === lastProject) ?? projects[0]
  const id = encodeURIComponent(project?.id ?? "")
  const recent = data.expenses
    .filter(
      (e) =>
        project &&
        e.projectId === project.id &&
        e.source === "expense" &&
        e.items.every((i) => i.lineId === e.items[0].lineId)
    )
    .slice(0, 2)
  const actions = [
    [
      "Quick expense",
      "Amount, line and supplier in seconds",
      Money,
      `/expenses/quick?project=${id}`,
    ],
    [
      "Expense",
      "Materials, transport, hire",
      Invoice,
      `/expenses/new?project=${id}`,
    ],
    [
      "Record a payment",
      "Mark a receipt or bill paid",
      Money,
      "/expenses?status=outstanding",
    ],
    [
      "New supplier",
      "Hardware shop or service provider",
      Shop,
      "/suppliers/new",
    ],
    ["New project", "Set up a project and budget", Folder, "/projects/new"],
  ] as const
  function go(url: string) {
    close()
    router.push(url)
  }
  return (
    <Sheet
      title={picker ? "Choose project" : "What are you adding?"}
      close={close}
    >
      {picker ? (
        projects.map((q) => (
          <Text
            style={p.link}
            key={q.id}
            onPress={() => {
              selectProject(q.id)
              show(false)
            }}
          >
            {q.name}
          </Text>
        ))
      ) : (
        <>
          {project && (
            <Pressable
              onPress={() => show(true)}
              style={[
                p.pill,
                { alignSelf: "flex-start", backgroundColor: c.soft },
              ]}
            >
              <Text style={a.label}>{project.name} ⌄</Text>
            </Pressable>
          )}
          <Pressable
            style={[
              a.row,
              { backgroundColor: c.green, borderRadius: 18, padding: 16 },
            ]}
            onPress={() => go(`/expenses/new?camera=1&project=${id}`)}
          >
            <View style={[p.circle, { backgroundColor: "#ffffff22" }]}>
              <HugeiconsIcon icon={Camera} size={22} color="white" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[a.label, { color: "white", fontSize: 18 }]}>
                Snap a receipt
              </Text>
              <Text style={[p.small, { color: "white" }]}>
                Photo first, fill the details after
              </Text>
            </View>
            <Text style={{ color: "white", fontSize: 20 }}>→</Text>
          </Pressable>
          {actions.map(([title, sub, icon, url]) =>
            url === "/projects/new" && !data.canManageProjects ? null : (
              <Pressable
                key={title}
                style={[a.row, { paddingVertical: 3 }]}
                onPress={() => go(url)}
              >
                <View
                  style={[
                    p.circle,
                    { borderRadius: 12, width: 44, height: 44 },
                  ]}
                >
                  <HugeiconsIcon icon={icon} size={21} color={c.ink} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={a.label}>{title}</Text>
                  <Text style={p.small}>{sub}</Text>
                </View>
                <Text style={a.copy}>›</Text>
              </Pressable>
            )
          )}
          {!!recent.length && (
            <>
              <Text style={p.small}>REPEAT A RECENT ENTRY</Text>
              <View style={p.row}>
                {recent.map((e) => (
                  <Pressable
                    key={e.id}
                    style={{
                      flex: 1,
                      padding: 12,
                      borderRadius: 14,
                      backgroundColor: c.soft,
                      gap: 5,
                    }}
                    onPress={() =>
                      go(`/expenses/new?repeat=${encodeURIComponent(e.id)}`)
                    }
                  >
                    <Text numberOfLines={1} style={a.label}>
                      {receiptName(e)}
                    </Text>
                    <Text numberOfLines={1} style={p.small}>
                      {e.supplier}
                    </Text>
                    <Text style={a.label}>{money(e.amount, e.currency)}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </>
      )}
    </Sheet>
  )
}
