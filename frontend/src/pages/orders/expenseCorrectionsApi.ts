import { apiRequest } from "../../api/apiClient";

import type { ExpenseCategory } from "./expensesApi";

export interface ExpenseForCorrection {
  id: string;
  description: string;
  amount: string | number;
  currency: string;
  category: ExpenseCategory;
  expense_date: string;
  supplier_id: string | null;
  notes: string | null;
  status: string;
}

export interface CorrectExpenseRequest {
  description: string;
  amount: string;
  category: ExpenseCategory;
  expense_date: string;
  supplier_id: string | null;
  notes: string | null;
  reason: string;
}

export interface ExpenseCorrection {
  id: string;
  expense_id: string;
  old_description: string;
  new_description: string;
  old_amount: string | number;
  new_amount: string | number;
  currency: string;
  old_category: ExpenseCategory;
  new_category: ExpenseCategory;
  old_expense_date: string;
  new_expense_date: string;
  old_supplier_id: string | null;
  new_supplier_id: string | null;
  old_notes: string | null;
  new_notes: string | null;
  reason: string;
  corrected_by: string;
  corrected_at: string | null;
}

async function getError(response: Response, fallback: string): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "detail" in body) {
      const detail = body.detail;
      if (typeof detail === "string") return detail;
      if (Array.isArray(detail)) {
        const messages = detail
          .map((item: unknown) => {
            if (item && typeof item === "object" && "msg" in item && typeof item.msg === "string") {
              return item.msg;
            }
            return null;
          })
          .filter((message): message is string => message !== null);
        if (messages.length) return messages.join("; ");
      }
    }
  } catch {
    return `${fallback} (HTTP ${response.status}).`;
  }
  return `${fallback} (HTTP ${response.status}).`;
}

export async function correctExpense(
  expenseId: string,
  data: CorrectExpenseRequest,
): Promise<void> {
  const response = await apiRequest(`/expenses/${expenseId}/correct`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(await getError(response, "No se pudo corregir el gasto"));
  }
}

export async function getExpenseCorrections(
  expenseId: string,
): Promise<ExpenseCorrection[]> {
  const response = await apiRequest(`/expenses/${expenseId}/corrections`, {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(await getError(response, "No se pudo cargar el historial"));
  }

  return response.json();
}
