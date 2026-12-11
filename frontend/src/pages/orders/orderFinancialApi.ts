import { apiRequest } from "../../api/apiClient";

export interface OrderProfitability {
  revenue: string | number;
  expenses: string | number;
  profit: string | number;
  margin: string | number | null;
  currency: string;
}

export async function getOrderProfitability(
  orderId: string,
): Promise<OrderProfitability> {
  const response = await apiRequest(
    `/orders/${orderId}/profitability`,
    { method: "GET" },
  );

  if (!response.ok) {
    throw new Error(
      `No se pudo consultar la utilidad: ${await response.text()}`,
    );
  }

  return response.json();
}

export async function markOrderAsPaid(orderId: string): Promise<void> {
  const response = await apiRequest(
    `/orders/${orderId}/paid`,
    { method: "PATCH" },
  );

  if (!response.ok) {
    throw new Error(
      `No se pudo marcar la orden como pagada: ${await response.text()}`,
    );
  }
}
