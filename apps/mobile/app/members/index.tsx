import Add from "@hugeicons/core-free-icons/Add01Icon"
import { HugeiconsIcon } from "@hugeicons/react-native"
import { router } from "expo-router"
import { Pressable, Text, View } from "react-native"
import { amber, PersonRow } from "@/components/payroll/ui"
import { p } from "@/components/projects/project"
import { a, Screen } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import { Heading } from "@/components/shared/view-tabs"
import { useWorkspace } from "@/core/workspace/context"
import { label } from "@/lib/format"

export default function Members() {
  const { data } = useWorkspace()
  return (
    <Screen title="App members" back={() => router.back()}>
      <Text style={a.copy}>
        App members sign in and record work. Crew who only get paid don’t need
        an account.
      </Text>
      <View>
        <Heading title={`Members · ${data.members.length}`}>
          {data.canInvite && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Invite people"
              onPress={() => router.push("/members/invite")}
              style={[p.pill, { backgroundColor: c.ink, minHeight: 40 }]}
            >
              <HugeiconsIcon icon={Add} size={18} color="white" />
              <Text style={[a.label, { color: "white" }]}>Invite</Text>
            </Pressable>
          )}
        </Heading>
        {data.members.map((m, i) => (
          <PersonRow
            key={m.id}
            name={m.name}
            image={m.image}
            detail={label(m.role)}
            last={i === data.members.length - 1}
          />
        ))}
      </View>
      {data.invitations.length > 0 && (
        <View>
          <Heading title={`Invited · ${data.invitations.length}`} />
          {data.invitations.map((inv, i) => (
            <PersonRow
              key={inv.id}
              name={inv.email}
              avatar="@"
              detail={label(inv.role)}
              note="Pending"
              noteColor={amber}
              last={i === data.invitations.length - 1}
            />
          ))}
        </View>
      )}
    </Screen>
  )
}
