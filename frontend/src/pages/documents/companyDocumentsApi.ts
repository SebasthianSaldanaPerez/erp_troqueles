import { apiRequest } from "../../api/apiClient";
import type { OrderDocument } from "../orders/documentsApi";

export type DocumentScope = "ALL" | "ORDER" | "ORDER_EXPENSE" | "GENERAL_EXPENSE" | "INVOICE";

export interface CompanyDocument extends OrderDocument {
  expense_description: string | null;
  invoice_folio: string | null;
}

export interface DocumentFilters {
  search: string;
  reference: string;
  uploaded_by: string;
  scope: DocumentScope;
  document_type: string;
  status: "ALL" | "ACTIVE" | "ARCHIVED";
  date_from: string;
  date_to: string;
}

export interface CompanyDocumentsPage {
  items: CompanyDocument[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export async function getCompanyDocuments(
  filters: DocumentFilters,
  page: number,
  pageSize: number,
): Promise<CompanyDocumentsPage> {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  for (const [key, value] of Object.entries(filters)) {
    if (value.trim() && value !== "ALL") params.set(key, value.trim());
  }

  const response = await apiRequest(`/documents?${params.toString()}`, { method: "GET" });

  if (!response.ok) {
    throw new Error(`No se pudieron cargar los documentos: ${await response.text()}`);
  }

  return response.json();
}
