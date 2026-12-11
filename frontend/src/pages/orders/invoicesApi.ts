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

export interface CorrectInvoiceRequest {
  folio: string;
  invoice_date: string;
  total: string;
  reason: string;
}

export interface InvoiceCorrection {
  id: string;
  invoice_id: string;
  old_folio: string;
  new_folio: string;
  old_invoice_date: string;
  new_invoice_date: string;
  old_total: string | number;
  new_total: string | number;
  currency: string;
  reason: string;
  corrected_by: string;
  corrected_at: string;
}

export async function correctInvoice(
  invoiceId: string,
  data: CorrectInvoiceRequest,
): Promise<void> {
  const response = await apiRequest(`/invoices/${invoiceId}/correct`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    let message = "No se pudo corregir la factura.";
    try {
      const body = await response.json();
      if (typeof body.detail === "string") message = body.detail;
    } catch {
      message = `No se pudo corregir la factura (HTTP ${response.status}).`;
    }
    throw new Error(message);
  }
}

export async function getInvoiceCorrections(
  invoiceId: string,
): Promise<InvoiceCorrection[]> {
  const response = await apiRequest(`/invoices/${invoiceId}/corrections`, {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(`No se pudo consultar el historial: ${await response.text()}`);
  }

  return response.json();
}
