import { Link } from "expo-router"
import { Text, View } from "react-native"
import { ExpenseList } from "@/components/expenses/expense-list"
import { Budget, ProjectCard } from "@/components/projects/project"
import { colors, Page, Section, s } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"

import { money } from "@/lib/format"

export default function Home() {
  const {
    data: { projects, expenses },
  } = useWorkspace()
  const outstanding = expenses.filter((e) => e.paid < e.amount).length
  const currencies = Array.from(new Set(projects.map((p) => p.currency)))
  return (
    <Page title="Home" tab>
      {!projects.length && <Text style={s.note}>No active projects yet.</Text>}
      {currencies.map((currency) => {
        const group = projects.filter((p) => p.currency === currency)
        const totalBudget = group.reduce((sum, p) => sum + p.budget, 0)
        const totalSpent = group.reduce((sum, p) => sum + p.spent, 0)
        return (
          <View
            key={currency}
            style={[
              s.card,
              { backgroundColor: colors.soft, borderWidth: 0, gap: 14 },
            ]}
          >
            <Text style={s.note}>
              Remaining budget · {group.length} projects
            </Text>
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={[s.title, { color: colors.green }]}
            >
              {money(totalBudget - totalSpent, currency)}
            </Text>
            <Budget
              spent={totalSpent}
              budget={totalBudget}
              currency={currency}
            />
          </View>
        )
      })}
      <Link href="/expenses?status=outstanding" style={s.link}>
        {outstanding} outstanding {outstanding === 1 ? "expense" : "expenses"} →
      </Link>
      <Section title="Active projects" href="/projects" />
      {projects
        .filter((item) => item.status === "active")
        .map((item) => (
          <ProjectCard key={item.id} project={item} />
        ))}
      <Section title="Recent expenses" href="/expenses" />
      <ExpenseList items={expenses.slice(0, 3)} />
    </Page>
  )
}
