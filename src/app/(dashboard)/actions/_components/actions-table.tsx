"use client";

import { type Column, useTable } from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  SearchIcon,
  SlidersHorizontal,
} from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

import {
  type Action,
  actionHref,
  type ActionStatus,
  columns,
  STATUSES,
} from "./columns";
import { type ActionsTableFeatures, features } from "./data-table-features";

const SORT_STATES = {
  asc: { icon: ArrowUp, label: "ascending" },
  desc: { icon: ArrowDown, label: "descending" },
} as const;

function SortButton<TValue>({
  column,
  children,
}: {
  column: Column<ActionsTableFeatures, Action, TValue>;
  children: React.ReactNode;
}) {
  const sorted = column.getIsSorted();
  const Icon = sorted ? SORT_STATES[sorted].icon : ChevronsUpDown;

  return (
    <Button
      variant="ghost"
      size="xs"
      className="text-muted-foreground -ml-2 cursor-pointer text-[13px] transition-colors duration-150"
      onClick={() => column.toggleSorting(sorted === "asc")}
    >
      {children}
      <Icon
        strokeWidth={1.75}
        className={cn("size-3.5", !sorted && "opacity-50")}
      />
    </Button>
  );
}

export function ActionsTable({ data }: { data: Action[] }) {
  const router = useRouter();
  const table = useTable({
    features,
    data,
    columns,
    initialState: { sorting: [{ id: "startedAt", desc: true }] },
  });

  const nameColumn = table.getColumn("name");
  const statusColumn = table.getColumn("status");
  const status =
    (statusColumn?.getFilterValue() as ActionStatus | undefined) ?? "all";
  const statusFilters = [
    { value: "all", label: "All", count: data.length },
    ...Object.entries(STATUSES).map(([value, { label }]) => ({
      value,
      label,
      count: data.filter((action) => action.status === value).length,
    })),
  ];

  const { pageIndex, pageSize } = table.state.pagination;
  const total = table.getFilteredRowModel().rows.length;
  const rows = table.getRowModel().rows;
  const firstRow = pageIndex * pageSize + 1;
  const lastRow = Math.min(total, (pageIndex + 1) * pageSize);

  function openAction(event: React.MouseEvent<HTMLElement>, id: number) {
    const target = event.target as HTMLElement;
    if (
      target.closest("a, button, [role=menu]") ||
      window.getSelection()?.toString()
    ) {
      return;
    }
    if (event.metaKey || event.ctrlKey) {
      window.open(actionHref(id), "_blank");
      return;
    }
    router.push(actionHref(id));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 @3xl:flex-row @3xl:items-center @3xl:justify-between">
        <ToggleGroup
          type="single"
          size="sm"
          spacing={1}
          value={status}
          onValueChange={(value) =>
            value &&
            statusColumn?.setFilterValue(value === "all" ? undefined : value)
          }
          aria-label="Filter by status"
          className="-m-1 max-w-[calc(100%+0.5rem)] overflow-x-auto p-1"
        >
          {statusFilters.map(({ value, label, count }) => (
            <ToggleGroupItem
              key={value}
              value={value}
              className="text-muted-foreground hover:bg-muted/50 data-[state=on]:bg-muted data-[state=on]:text-foreground cursor-pointer px-2.5 text-[13px] transition-colors duration-150"
            >
              {label}
              <span className="text-muted-foreground tabular-nums">
                {count}
              </span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex items-center gap-2">
          <InputGroup className="h-8 flex-1 @3xl:w-56 @3xl:flex-none">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              placeholder="Search actions"
              aria-label="Search actions"
              value={(nameColumn?.getFilterValue() as string | undefined) ?? ""}
              onChange={(event) =>
                nameColumn?.setFilterValue(event.target.value)
              }
            />
          </InputGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="cursor-pointer">
                <SlidersHorizontal data-icon="inline-start" />
                Display
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuLabel>Columns</DropdownMenuLabel>
              {table
                .getAllColumns()
                .filter((column) => column.getCanHide())
                .map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    className="cursor-pointer"
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) => column.toggleVisibility(value)}
                    onSelect={(event) => event.preventDefault()}
                  >
                    {String(column.columnDef.header)}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="bg-card overflow-hidden rounded-xl border shadow-xs">
        <Table className="table-fixed">
          <TableHeader className="bg-muted/40">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-transparent">
                {headerGroup.headers.map((header) => {
                  const sorted = header.column.getIsSorted();

                  return (
                    <TableHead
                      key={header.id}
                      aria-sort={sorted ? SORT_STATES[sorted].label : undefined}
                      className={cn(
                        "text-muted-foreground h-10 px-3 text-[13px] first:pl-4 last:pr-4",
                        header.column.columnDef.meta?.className,
                      )}
                    >
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <SortButton column={header.column}>
                          <table.FlexRender header={header} />
                        </SortButton>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                className="has-[a:focus-visible]:bg-muted/50 cursor-pointer"
                onClick={(event) => openAction(event, row.original.id)}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    className={cn(
                      "h-12 px-3 py-0 first:pl-4 last:pr-4",
                      cell.column.columnDef.meta?.className,
                    )}
                  >
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!rows.length && (
          <div className="flex h-60 flex-col items-center justify-center gap-1 px-4 text-center">
            <p className="text-sm font-medium">No matching actions</p>
            <p className="text-muted-foreground text-[13px]">
              Try a different search or status.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3 cursor-pointer"
              onClick={() => table.resetColumnFilters()}
            >
              Clear filters
            </Button>
          </div>
        )}
      </div>

      <div className="text-muted-foreground flex items-center justify-between gap-3 text-[13px]">
        <p className="tabular-nums">
          {total
            ? `${firstRow}–${lastRow} of ${total} ${total === 1 ? "action" : "actions"}`
            : "No actions"}
        </p>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous page"
            className="cursor-pointer"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next page"
            className="cursor-pointer"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
