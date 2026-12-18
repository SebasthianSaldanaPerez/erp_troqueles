import { apiRequest } from "../../api/apiClient";
import type { OrderDocument } from "./documentsApi";

export type GeneralDocumentType =
  | "QUOTATION"
  | "TECHNICAL_DRAWING"
  | "ORDER_ATTACHMENT"
  | "IMAGE"
  | "OTHER";

export const GENERAL_DOCUMENT_TYPES: Record<GeneralDocumentType, string> = {
  QUOTATION: "Cotización",
  TECHNICAL_DRAWING: "Plano técnico",
  ORDER_ATTACHMENT: "Adjunto de orden",
  IMAGE: "Imagen",
  OTHER: "Otro",
};

export const GENERAL_DOCUMENT_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp";

export const GENERAL_DOCUMENT_PREVIEW_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
];

export function isGeneralOrderDocument(document: OrderDocument): boolean {
  return Boolean(document.order_id) && !document.expense_id && !document.invoice_id;
}

export function validateGeneralDocumentFile(file: File): string | null {
  if (!file.size || file.size > 20 * 1024 * 1024) {
    return "El archivo debe tener contenido y pesar como máximo 20 MB.";
  }

  if (!GENERAL_DOCUMENT_PREVIEW_TYPES.includes(file.type.toLowerCase())) {
    return "Selecciona un archivo PDF, JPG, PNG o WEBP.";
  }

  return null;
}

export async function uploadGeneralOrderDocument(
  orderId: string,
  documentType: GeneralDocumentType,
  file: File,
): Promise<{ id: string }> {
  const error = validateGeneralDocumentFile(file);

  if (error) throw new Error(error);

  if (!Object.prototype.hasOwnProperty.call(GENERAL_DOCUMENT_TYPES, documentType)) {
    throw new Error("Selecciona un tipo de documento general válido.");
  }

  const data = new FormData();
  data.append("document_type", documentType);
  data.append("file", file);

  const response = await apiRequest(
    `/orders/${orderId}/documents`,
    {
      method: "POST",
      body: data,
    },
  );

  if (!response.ok) {
    if (response.status === 403) {
      throw new Error("No tienes permiso para adjuntar documentos.");
    }

    if (response.status === 404) {
      throw new Error("La orden seleccionada ya no está disponible.");
    }

    if (response.status === 413) {
      throw new Error("El archivo supera el tamaño permitido.");
    }

    if (response.status === 415) {
      throw new Error("El formato del archivo no está permitido.");
    }

    throw new Error("No se pudo subir el documento. Verifica la orden y el archivo.");
  }

  return response.json();
}
