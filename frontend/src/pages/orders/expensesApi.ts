
import { apiRequest } from "../../api/apiClient";

export type ExpenseCategory =
  | "MATERIAL"
  | "OUTSOURCED_SERVICE"
  | "TRANSPORT"
  | "CONSUMABLE"
  | "TOOLING"
  | "OTHER";

export type ExpenseStatus =
  | "REGISTERED"
  | "CANCELLED";

export interface OrderExpense {
  id: string;
  order_id: string;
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

export interface RegisterExpenseRequest {
  description: string;
  amount: string;
  currency: string;
  category: ExpenseCategory;
  expense_date: string;
  supplier_id: string | null;
  notes: string | null;
}

export const EXPENSE_CATEGORY_LABELS: Record<
  ExpenseCategory,
  string
> = {
  MATERIAL: "Materiales",
  OUTSOURCED_SERVICE: "Servicios externos",
  TRANSPORT: "Transporte",
  CONSUMABLE: "Consumibles",
  TOOLING: "Herramientas",
  OTHER: "Otros",
};

export async function getOrderExpenses(
  orderId: string,
): Promise<OrderExpense[]> {
  const response = await apiRequest(
    `/orders/${orderId}/expenses`,
    {
      method: "GET",
    },
  );

  if (!response.ok) {
    throw new Error(
      `No se pudieron consultar los gastos: ${await response.text()}`,
    );
  }

  return response.json();
}

export async function registerOrderExpense(
  orderId: string,
  data: RegisterExpenseRequest,
): Promise<{ id: string }> {
  const response = await apiRequest(
    `/orders/${orderId}/expenses`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    },
  );

  if (!response.ok) {
    throw new Error(
      `No se pudo registrar el gasto: ${await response.text()}`,
    );
  }

  return response.json();
}

export async function cancelOrderExpense(
  expenseId: string,
): Promise<void> {
  const response = await apiRequest(
    `/expenses/${expenseId}/cancel`,
    {
      method: "PATCH",
    },
  );

  if (!response.ok) {
    throw new Error(
      `No se pudo cancelar el gasto: ${await response.text()}`,
    );
  }
}
