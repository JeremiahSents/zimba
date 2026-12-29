"use client"

import { Select as SelectPrimitive } from "@base-ui/react/select"
import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowUp01Icon,
  Search01Icon,
  Sorting05Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  type ColumnDef,
  type ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type PaginationState,
  type Row,
  type RowData,
  type SortingState,
  type Table as TanstackTable,
  useReactTable,
} from "@tanstack/react-table"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Select,
  SelectContent,
  SelectItem,
} from "@workspace/ui/components/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { pageItems } from "@workspace/ui/lib/page-items"
import { cn } from "@workspace/ui/lib/utils"
import { type ReactNode, useEffect, useState } from "react"

declare module "@tanstack/react-table" {
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Horizontal alignment applied to both the header and its cells. */
    align?: "left" | "right" | "center"
    headerClassName?: string
    cellClassName?: string
    /**
     * The column that gives way when space is short: its text ends in "…" and
     * the full value shows on hover. Every other column keeps to one line.
     */
    truncate?: boolean
  }
}

const alignClassName = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
} as const

const ALL = "all"

/** Search, filters, sorting and paging for a `DataTable`. */
export function useDataTable<TData>({
  data,
  columns,
  pageSize = 10,
  initialSorting = [],
}: {
  data: TData[]
  columns: ColumnDef<TData>[]
  pageSize?: number
  initialSorting?: SortingState
}) {
  const [globalFilter, setGlobalFilter] = useState("")
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [sorting, setSorting] = useState(initialSorting)
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize,
  })
  const toFirstPage = () =>
    setPagination((current) => ({ ...current, pageIndex: 0 }))

  const table = useReactTable({
    data,
    columns,
    // Column filters are only set by the filter menus, which pick exact values.
    defaultColumn: { filterFn: "equals" },
    state: { globalFilter, columnFilters, sorting, pagination },
    onGlobalFilterChange: (value) => {
      setGlobalFilter(value)
      toFirstPage()
    },
    onColumnFiltersChange: (value) => {
      setColumnFilters(value)
      toFirstPage()
    },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    // By default a column is searchable only if its first row holds text, so
    // one empty value would hide the whole column from search.
    getColumnCanGlobalFilter: () => true,
    // Refreshed data should not throw the reader back to the first page.
    autoResetPageIndex: false,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  // Deleting the last row of the last page would otherwise leave it empty.
  const lastPage = Math.max(table.getPageCount() - 1, 0)
  useEffect(() => {
    setPagination((current) =>
      current.pageIndex > lastPage
        ? { ...current, pageIndex: lastPage }
        : current
    )
  }, [lastPage])

  return table
}

export type DataTableFilter = {
  columnId: string
  /** Shown while nothing is chosen, such as "All projects". */
  allLabel: string
  /** Defaults to the distinct values in the column. */
  options?: ReadonlyArray<{ value: string; label: string }>
  formatOption?: (value: string) => string
}

/** Pair with `filterFn: withinDays` on the date column. */
export function timeFilter(columnId: string): DataTableFilter {
  return {
    columnId,
    allLabel: "Any time",
    options: [
      { value: "7", label: "Last 7 days" },
      { value: "30", label: "Last 30 days" },
      { value: "90", label: "Last 90 days" },
    ],
  }
}

export function withinDays<TData>(
  row: Row<TData>,
  columnId: string,
  days: string
) {
  const time = new Date(row.getValue<string | Date>(columnId)).getTime()
  return time >= Date.now() - Number(days) * 24 * 60 * 60 * 1000
}

export type DataTableProps<TData> = {
  /** From `useDataTable`. */
  table: TanstackTable<TData>
  /** Heading above the card. */
  title?: ReactNode
  /** A link or button at the right of the heading. */
  action?: ReactNode
  searchPlaceholder: string
  filters?: readonly DataTableFilter[]
  emptyMessage?: string
  /**
   * Renders one card per row below `md`. When omitted the table itself is shown
   * at every width and scrolls horizontally instead.
   */
  renderMobileRow?: (row: Row<TData>) => ReactNode
  /** Makes rows clickable, with matching keyboard activation. */
  onRowClick?: (row: Row<TData>) => void
  /**
   * Leaves out the card, for a table inside one that is already there. The
   * action then sits beside the filters.
   */
  embedded?: boolean
  className?: string
}

export function DataTable<TData>({
  table,
  title,
  action,
  searchPlaceholder,
  filters = [],
  emptyMessage = "No results found.",
  renderMobileRow,
  onRowClick,
  embedded = false,
  className,
}: DataTableProps<TData>) {
  const rows = table.getRowModel().rows
  const { pageIndex, pageSize } = table.getState().pagination
  const { globalFilter, columnFilters } = table.getState()
  const empty =
    globalFilter || columnFilters.length > 0
      ? "Nothing matches your search or filters."
      : emptyMessage

  // Below `md` the mobile cards carry their own borders, so the card shell and
  // its padding are dropped there to avoid nesting one card inside another.
  const cards = Boolean(renderMobileRow)

  return (
    <section className={cn("flex min-w-0 flex-col gap-3", className)}>
      {!embedded && (title || action) ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {title ? (
            <h2 className="font-heading font-medium text-foreground text-sm leading-6">
              {title}
            </h2>
          ) : null}
          {action}
        </div>
      ) : null}

      <div
        className={
          embedded
            ? undefined
            : cards
              ? "md:overflow-hidden md:rounded-xl md:bg-card md:shadow-xs md:ring-1 md:ring-border"
              : "overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-border"
        }
      >
        <div
          className={cn(
            "flex flex-wrap items-center gap-2",
            cards
              ? "pb-3 md:border-border/60 md:border-b md:p-3"
              : "border-border/60 border-b p-3"
          )}
        >
          <div className="relative min-w-56 flex-1 max-md:basis-full">
            <HugeiconsIcon
              icon={Search01Icon}
              strokeWidth={1.5}
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={globalFilter}
              onChange={(event) => table.setGlobalFilter(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="pl-9"
            />
          </div>
          {filters.map((filter) => (
            <FilterMenu key={filter.columnId} table={table} filter={filter} />
          ))}
          {embedded ? action : null}
        </div>

        {renderMobileRow ? (
          <div className="space-y-3 md:hidden">
            {rows.length > 0 ? (
              rows.map((row) => <div key={row.id}>{renderMobileRow(row)}</div>)
            ) : (
              <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground text-sm">
                {empty}
              </div>
            )}
          </div>
        ) : null}

        <div className={cards ? "hidden md:block" : undefined}>
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="hover:bg-transparent">
                  <TableHead className="h-10 w-12">#</TableHead>
                  {headerGroup.headers.map((header) => (
                    <HeaderCell key={header.id} header={header} />
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {rows.length > 0 ? (
                rows.map((row, position) => (
                  <TableRow
                    key={row.id}
                    className={
                      onRowClick
                        ? "cursor-pointer outline-none focus-visible:bg-muted/60"
                        : undefined
                    }
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (event) => {
                            // Keys pressed on a control inside the row are its own.
                            if (event.target !== event.currentTarget) return
                            if (event.key !== "Enter" && event.key !== " ")
                              return
                            event.preventDefault()
                            onRowClick(row)
                          }
                        : undefined
                    }
                  >
                    <TableCell className="h-14 w-12 text-muted-foreground tabular-nums">
                      {pageIndex * pageSize + position + 1}
                    </TableCell>
                    {row.getVisibleCells().map((cell) => {
                      const meta = cell.column.columnDef.meta
                      return (
                        <TableCell
                          key={cell.id}
                          title={
                            meta?.truncate
                              ? (cell.getValue<string | null>() ?? undefined)
                              : undefined
                          }
                          className={cn(
                            "h-14 whitespace-nowrap",
                            meta?.truncate && "w-1/3 min-w-44 max-w-0 truncate",
                            alignClassName[meta?.align ?? "left"],
                            meta?.cellClassName
                          )}
                        >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </TableCell>
                      )
                    })}
                  </TableRow>
                ))
              ) : (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={table.getAllLeafColumns().length + 1}
                    className="h-28 text-center text-muted-foreground"
                  >
                    {empty}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {rows.length > 0 ? (
          <Pagination
            table={table}
            className={
              cards
                ? "pt-4 md:border-border/60 md:border-t md:px-4 md:py-3"
                : "border-border/60 border-t px-4 py-3"
            }
          />
        ) : null}
      </div>
    </section>
  )
}

function HeaderCell<TData>({
  header,
}: {
  header: ReturnType<
    TanstackTable<TData>["getHeaderGroups"]
  >[number]["headers"][number]
}) {
  const { column } = header
  const meta = column.columnDef.meta
  const align = meta?.align ?? "left"
  const sorted = column.getIsSorted()
  const label = flexRender(column.columnDef.header, header.getContext())

  return (
    <TableHead
      aria-sort={
        sorted === "asc"
          ? "ascending"
          : sorted === "desc"
            ? "descending"
            : undefined
      }
      className={cn(
        "h-10 whitespace-nowrap",
        alignClassName[align],
        meta?.headerClassName
      )}
    >
      {column.getCanSort() ? (
        <button
          type="button"
          onClick={column.getToggleSortingHandler()}
          data-sorted={Boolean(sorted)}
          className={cn(
            "group/sort -mx-1 inline-flex items-center gap-1.5 rounded px-1 py-0.5 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 data-[sorted=true]:text-foreground",
            align === "right" && "flex-row-reverse"
          )}
        >
          {label}
          <HugeiconsIcon
            icon={
              sorted === "asc"
                ? ArrowUp01Icon
                : sorted === "desc"
                  ? ArrowDown01Icon
                  : Sorting05Icon
            }
            strokeWidth={1.8}
            className="size-3.5 opacity-0 transition-opacity group-hover/sort:opacity-60 group-focus-visible/sort:opacity-60 group-data-[sorted=true]/sort:opacity-100"
          />
        </button>
      ) : (
        label
      )}
    </TableHead>
  )
}

function FilterMenu<TData>({
  table,
  filter,
}: {
  table: TanstackTable<TData>
  filter: DataTableFilter
}) {
  const column = table.getColumn(filter.columnId)
  const options =
    filter.options ??
    [
      ...new Set(
        table
          .getPreFilteredRowModel()
          .rows.map((row) => row.getValue<string | null>(filter.columnId))
      ),
    ]
      .filter((value): value is string => Boolean(value))
      .map((value) => ({ value, label: filter.formatOption?.(value) ?? value }))
      .sort((a, b) => a.label.localeCompare(b.label))
  const value = (column?.getFilterValue() as string | undefined) ?? ALL

  // One value is no choice at all, unless it is the one already chosen.
  if (options.length < 2 && value === ALL) return null

  return (
    <Select
      value={value}
      onValueChange={(next) =>
        column?.setFilterValue(next === ALL ? undefined : next)
      }
    >
      <SelectPrimitive.Trigger
        aria-label={filter.allLabel}
        render={
          <Button variant="outline" className="max-w-52 rounded-full px-3.5" />
        }
      >
        <span className="truncate">
          {options.find((option) => option.value === value)?.label ??
            filter.allLabel}
        </span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          strokeWidth={1.8}
          className="size-3.5 text-muted-foreground"
        />
      </SelectPrimitive.Trigger>
      <SelectContent align="end" alignItemWithTrigger={false}>
        <SelectItem value={ALL}>{filter.allLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function Pagination<TData>({
  table,
  className,
}: {
  table: TanstackTable<TData>
  className?: string
}) {
  const { pageIndex, pageSize } = table.getState().pagination
  const pageCount = table.getPageCount()
  const total = table.getFilteredRowModel().rows.length
  const first = pageIndex * pageSize + 1
  const last = Math.min(first + pageSize - 1, total)

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3",
        className
      )}
    >
      <p className="text-muted-foreground text-xs tabular-nums">
        Showing {first} to {last} of {total}
      </p>
      {pageCount > 1 ? (
        <nav aria-label="Table pages" className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            aria-label="Previous page"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={1.5} />
            <span className="max-sm:hidden">Previous</span>
          </Button>
          {pageItems(pageIndex + 1, pageCount).map((item) =>
            typeof item === "string" ? (
              <span
                key={item}
                className="px-1 text-muted-foreground text-xs"
                aria-hidden
              >
                …
              </span>
            ) : (
              <Button
                key={item}
                variant={item === pageIndex + 1 ? "secondary" : "ghost"}
                size="sm"
                className="min-w-8 rounded-full px-2 tabular-nums"
                aria-label={`Page ${item}`}
                aria-current={item === pageIndex + 1 ? "page" : undefined}
                onClick={() => table.setPageIndex(item - 1)}
              >
                {item}
              </Button>
            )
          )}
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            aria-label="Next page"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            <span className="max-sm:hidden">Next</span>
            <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={1.5} />
          </Button>
        </nav>
      ) : null}
    </div>
  )
}
