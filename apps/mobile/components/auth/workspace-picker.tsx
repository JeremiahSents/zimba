import type { MobileWorkspaces } from "@workspace/api/schemas"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { Action, a, Screen } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { label } from "@/lib/format"

export function WorkspacePicker({
  account,
  error,
  open,
  refresh,
  logout,
  initial,
}: {
  account?: MobileWorkspaces
  error?: string
  open: (slug: string) => void
  refresh: () => void
  logout: () => void
  initial?: string
}) {
  const items = account?.workspaces ?? []
  const [slug, choose] = useState(initial)
  const selected = items.find((w) => w.slug === slug) ?? items[0]
  return (
    <Screen>
      <View style={{ paddingTop: 44, gap: 8 }}>
        <Text style={a.title}>
          {error
            ? "Workspace unavailable"
            : selected
              ? "Choose a workspace"
              : "No active workspaces"}
        </Text>
        {account && <Text style={a.copy}>Signed in as {account.email}</Text>}
        {error ? (
          <Text accessibilityRole="alert" style={a.error}>
            {error}
          </Text>
        ) : (
          !selected && (
            <Text style={a.copy}>
              If you requested access, check again after approval.
            </Text>
          )
        )}
      </View>
      <View style={{ marginTop: 16 }}>
        {items.map((w) => {
          const active = w === selected
          return (
            <Pressable
              key={w.slug}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => choose(w.slug)}
              style={[
                a.row,
                {
                  paddingVertical: 16,
                  borderBottomWidth: 1,
                  borderColor: c.line,
                },
              ]}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: active ? c.green : c.soft,
                }}
              >
                <Text style={[a.label, { color: active ? "white" : c.muted }]}>
                  {w.organizationName
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0])
                    .join("")
                    .toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[a.label, { fontSize: 15 }]}>
                  {w.organizationName}
                </Text>
                <Text style={[a.copy, { fontSize: 14 }]}>
                  {label(w.role)}
                  {w.viaGrant ? " · Temporary access" : ""}
                </Text>
              </View>
              {active && (
                <Text style={{ color: c.green, fontSize: 20 }}>✓</Text>
              )}
            </Pressable>
          )
        })}
      </View>
      <View style={a.footer}>
        <Action
          quiet={!!selected}
          label="Refresh workspaces"
          onPress={refresh}
        />
        <Action quiet label="Sign out" onPress={logout} />
        {selected && (
          <Action
            label={`Open ${selected.organizationName}`}
            onPress={() => open(selected.slug)}
          />
        )}
      </View>
    </Screen>
  )
}
