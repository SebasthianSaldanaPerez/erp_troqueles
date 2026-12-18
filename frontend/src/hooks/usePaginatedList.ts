import { useEffect, useState } from "react";

import { getListPage, type PageResponse } from "../api/paginatedListsApi";

export const DEFAULT_PAGE_SIZE = 25;

export function usePaginatedList<T, F extends Record<string, string>>(
  path: string,
  initialFilters: F,
  validate?: (filters: F) => string | null,
) {
  const [filters, setFilters] = useState<F>(initialFilters);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [data, setData] = useState<PageResponse<T> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const validationError = validate ? validate(filters) : null;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    setData(null);
    setError(null);

    if (validationError) {
      setLoading(false);
      return;
    }

    setLoading(true);

    const timeout = window.setTimeout(async () => {
      try {
        const result = await getListPage<T>(
          path, page + 1, pageSize, filters, controller.signal,
        );

        if (!active) return;

        const lastPage = Math.max(0, result.total_pages - 1);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }

        setData(result);
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "No se pudo cargar el listado.");
        setLoading(false);
      }
    }, 250);

    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [path, page, pageSize, filters, reloadKey, validationError]);

  function setFilter<K extends keyof F>(name: K, value: F[K]): void {
    setPage(0);
    setFilters((previous) => ({ ...previous, [name]: value }));
  }

  function clearFilters(): void {
    setPage(0);
    setFilters(initialFilters);
  }

  function changePageSize(value: number): void {
    setPage(0);
    setPageSize(value);
  }

  function refresh(firstPage = false): void {
    if (firstPage) setPage(0);
    setReloadKey((previous) => previous + 1);
  }

  return {
    filters,
    setFilter,
    clearFilters,
    page,
    setPage,
    pageSize,
    changePageSize,
    data,
    loading,
    error: validationError ?? error,
    refresh,
  };
}

export function validateFinancialFilters(filters: Record<string, string>): string | null {
  const from = filters.date_from ?? "";
  const to = filters.date_to ?? "";
  const min = filters.min_total ?? "";
  const max = filters.max_total ?? "";

  if (from && to && from > to) return "La fecha inicial no puede ser posterior a la final.";

  for (const amount of [min, max]) {
    if (amount && (!/^\d+(\.\d{1,2})?$/.test(amount) || !Number.isFinite(Number(amount)))) {
      return "Ingresa importes válidos, positivos o cero, con máximo dos decimales.";
    }
  }

  if (min && max && Number(min) > Number(max)) {
    return "El total mínimo no puede ser mayor al máximo.";
  }

  return null;
}
