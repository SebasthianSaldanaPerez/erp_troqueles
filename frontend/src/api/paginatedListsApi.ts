import { apiRequest } from "./apiClient";

export interface PageResponse<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface CatalogItem {
  id: string;
  status: string;
  rfc: string | null;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
}

export interface CustomerListItem extends CatalogItem {
  business_name: string;
}

export interface SupplierListItem extends CatalogItem {
  name: string;
}

export interface QuotationListItem {
  id: string;
  customer_id: string;
  customer_name: string | null;
  status: string;
  currency: string;
  created_at: string | null;
  subtotal: string;
  tax: string;
  total: string;
}

export interface OrderListItem extends QuotationListItem {
  billing_status: string;
}

export function pageQueryString(
  page: number,
  pageSize: number,
  filters: Record<string, string>,
): string {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });

  for (const [name, rawValue] of Object.entries(filters)) {
    const value = rawValue.trim();
    if (value && (name === "search" || value !== "ALL")) params.set(name, value);
  }

  return params.toString();
}

export async function getListPage<T>(
  path: string,
  page: number,
  pageSize: number,
  filters: Record<string, string>,
  signal?: AbortSignal,
): Promise<PageResponse<T>> {
  const response = await apiRequest(
    `${path}?${pageQueryString(page, pageSize, filters)}`,
    { method: "GET", ...(signal ? { signal } : {}) },
  );

  if (!response.ok) {
    if (response.status === 422) {
      throw new Error("Revisa los filtros de búsqueda.");
    }

    throw new Error("No se pudo cargar el listado.");
  }

  return response.json();
}
