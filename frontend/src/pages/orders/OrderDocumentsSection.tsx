import { useEffect, useState } from "react";

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

import ArchiveOutlined from "@mui/icons-material/ArchiveOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import OpenInNewOutlined from "@mui/icons-material/OpenInNewOutlined";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";

import { useAuth } from "../../auth/AuthContext";
import { getUserDisplay } from "../../api/usersApi";
import { getDocumentBlob, getOrderDocuments, type OrderDocument } from "./documentsApi";
import {
  GENERAL_DOCUMENT_PREVIEW_TYPES,
  GENERAL_DOCUMENT_TYPES,
  isGeneralOrderDocument,
  type GeneralDocumentType,
} from "./generalOrderDocumentsApi";
import UploadOrderDocumentDialog from "./UploadOrderDocumentDialog";
import ArchiveDocumentDialog from "./ArchiveDocumentDialog";

interface Props {
  orderId: string;
}

function formatDateTime(value: string | null): string {
  if (!value) return "Sin fecha";

  return new Date(value).toLocaleString("es-MX", {
    timeZone: "America/Mexico_City",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function OrderDocumentsSection({ orderId }: Props) {
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || user?.role === "OPERATOR";

  const [documents, setDocuments] = useState<OrderDocument[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [actionId, setActionId] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<OrderDocument | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setDocuments([]);
    setNames({});

    async function load(): Promise<void> {
      try {
        const result = (await getOrderDocuments(orderId))
          .filter(isGeneralOrderDocument)
          .sort((a, b) => {
            const first = a.uploaded_at ? new Date(a.uploaded_at).getTime() : 0;
            const second = b.uploaded_at ? new Date(b.uploaded_at).getTime() : 0;
            return second - first || a.id.localeCompare(b.id);
          });

        if (!active) return;

        setDocuments(result);

        const ids = [...new Set(result.map((item) => item.uploaded_by))];

        const resolved = await Promise.all(ids.map(async (id) => {
          try {
            const creator = await getUserDisplay(id);
            return [id, creator.name] as const;
          } catch {
            return [id, "Usuario no disponible"] as const;
          }
        }));

        if (active) setNames(Object.fromEntries(resolved));
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "No se pudieron consultar los documentos.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => { active = false; };
  }, [orderId, reloadKey]);

  const visible = documents.filter((item) => status === "ALL" || item.status === status);

  async function handleDownload(item: OrderDocument): Promise<void> {
    if (actionId) return;

    setActionId(item.id);
    setActionError(null);

    try {
      const blob = await getDocumentBlob(item.id);
      const url = URL.createObjectURL(new Blob([blob], { type: "application/octet-stream" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = item.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "No se pudo descargar el documento.");
    } finally {
      setActionId(null);
    }
  }

  async function handleView(item: OrderDocument): Promise<void> {
    if (actionId || !GENERAL_DOCUMENT_PREVIEW_TYPES.includes(item.mime_type.toLowerCase())) return;

    const popup = window.open("about:blank", "_blank");

    if (!popup) {
      setActionError("El navegador bloqueó la ventana emergente. Puedes descargar el archivo.");
      return;
    }

    popup.opener = null;
    setActionId(item.id);
    setActionError(null);

    try {
      const blob = await getDocumentBlob(item.id);
      const mime = blob.type.split(";")[0].trim().toLowerCase();

      if (!GENERAL_DOCUMENT_PREVIEW_TYPES.includes(mime) || mime !== item.mime_type.toLowerCase()) {
        throw new Error("El formato no coincide con el documento. Utiliza Descargar.");
      }

      const url = URL.createObjectURL(blob);
      popup.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 180000);
    } catch (err) {
      popup.close();
      setActionError(err instanceof Error ? err.message : "No se pudo abrir el documento.");
    } finally {
      setActionId(null);
    }
  }

  return (
    <Paper variant="outlined" sx={{ p: 2.5, mt: 3 }}>
      <Stack spacing={2}>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 2 }}>
          <Box>
            <Typography variant="h2">Documentos generales</Typography>
            <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
              Planos, imágenes y archivos adicionales de esta orden.
            </Typography>
          </Box>
          {canEdit && (
            <Button
              variant="outlined"
              startIcon={<UploadFileOutlined />}
              onClick={() => { setSuccess(null); setUploadOpen(true); }}
            >
              Subir documento
            </Button>
          )}
        </Box>

        {success && <Alert severity="success" onClose={() => setSuccess(null)}>{success}</Alert>}
        {actionError && <Alert severity="error" onClose={() => setActionError(null)}>{actionError}</Alert>}

        <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
          <TextField
            select
            size="small"
            label="Estado"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            sx={{ minWidth: 170 }}
          >
            <MenuItem value="ALL">Todos</MenuItem>
            <MenuItem value="ACTIVE">Activos</MenuItem>
            <MenuItem value="ARCHIVED">Archivados</MenuItem>
          </TextField>
          {!loading && !error && (
            <Typography variant="body2" color="text.secondary">
              {visible.length} {visible.length === 1 ? "documento" : "documentos"}
            </Typography>
          )}
        </Box>

        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}><CircularProgress size={28} /></Box>
        ) : error ? (
          <Alert severity="error" action={<Button size="small" color="inherit" onClick={() => setReloadKey((value) => value + 1)}>Reintentar</Button>}>
            {error}
          </Alert>
        ) : visible.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 2 }}>
            No hay documentos generales con este estado.
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small" sx={{ minWidth: 760 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Archivo</TableCell>
                  <TableCell>Tipo</TableCell>
                  <TableCell>Subido por</TableCell>
                  <TableCell>Fecha</TableCell>
                  <TableCell>Estado</TableCell>
                  <TableCell align="right">Acciones</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map((item) => (
                  <TableRow key={item.id} hover>
                    <TableCell sx={{ maxWidth: 240 }}>
                      <Typography sx={{ fontWeight: 500, overflowWrap: "anywhere" }}>{item.filename}</Typography>
                      <Typography variant="body2" color="text.secondary">{(item.size / 1024).toFixed(1)} KB</Typography>
                    </TableCell>
                    <TableCell>{GENERAL_DOCUMENT_TYPES[item.document_type as GeneralDocumentType] ?? item.document_type}</TableCell>
                    <TableCell>{names[item.uploaded_by] ?? "Usuario no disponible"}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDateTime(item.uploaded_at)}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        variant="outlined"
                        label={item.status === "ARCHIVED" ? "Archivado" : "Activo"}
                        color={item.status === "ARCHIVED" ? "default" : "success"}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} sx={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
                        {GENERAL_DOCUMENT_PREVIEW_TYPES.includes(item.mime_type.toLowerCase()) && (
                          <Button size="small" startIcon={<OpenInNewOutlined />} disabled={Boolean(actionId)} onClick={() => void handleView(item)}>Ver</Button>
                        )}
                        <Button size="small" startIcon={<DownloadOutlined />} disabled={Boolean(actionId)} onClick={() => void handleDownload(item)}>Descargar</Button>
                        {canEdit && item.status === "ACTIVE" && (
                          <Button size="small" color="inherit" startIcon={<ArchiveOutlined />} disabled={Boolean(actionId)} onClick={() => setArchiveTarget(item)}>Archivar</Button>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Stack>

      {canEdit && uploadOpen && (
        <UploadOrderDocumentDialog
          key={orderId}
          orderId={orderId}
          onClose={() => setUploadOpen(false)}
          onUploaded={() => {
            setUploadOpen(false);
            setStatus("ALL");
            setSuccess("Documento subido correctamente.");
            setReloadKey((value) => value + 1);
          }}
        />
      )}

      {canEdit && archiveTarget && (
        <ArchiveDocumentDialog
          key={archiveTarget.id}
          document={archiveTarget}
          onClose={() => setArchiveTarget(null)}
          onArchived={() => {
            setArchiveTarget(null);
            setSuccess("Documento archivado correctamente.");
            setReloadKey((value) => value + 1);
          }}
        />
      )}
    </Paper>
  );
}
