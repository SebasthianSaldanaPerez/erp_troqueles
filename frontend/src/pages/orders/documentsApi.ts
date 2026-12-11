import { apiRequest } from "../../api/apiClient";

export interface OrderDocument {
  id: string;
  order_id: string;
  filename: string;
  mime_type: string;
  size: number;
  document_type: string;
  uploaded_by: string;
  uploaded_at: string | null;
  status: "ACTIVE" | "ARCHIVED";
  expense_id: string | null;
  invoice_id: string | null;
}

export async function getOrderDocuments(orderId: string): Promise<OrderDocument[]> {
  const response = await apiRequest(`/orders/${orderId}/documents`, {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(`No se pudieron consultar los documentos: ${await response.text()}`);
  }

  return response.json();
}

export async function uploadExpenseDocument(
  orderId: string,
  expenseId: string,
  file: File,
): Promise<{ id: string }> {
  const data = new FormData();
  data.append("document_type", "EXPENSE_RECEIPT");
  data.append("expense_id", expenseId);
  data.append("file", file);

  const response = await apiRequest(`/orders/${orderId}/documents`, {
    method: "POST",
    body: data,
  });

  if (!response.ok) {
    throw new Error(`No se pudo adjuntar el comprobante: ${await response.text()}`);
  }

  return response.json();
}

export async function getDocumentBlob(documentId: string): Promise<Blob> {
  const response = await apiRequest(`/documents/${documentId}/view`, {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(`No se pudo abrir el documento: ${await response.text()}`);
  }

  return response.blob();
}

export async function archiveDocument(documentId: string): Promise<void> {
  const response = await apiRequest(`/documents/${documentId}/archive`, {
    method: "PATCH",
  });

  if (!response.ok) {
    throw new Error(`No se pudo archivar el documento: ${await response.text()}`);
  }
}

export async function uploadInvoiceDocument(
  orderId: string,
  invoiceId: string,
  file: File,
): Promise<{ id: string }> {
  const data = new FormData();
  data.append("document_type", "INVOICE");
  data.append("invoice_id", invoiceId);
  data.append("file", file);

  const response = await apiRequest(`/orders/${orderId}/documents`, {
    method: "POST",
    body: data,
  });

  if (!response.ok) {
    throw new Error(`No se pudo adjuntar el archivo de la factura: ${await response.text()}`);
  }

  return response.json();
}
