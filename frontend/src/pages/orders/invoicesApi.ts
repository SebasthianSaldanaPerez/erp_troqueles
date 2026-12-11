import { apiRequest } from "../../api/apiClient";

export type InvoiceStatus = "REGISTERED" | "CANCELLED";

export interface OrderInvoice {
  id: string;
  order_id: string;
  folio: string;
  invoice_date: string;
  total: string | number;
  currency: string;
  status: InvoiceStatus;
}

export interface RegisterInvoiceRequest {
  folio: string;
  invoice_date: string;
  total: string;
  currency: string;
}

export async function getOrderInvoices(orderId: string): Promise<OrderInvoice[]> {
  const response = await apiRequest(`/orders/${orderId}/invoices`, {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(`No se pudieron cargar las facturas: ${await response.text()}`);
  }

  return response.json();
}

export async function registerOrderInvoice(
  orderId: string,
  data: RegisterInvoiceRequest,
): Promise<{ id: string }> {
  const response = await apiRequest(`/orders/${orderId}/invoices`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(`No se pudo registrar la factura: ${await response.text()}`);
  }

  return response.json();
}

export async function cancelOrderInvoice(invoiceId: string): Promise<void> {
  const response = await apiRequest(`/invoices/${invoiceId}/cancel`, {
    method: "PATCH",
  });

  if (!response.ok) {
    throw new Error(`No se pudo cancelar la factura: ${await response.text()}`);
  }
}

export async function getInvoices(): Promise<OrderInvoice[]> {
  const response = await apiRequest("/invoices", {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(`No se pudieron consultar las facturas: ${await response.text()}`);
  }

  return response.json();
}
