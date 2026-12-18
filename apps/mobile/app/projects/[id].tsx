import { useLocalSearchParams } from "expo-router"
import { Text, View } from "react-native"
import { ExpenseList } from "@/components/expenses/expense-list"
import { Budget } from "@/components/projects/project"
import { Badge, Missing, Page, Section, s } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
import { day, money } from "@/lib/format"
export default function Project() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data } = useWorkspace()
  const project = data.projects.find((p) => p.id === id)
  if (!project) return <Missing />
  const records = data.expenses.filter((e) => e.projectId === id)
  return (
    <Page title={project.name}>
      <View style={s.row}>
        <Text style={s.body}>{project.location}</Text>
        <Badge status={project.status} />
      </View>
      <Text style={s.note}>
        {project.startDate ? day(project.startDate) : "Start not set"} –{" "}
        {project.endDate ? day(project.endDate) : "End not set"}
      </Text>
      <View style={s.card}>
        <Text style={s.heading}>
          {money(project.budget - project.spent, project.currency)} remaining
        </Text>
        <Budget {...project} />
      </View>
      <Section title="Recent expenses" />
      <ExpenseList items={records} />
    </Page>
  )
}
