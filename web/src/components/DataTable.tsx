// Spec-driven data table built on TanStack Table. Column behavior (sorting,
// per-column filtering, badge rendering, inline edit) is declared via
// ColumnSpec[]; this component derives the TanStack column defs from them and
// adds a sticky header, client pagination, a row-actions menu, and empty/
// loading states.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { FieldBadge } from "../badges.tsx";
import { humanize } from "../enums.ts";
import type { ColumnSpec } from "../types.ts";
import { InlineEditCell } from "./InlineEditCell.tsx";

const ALL = "__all__";

interface Props {
  rows: any[];
  columns: ColumnSpec[];
  loading?: boolean;
  onEdit: (row: any) => void;
  onDelete: (row: any) => void;
  /** Persist a single inline-edited cell. */
  onInlineSave?: (row: any, field: string, value: string) => void;
  /** When set, enables row checkboxes + a "delete selected" toolbar. */
  onBulkDelete?: (rows: any[]) => void;
  /** Link wrapper for the first column. */
  linkTo?: (row: any) => string;
  emptyState?: React.ReactNode;
}

function cellValue(spec: ColumnSpec, row: any): unknown {
  if (spec.accessor) return spec.accessor(row);
  return row[spec.key];
}

export function DataTable({
  rows,
  columns,
  loading,
  onEdit,
  onDelete,
  onInlineSave,
  onBulkDelete,
  linkTo,
  emptyState,
}: Props) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const selectable = !!onBulkDelete;

  const tableColumns = useMemo<ColumnDef<any>[]>(() => {
    const defs: ColumnDef<any>[] = columns.map((spec, i) => ({
      id: spec.key,
      accessorFn: (row) => cellValue(spec, row),
      enableSorting: !!spec.sortable,
      enableColumnFilter: !!spec.filter,
      filterFn:
        spec.filter && typeof spec.filter === "object" ? "equals" : "includesString",
      header: ({ column }) => {
        if (!spec.sortable) return spec.label;
        const dir = column.getIsSorted();
        return (
          <button
            type="button"
            onClick={() => column.toggleSorting(dir === "asc")}
            className="-ml-1 inline-flex items-center gap-1 rounded px-1 hover:text-foreground"
          >
            {spec.label}
            {dir === "asc" ? (
              <ArrowUp className="size-3.5" />
            ) : dir === "desc" ? (
              <ArrowDown className="size-3.5" />
            ) : (
              <ChevronsUpDown className="size-3.5 opacity-50" />
            )}
          </button>
        );
      },
      cell: ({ row }) => {
        const data = row.original;
        const raw = cellValue(spec, data);
        const str = raw === null || raw === undefined ? "" : String(raw);

        const display: React.ReactNode = spec.badge ? (
          <FieldBadge kind={spec.badge} value={str} />
        ) : spec.render ? (
          spec.render(data)
        ) : str === "" ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          str
        );

        if (spec.editable && onInlineSave) {
          const field = spec.editable.field ?? spec.key;
          return (
            <InlineEditCell
              value={str}
              editable={spec.editable}
              display={display}
              onSave={(next) => onInlineSave(data, field, next)}
            />
          );
        }

        if (i === 0 && linkTo) {
          return (
            <Link
              to={linkTo(data)}
              className="font-medium text-primary hover:underline"
            >
              {display}
            </Link>
          );
        }
        return display;
      },
    }));

    if (selectable) {
      defs.unshift({
        id: "__select",
        enableSorting: false,
        header: ({ table }) => (
          <Checkbox
            checked={
              table.getIsAllPageRowsSelected()
                ? true
                : table.getIsSomePageRowsSelected()
                  ? "indeterminate"
                  : false
            }
            onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
            aria-label="Select all rows on this page"
          />
        ),
        cell: ({ row }) => (
          <div onClick={(e) => e.stopPropagation()}>
            <Checkbox
              checked={row.getIsSelected()}
              onCheckedChange={(v) => row.toggleSelected(!!v)}
              aria-label="Select row"
            />
          </div>
        ),
      });
    }

    defs.push({
      id: "__actions",
      header: "",
      enableSorting: false,
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground"
            >
              <MoreHorizontal className="size-4" />
              <span className="sr-only">Actions</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit(row.original)}>
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onDelete(row.original)}
            >
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    });
    return defs;
  }, [columns, linkTo, onEdit, onDelete, onInlineSave, selectable]);

  const table = useReactTable({
    data: rows,
    columns: tableColumns,
    state: { sorting, columnFilters, rowSelection },
    enableRowSelection: selectable,
    getRowId: (row) => row.id,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 25 } },
  });

  // Drop selections whose rows no longer exist (e.g. after a bulk delete
  // refetch) so the toolbar count can't reference stale ids.
  useEffect(() => {
    if (!selectable) return;
    const ids = new Set(rows.map((r) => r.id));
    setRowSelection((prev) => {
      const next: RowSelectionState = {};
      let changed = false;
      for (const key of Object.keys(prev)) {
        if (ids.has(key)) next[key] = prev[key];
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [rows, selectable]);

  const selectedRows = selectable
    ? table.getSelectedRowModel().rows.map((r) => r.original)
    : [];

  const filterable = columns.filter((c) => c.filter);
  const hasFilters = filterable.length > 0;

  if (loading) {
    return (
      <div className="space-y-2 rounded-lg border bg-card p-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    );
  }

  if (!rows.length) {
    return <>{emptyState ?? <p className="text-muted-foreground">No records yet.</p>}</>;
  }

  const totalRows = table.getFilteredRowModel().rows.length;
  const showPager = totalRows > table.getState().pagination.pageSize;

  return (
    <div className="space-y-3">
      {selectable && selectedRows.length > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 px-3 py-2">
          <span className="text-sm text-muted-foreground">
            {selectedRows.length} selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => table.resetRowSelection()}
            >
              Clear
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => onBulkDelete!(selectedRows)}
            >
              <Trash2 className="size-4" />
              Delete selected
            </Button>
          </div>
        </div>
      )}

      {hasFilters && (
        <div className="flex flex-wrap items-end gap-3">
          {filterable.map((spec) => {
            const col = table.getColumn(spec.key);
            if (!col) return null;
            const current = (col.getFilterValue() as string) ?? "";
            return (
              <div key={spec.key} className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">{spec.label}</span>
                {typeof spec.filter === "object" ? (
                  <Select
                    value={current === "" ? ALL : current}
                    onValueChange={(v) =>
                      col.setFilterValue(v === ALL ? undefined : v)
                    }
                  >
                    <SelectTrigger size="sm" className="w-44">
                      <SelectValue placeholder="All" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>All</SelectItem>
                      {spec.filter.select.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={current}
                    placeholder={`Filter ${spec.label.toLowerCase()}…`}
                    className="h-8 w-44"
                    onChange={(e) => col.setFilterValue(e.target.value || undefined)}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="overflow-hidden rounded-lg border bg-card">
        <div className="max-h-[calc(100vh-18rem)] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-muted/95 backdrop-blur">
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id} className="hover:bg-transparent">
                  {hg.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id}>
                    {row.getVisibleCells().map((cell) => {
                      const spec = columns.find((c) => c.key === cell.column.id);
                      return (
                        <TableCell
                          key={cell.id}
                          className={cn("align-middle", spec?.className)}
                        >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext(),
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={tableColumns.length}
                    className="h-24 text-center text-muted-foreground"
                  >
                    No rows match the current filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {showPager && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {totalRows} {totalRows === 1 ? "row" : "rows"}
            {columnFilters.length ? " (filtered)" : ""}
          </span>
          <div className="flex items-center gap-2">
            <span>
              Page {table.getState().pagination.pageIndex + 1} of{" "}
              {table.getPageCount()}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Helper for pages: turn a raw enum value list into a select filter spec. */
export function selectFilter(values: readonly string[]) {
  return { select: values.map((v) => ({ value: v, label: humanize(v) })) } as const;
}
