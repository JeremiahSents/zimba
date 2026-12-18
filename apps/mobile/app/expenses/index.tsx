import { useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { ExpenseList } from "@/components/expenses/expense-list"
import { Filters, Page } from "@/components/shared/ui"
import { useWorkspace } from "@/core/workspace/context"
export default function Expenses() {
  const {
    data: { expenses },
  } = useWorkspace()
  const params = useLocalSearchParams()
  const [status, setStatus] = useState(
    params.status === "outstanding" ? "outstanding" : "all"
  )
  return (
    <Page>
      <Filters
        items={[
          "all",
          "outstanding",
          ...new Set(expenses.map((e) => e.status)),
        ]}
        value={status}
        onChange={setStatus}
      />
      <ExpenseList
        items={expenses.filter(
          (item) =>
            status === "all" ||
            (status === "outstanding"
              ? item.paid < item.amount
              : item.status === status)
        )}
      />
    </Page>
  )
}
