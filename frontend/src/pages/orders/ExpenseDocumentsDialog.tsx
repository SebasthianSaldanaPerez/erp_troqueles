import { useEffect, useState } from "react";

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  Stack,
  Typography,
} from "@mui/material";

import AttachFileOutlined from "@mui/icons-material/AttachFileOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import OpenInNewOutlined from "@mui/icons-material/OpenInNewOutlined";

import { getUserDisplay } from "../../api/usersApi";
import { formatDateTime } from "../../utils/formatDateTime";

import {
  archiveDocument,
  getDocumentBlob,
  getExpenseDocuments,
  uploadExpenseReceipt,
  validateExpenseDocumentFile,
  EXPENSE_DOCUMENT_ACCEPT,
  type OrderDocument,
} from "./documentsApi";

interface Props {
  open: boolean;
  orderId?: string;
  expenseId: string | null;
  expenseDescription: string;
  canUpload: boolean;
  onClose: () => void;
}

const ALLOWED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
];

function formatSize(size: number): string {
  return `${(size / 1024 / 1024).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} MB`;
}

function canPreview(document: OrderDocument): boolean {
  return ALLOWED_TYPES.includes(document.mime_type.toLowerCase());
}

export default function ExpenseDocumentsDialog({
  open,
  expenseId,
  expenseDescription,
  canUpload,
  onClose,
}: Props) {
  const [documents, setDocuments] = useState<OrderDocument[]>([]);
  const [userNames, setUserNames] = useState<Record<string, string>>({});
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<OrderDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!open || !expenseId) return;

    const targetId = expenseId;
    let active = true;

    async function loadDocuments() {
      setLoading(true);
      setError(null);

      try {
        const all = await getExpenseDocuments(targetId);
        if (!active) return;

        const related = all
          .filter((document) => document.expense_id === targetId)
          .sort((a, b) => (b.uploaded_at ?? "").localeCompare(a.uploaded_at ?? ""));

        setDocuments(related);

        const ids = [...new Set(related.map((document) => document.uploaded_by))];
        const resolved = await Promise.all(
          ids.map(async (id) => {
            try {
              const user = await getUserDisplay(id);
              return [id, user.name] as const;
            } catch {
              return [id, "Usuario no disponible"] as const;
            }
          }),
        );

        if (active) setUserNames(Object.fromEntries(resolved));
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "No se pudieron cargar los comprobantes.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadDocuments();

    return () => {
      active = false;
    };
  }, [open, expenseId, reloadKey]);

  useEffect(() => {
    if (open) return;
    setFile(null);
    setArchiveTarget(null);
    setDocuments([]);
    setUserNames({});
    setSuccess(null);
    setError(null);
  }, [open]);

  async function handleUpload(): Promise<void> {
    if (!canUpload || !file || !expenseId || saving || actionId) return;

    const validationError = validateExpenseDocumentFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await uploadExpenseReceipt(expenseId, file);
      setFile(null);
      setSuccess("Comprobante adjuntado correctamente.");
      setReloadKey((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir el comprobante.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDownload(item: OrderDocument): Promise<void> {
    if (actionId) return;
    setActionId(item.id);
    setError(null);

    try {
      const blob = await getDocumentBlob(item.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = item.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo descargar el documento.");
    } finally {
      setActionId(null);
    }
  }

  async function handleView(document: OrderDocument): Promise<void> {
    if (actionId) return;
    const popup = window.open("about:blank", "_blank");
    if (!popup) {
      setError("El navegador bloqueó la ventana emergente. Habilítala para visualizar el archivo.");
      return;
    }

    setActionId(document.id);
    setError(null);

    try {
      const blob = await getDocumentBlob(document.id);
      const url = URL.createObjectURL(blob);
      popup.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 180000);
    } catch (err) {
      popup.close();
      setError(err instanceof Error ? err.message : "No se pudo visualizar el documento.");
    } finally {
      setActionId(null);
    }
  }

  async function handleArchive(): Promise<void> {
    if (!canUpload || !archiveTarget || actionId || saving) return;
    setActionId(archiveTarget.id);
    setError(null);

    try {
      await archiveDocument(archiveTarget.id);
      setArchiveTarget(null);
      setSuccess("Documento archivado. Se conserva en el historial.");
      setReloadKey((value) => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo archivar el documento.");
    } finally {
      setActionId(null);
    }
  }

  const busy = saving || Boolean(actionId);

  return (
    <Dialog
      open={open}
      onClose={() => { if (!busy) onClose(); }}
      fullWidth
      maxWidth="md"
    >
      <DialogTitle>Comprobantes del gasto</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ mt: 1 }}>
          <Typography color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
            {expenseDescription}
          </Typography>

          {error && <Alert severity="error">{error}</Alert>}
          {success && <Alert severity="success">{success}</Alert>}

          {canUpload && (
            <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
              <Button
                component="label"
                variant="outlined"
                startIcon={<AttachFileOutlined />}
                disabled={busy}
              >
                Seleccionar comprobante
                <input
                  type="file"
                  accept={EXPENSE_DOCUMENT_ACCEPT}
                  hidden
                  disabled={busy}
                  onChange={(event) => {
                    const selected = event.target.files?.[0];
                    event.target.value = "";
                    if (!selected) return;
                    const validationError = validateExpenseDocumentFile(selected);
                    setFile(validationError ? null : selected);
                    setError(validationError);
                    setSuccess(null);
                  }}
                />
              </Button>
              {file && (
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                    {file.name} ({formatSize(file.size)})
                  </Typography>
                  <Button size="small" disabled={busy} onClick={() => setFile(null)}>
                    Quitar
                  </Button>
                </Box>
              )}
              <Button
                variant="contained"
                disabled={!file || busy}
                onClick={() => void handleUpload()}
              >
                {saving ? "Subiendo..." : "Adjuntar"}
              </Button>
              <Typography variant="caption" color="text.secondary" sx={{ width: "100%" }}>
                PDF o imagen, máximo 20 MB por archivo.
              </Typography>
            </Box>
          )}

          <Divider />

          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Archivos asociados a este gasto ({documents.length})
          </Typography>

          {loading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
              <CircularProgress size={28} />
            </Box>
          ) : error && documents.length === 0 ? (
            <Button onClick={() => setReloadKey((value) => value + 1)} disabled={busy}>
              Reintentar consulta
            </Button>
          ) : documents.length === 0 ? (
            <Typography color="text.secondary">
              Este gasto todavía no tiene comprobantes.
            </Typography>
          ) : (
            <Stack spacing={1.5}>
              {documents.map((document) => (
                <Box
                  key={document.id}
                  sx={{
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 1,
                    p: 2,
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 2,
                    flexWrap: "wrap",
                  }}
                >
                  <Box sx={{ flex: "1 1 230px", minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                      {document.filename}
                    </Typography>
                    <Typography color="text.secondary" variant="body2">
                      {formatSize(document.size)} · Subido por: {userNames[document.uploaded_by] ?? "Consultando..."}
                    </Typography>
                    <Typography color="text.secondary" variant="body2">
                      Fecha de subida: {formatDateTime(document.uploaded_at)}
                    </Typography>
                    {document.status === "ARCHIVED" && (
                      <Chip label="Archivado" variant="outlined" size="small" sx={{ mt: 1 }} />
                    )}
                  </Box>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                    {canPreview(document) && (
                      <Button
                        startIcon={<OpenInNewOutlined />}
                        size="small"
                        disabled={busy}
                        onClick={() => void handleView(document)}
                      >
                        Ver
                      </Button>
                    )}
                    <Button
                      startIcon={<DownloadOutlined />}
                      size="small"
                      disabled={busy}
                      onClick={() => void handleDownload(document)}
                    >
                      Descargar
                    </Button>
                    {canUpload && document.status === "ACTIVE" && (
                      <Button
                        size="small"
                        color="error"
                        disabled={busy}
                        onClick={() => setArchiveTarget(document)}
                      >
                        Archivar
                      </Button>
                    )}
                  </Box>
                </Box>
              ))}
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={busy} color="inherit">
          Cerrar
        </Button>
      </DialogActions>
      <Dialog
        open={Boolean(archiveTarget)}
        onClose={() => { if (!actionId) setArchiveTarget(null); }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Archivar comprobante</DialogTitle>
        <DialogContent>
          <DialogContentText>
            El documento «{archiveTarget?.filename}» seguirá disponible en el historial.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button disabled={Boolean(actionId)} onClick={() => setArchiveTarget(null)}>
            Volver
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={Boolean(actionId)}
            onClick={() => void handleArchive()}
          >
            Confirmar archivo
          </Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
}
