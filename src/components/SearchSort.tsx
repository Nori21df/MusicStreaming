"use client";

import { Search, ArrowUpDown } from "lucide-react";
import type { SortOrder } from "@/types";
import type { SortField } from "@/lib/config";

interface Props {
  query: string;
  onQueryChange: (value: string) => void;
  sort: SortField;
  onSortChange: (value: SortField) => void;
  order: SortOrder;
  onOrderChange: (value: SortOrder) => void;
  limit: number;
  onLimitChange: (value: number) => void;
}

const SORT_OPTIONS: { value: SortField; label: string }[] = [
  { value: "createdAt", label: "Date added" },
  { value: "displayName", label: "Name" },
  { value: "duration", label: "Duration" },
  { value: "size", label: "Size" },
];

const PAGE_SIZES = [10, 20, 50, 100];

export function SearchSort({
  query,
  onQueryChange,
  sort,
  onSortChange,
  order,
  onOrderChange,
  limit,
  onLimitChange,
}: Props) {
  const selectClass =
    "rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-1 focus:ring-brand dark:border-neutral-700 dark:bg-neutral-900";

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search
          size={18}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
        />
        <input
          type="search"
          inputMode="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search your library…"
          aria-label="Search tracks"
          className="w-full rounded-lg border border-neutral-300 bg-white py-2 pl-10 pr-3 text-sm outline-none transition focus:border-brand focus:ring-1 focus:ring-brand dark:border-neutral-700 dark:bg-neutral-900"
        />
      </div>

      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor="sort">
          Sort by
        </label>
        <select
          id="sort"
          value={sort}
          onChange={(e) => onSortChange(e.target.value as SortField)}
          className={selectClass}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => onOrderChange(order === "asc" ? "desc" : "asc")}
          aria-label={`Sort ${order === "asc" ? "ascending" : "descending"}`}
          title={order === "asc" ? "Ascending" : "Descending"}
          className="inline-flex h-10 items-center gap-1 rounded-lg border border-neutral-300 px-3 text-sm transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          <ArrowUpDown size={16} />
          <span className="hidden sm:inline">{order === "asc" ? "Asc" : "Desc"}</span>
        </button>

        <label className="sr-only" htmlFor="limit">
          Items per page
        </label>
        <select
          id="limit"
          value={limit}
          onChange={(e) => onLimitChange(Number(e.target.value))}
          className={selectClass}
        >
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {n} / page
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
