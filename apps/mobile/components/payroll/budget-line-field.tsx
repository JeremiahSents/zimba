import { labourLine } from "@workspace/api/schemas"
import { useState } from "react"
import { Text, View } from "react-native"
import { Choice } from "@/components/expenses/fields"
import { LineSheet } from "@/components/projects/line-sheet"
import { type Project, p } from "@/components/projects/project"
import { a } from "@/components/shared/controls"
import { createBudgetLine } from "@/core/auth/client"
import { useWorkspace } from "@/core/workspace/context"

/** Chooses the budget line wages go to, or creates a Labour line on the spot. */
export function BudgetLineField({
  project,
  value,
  onChange,
}: {
  project: Project
  value: string
  onChange: (lineId: string) => void
}) {
  return (
    <View style={{ gap: 8 }}>
      {project.lines.length > 0 && (
        <Choice
          title="Budget line"
          items={project.lines}
          value={value}
          onChange={onChange}
        />
      )}
      {!labourLine(project.lines) && (
        <CreateLabourLine project={project} onCreated={onChange} />
      )}
    </View>
  )
}

export function CreateLabourLine({
  project,
  onCreated,
}: {
  project: Project
  onCreated?: (lineId: string) => void
}) {
  const { data, afterSave } = useWorkspace()
  const [open, show] = useState(false)
  if (!data.canManageProjects)
    return (
      <Text style={a.copy}>
        {project.name} has no Labour budget line. Ask an owner or site manager
        to add one.
      </Text>
    )
  return (
    <>
      <Text
        accessibilityRole="button"
        style={[p.link, { paddingVertical: 8 }]}
        onPress={() => show(true)}
      >
        ＋ Create Labour budget line
      </Text>
      {open && (
        <LineSheet
          suggested="Labour"
          total={project.budget}
          currency={project.currency}
          close={() => show(false)}
          save={async (line) => {
            const lineId = await createBudgetLine(data.slug, project.id, line)
            await afterSave()
            onCreated?.(lineId)
          }}
        />
      )}
    </>
  )
}
