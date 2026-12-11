import { apiRequest } from "../../api/apiClient";
import type {
  ExpenseCategory,
  ExpenseStatus,
  RegisterExpenseRequest,
} from "../orders/expensesApi";

export interface CompanyExpense {
  id: string;
  order_id: string | null;
  description: string;
  amount: string | number;
  currency: string;
  category: ExpenseCategory;
  expense_date: string;
  supplier_id: string | null;
  notes: string | null;
  status: ExpenseStatus;
  created_by: string | null;
  created_at: string | null;
}

export interface ExpenseTotal {
  scope: "GENERAL" | "ORDER";
  currency: string;
  amount: string | number;
}

export interface CompanyExpensesPage {
  items: CompanyExpense[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  totals: ExpenseTotal[];
}

export interface CompanyExpenseFilters {
  page: number;
  page_size: number;
  scope: "ALL" | "ORDER" | "GENERAL";
  search?: string;
  date_from?: string;
  date_to?: string;
  status?: ExpenseStatus | "ALL";
  category?: ExpenseCategory | "ALL";
  supplier_id?: string;
}

export async function getCompanyExpenses(
  filters: CompanyExpenseFilters,
): Promise<CompanyExpensesPage> {
  const params = new URLSearchParams();
  params.set("page", String(filters.page));
  params.set("page_size", String(filters.page_size));
  params.set("scope", filters.scope);

  if (filters.search?.trim()) params.set("search", filters.search.trim());
  if (filters.date_from) params.set("date_from", filters.date_from);
  if (filters.date_to) params.set("date_to", filters.date_to);
  if (filters.status && filters.status !== "ALL") {
    params.set("status", filters.status);
  }
  if (filters.category && filters.category !== "ALL") {
    params.set("category", filters.category);
  }
  if (filters.supplier_id) params.set("supplier_id", filters.supplier_id);

  const response = await apiRequest(`/expenses?${params.toString()}`);

  if (!response.ok) {
    throw new Error(`No se pudieron cargar los gastos: ${await response.text()}`);
  }

  return response.json();
}

export async function registerGeneralExpense(
  data: RegisterExpenseRequest,
): Promise<{ id: string }> {
  const response = await apiRequest("/expenses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(`No se pudo registrar el gasto: ${await response.text()}`);
  }

  return response.json();
}
