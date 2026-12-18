import type { MobileWorkspace } from "@workspace/api/schemas"
import { Text, View } from "react-native"
import { Badge, CardLink, colors, s } from "@/components/shared/ui"
import { money } from "@/lib/format"

export function Budget({
  spent,
  budget,
  currency,
}: {
  spent: number
  budget: number
  currency: string
}) {
  const pct = budget ? Math.round((100 * spent) / budget) : 0
  return (
    <View style={{ gap: 8 }}>
      <View style={s.row}>
        <Text style={s.note}>{money(spent, currency)} spent</Text>
        <Text style={s.body}>{pct}%</Text>
      </View>
      <View
        style={{ height: 7, borderRadius: 4, backgroundColor: colors.line }}
      >
        <View
          style={{
            height: 7,
            borderRadius: 4,
            width: `${Math.min(100, pct)}%`,
            backgroundColor: pct > 80 ? "#bd4834" : colors.green,
          }}
        />
      </View>
      <Text style={s.note}>Budget · {money(budget, currency)}</Text>
    </View>
  )
}
export function ProjectCard({
  project,
}: {
  project: MobileWorkspace["projects"][number]
}) {
  return (
    <CardLink href={`/projects/${project.id}`}>
      <View style={s.row}>
        <Text style={s.note}>{project.location}</Text>
        <Badge status={project.status} />
      </View>
      <Text style={s.heading}>{project.name}</Text>
      <Budget {...project} />
    </CardLink>
  )
}
