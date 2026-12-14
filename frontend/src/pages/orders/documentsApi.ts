import { apiRequest } from "../../api/apiClient";

export interface OrderDocument {
  id: string;
  order_id: string | null;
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

export const EXPENSE_DOCUMENT_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp";

export function validateExpenseDocumentFile(file: File): string | null {
  if (file.size === 0 || file.size > 20 * 1024 * 1024) {
    return "El archivo debe tener contenido y pesar como máximo 20 MB.";
  }

  if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(file.type.toLowerCase())) {
    return "Solo se permiten archivos PDF, JPG, PNG o WEBP.";
  }

  return null;
}

export async function getExpenseDocuments(expenseId: string): Promise<OrderDocument[]> {
  const response = await apiRequest(`/expenses/${expenseId}/documents`, {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(`No se pudieron consultar los comprobantes: ${await response.text()}`);
  }

  return response.json();
}

export async function uploadExpenseReceipt(
  expenseId: string,
  file: File,
): Promise<{ id: string }> {
  const validationError = validateExpenseDocumentFile(file);
  if (validationError) throw new Error(validationError);

  const data = new FormData();
  data.append("file", file);

  const response = await apiRequest(`/expenses/${expenseId}/documents`, {
    method: "POST",
    body: data,
  });

  if (!response.ok) {
    throw new Error(`No se pudo adjuntar el comprobante: ${await response.text()}`);
  }

  return response.json();
}
