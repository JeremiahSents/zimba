import { router } from "expo-router"
import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { useSubmission } from "@/components/expenses/fields"
import { PersonRow } from "@/components/payroll/ui"
import { p } from "@/components/projects/project"
import { Action, a, Field, Screen } from "@/components/shared/controls"
import { colors as c, Missing } from "@/components/shared/ui"
import { inviteMember } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"
import { label } from "@/lib/format"

const roles = [
  ["owner", "Owner", "Everything, including billing and members"],
  [
    "accountant",
    "Accountant",
    "Expenses, payments, payroll and reports on all projects",
  ],
  [
    "site_manager",
    "Site manager",
    "Daily expenses and crew days; can't mark payroll paid",
  ],
  ["viewer", "Viewer", "Sees projects and spending; can't change anything"],
] as const

export default function Invite() {
  const { data, afterSave } = useWorkspace()
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<string>("site_manager")
  const { run, busy, error } = useSubmission()
  if (!data.canInvite) return <Missing />
  const options = roles.filter(
    ([key]) => key !== "owner" || data.role === "owner"
  )
  const valid = /^\S+@\S+\.\S+$/.test(email.trim())
  return (
    <Screen title="Invite to Zimba" back={() => !busy && router.back()}>
      <View style={{ gap: 14 }}>
        <Text style={a.copy}>
          App members sign in and record work. Crew who only get paid don’t need
          an account.
        </Text>
        <View style={{ gap: 6 }}>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="name@company.co.ug"
          />
          <Text style={p.small}>They can join with Google or a password.</Text>
        </View>
        <Text style={a.label}>Role</Text>
        {options.map(([key, name, text]) => {
          const selected = key === role
          return (
            <Pressable
              key={key}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setRole(key)}
              style={[
                p.row,
                {
                  gap: 12,
                  padding: 14,
                  borderRadius: 14,
                  borderWidth: selected ? 2 : 1,
                  borderColor: selected ? c.green : c.line,
                  backgroundColor: selected ? c.mint : "white",
                },
              ]}
            >
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  borderWidth: selected ? 6 : 1.5,
                  borderColor: selected ? c.green : c.line,
                }}
              />
              <View style={{ flex: 1 }}>
                <Text style={a.label}>{name}</Text>
                <Text style={p.small}>{text}</Text>
              </View>
            </Pressable>
          )
        })}
        <Text style={[p.title, { fontSize: 19, marginTop: 8 }]}>
          Members · {data.members.length}
        </Text>
        {data.members.map((m, i) => (
          <PersonRow
            key={m.id}
            name={m.name}
            detail={label(m.role)}
            last={i === data.members.length - 1}
          />
        ))}
        {error ? <Text style={a.error}>{error}</Text> : null}
      </View>
      <View style={a.footer}>
        <Action
          label={busy ? "Sending…" : "Send invite"}
          disabled={busy || !valid}
          onPress={() =>
            run(async () => {
              await inviteMember(data.slug, { email: email.trim(), role })
              await afterSave()
              router.back()
            })
          }
        />
      </View>
    </Screen>
  )
}
