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
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import ArchiveOutlined from "@mui/icons-material/ArchiveOutlined";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import OpenInNewOutlined from "@mui/icons-material/OpenInNewOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import { useNavigate } from "react-router";

import { useAuth } from "../../auth/AuthContext";
import { getUserDisplay } from "../../api/usersApi";
import { getDocumentBlob } from "../orders/documentsApi";
import ExpenseDocumentsDialog from "../orders/ExpenseDocumentsDialog";
import UploadOrderDocumentDialog from "../orders/UploadOrderDocumentDialog";
import ArchiveDocumentDialog from "../orders/ArchiveDocumentDialog";
import {
  getCompanyDocuments,
  type CompanyDocument,
  type CompanyDocumentsPage,
  type DocumentFilters,
  type DocumentScope,
} from "./companyDocumentsApi";

const EMPTY_FILTERS: DocumentFilters = {
  search: "",
  reference: "",
  uploaded_by: "",
  scope: "ALL",
  document_type: "ALL",
  status: "ALL",
  date_from: "",
  date_to: "",
};

const TYPE_LABELS: Record<string, string> = {
  QUOTATION: "Cotización",
  INVOICE: "Factura emitida",
  EXPENSE_RECEIPT: "Comprobante de gasto",
  TECHNICAL_DRAWING: "Plano técnico",
  ORDER_ATTACHMENT: "Adjunto de orden",
  IMAGE: "Imagen",
  OTHER: "Otro",
};

const SCOPE_LABELS: Record<DocumentScope, string> = {
  ALL: "Todos los orígenes",
  ORDER: "Documento general de orden",
  ORDER_EXPENSE: "Gasto por orden",
  GENERAL_EXPENSE: "Gasto general",
  INVOICE: "Factura emitida",
};

const PREVIEW_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

function formatSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(2)} MB`;
}

function formatDateTime(value: string | null): string {
  if (!value) return "No registrada";
  return new Date(value).toLocaleString("es-MX", {
    timeZone: "America/Mexico_City",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function origin(item: CompanyDocument): string {
  if (item.invoice_id) return SCOPE_LABELS.INVOICE;
  if (item.expense_id) return item.order_id ? SCOPE_LABELS.ORDER_EXPENSE : SCOPE_LABELS.GENERAL_EXPENSE;
  return SCOPE_LABELS.ORDER;
}

export default function DocumentsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canEdit = user?.role === "ADMIN" || user?.role === "OPERATOR";
  const [uploadOpen, setUploadOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<CompanyDocument | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [draft, setDraft] = useState<DocumentFilters>({ ...EMPTY_FILTERS });
  const [filters, setFilters] = useState<DocumentFilters>({ ...EMPTY_FILTERS });
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [data, setData] = useState<CompanyDocumentsPage | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [expenseTarget, setExpenseTarget] = useState<CompanyDocument | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setData(null);
    setNames({});

    async function load(): Promise<void> {
      try {
        const result = await getCompanyDocuments(filters, page + 1, pageSize);
        if (!active) return;

        const lastPage = Math.max(0, result.total_pages - 1);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }

        setData(result);
        const ids = [...new Set(result.items.map((item) => item.uploaded_by))];
        const resolved = await Promise.all(ids.map(async (id) => {
          try {
            const user = await getUserDisplay(id);
            return [id, user.name] as const;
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
  }, [filters, page, pageSize, reloadKey]);

  function applyFilters(next: DocumentFilters): void {
    if (next.date_from && next.date_to && next.date_from > next.date_to) {
      setFilterError("La fecha inicial no puede ser posterior a la final.");
      return;
    }
    setFilterError(null);
    setSuccess(null);
    setActionError(null);
    setDraft({ ...next });
    setFilters({ ...next });
    setPage(0);
  }

  async function handleDownload(item: CompanyDocument): Promise<void> {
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

  async function handleView(item: CompanyDocument): Promise<void> {
    if (actionId || !PREVIEW_TYPES.includes(item.mime_type.toLowerCase())) return;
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
      if (!PREVIEW_TYPES.includes(mime) || mime !== item.mime_type.toLowerCase()) {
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
    <Stack spacing={3}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
        <Box>
          <Typography variant="h1">Documentos</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Consulta los archivos de órdenes, gastos y facturas de la empresa.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
          <Button variant="outlined" onClick={() => setReloadKey((value) => value + 1)} disabled={loading}>
            Actualizar
          </Button>
          {canEdit && (
            <Button
              variant="contained"
              startIcon={<UploadFileOutlined />}
              onClick={() => { setSuccess(null); setUploadOpen(true); }}
            >
              Subir documento
            </Button>
          )}
        </Stack>
      </Box>

      <Paper variant="outlined" sx={{ p: 3 }}>
        <form onSubmit={(event) => { event.preventDefault(); applyFilters(draft); }}>
          <Stack spacing={2}>
            <Typography variant="h2">Filtros</Typography>
            {filterError && <Alert severity="error">{filterError}</Alert>}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" }, gap: 2 }}>
              <TextField size="small" label="Nombre del archivo" value={draft.search} onChange={(event) => setDraft((value) => ({ ...value, search: event.target.value }))} slotProps={{ htmlInput: { maxLength: 255 } }} />
              <TextField size="small" label="Folio, gasto o ID de referencia" value={draft.reference} onChange={(event) => setDraft((value) => ({ ...value, reference: event.target.value }))} slotProps={{ htmlInput: { maxLength: 255 } }} />
              <TextField size="small" select label="Origen" value={draft.scope} onChange={(event) => setDraft((value) => ({ ...value, scope: event.target.value as DocumentScope }))}>
                {Object.entries(SCOPE_LABELS).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
              </TextField>
              <TextField size="small" select label="Tipo de documento" value={draft.document_type} onChange={(event) => setDraft((value) => ({ ...value, document_type: event.target.value }))}>
                <MenuItem value="ALL">Todos los tipos</MenuItem>
                {Object.entries(TYPE_LABELS).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
              </TextField>
              <TextField size="small" select label="Estado" value={draft.status} onChange={(event) => setDraft((value) => ({ ...value, status: event.target.value as DocumentFilters["status"] }))}>
                <MenuItem value="ALL">Todos</MenuItem>
                <MenuItem value="ACTIVE">Activo</MenuItem>
                <MenuItem value="ARCHIVED">Archivado</MenuItem>
              </TextField>
              <TextField size="small" label="Responsable (ID)" value={draft.uploaded_by} onChange={(event) => setDraft((value) => ({ ...value, uploaded_by: event.target.value }))} helperText="También puedes seleccionar un responsable en la tabla." slotProps={{ htmlInput: { maxLength: 36 } }} />
              <TextField size="small" label="Subido desde" type="date" value={draft.date_from} onChange={(event) => setDraft((value) => ({ ...value, date_from: event.target.value }))} slotProps={{ inputLabel: { shrink: true } }} />
              <TextField size="small" label="Subido hasta" type="date" value={draft.date_to} onChange={(event) => setDraft((value) => ({ ...value, date_to: event.target.value }))} slotProps={{ inputLabel: { shrink: true } }} />
            </Box>
            <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
              <Button color="inherit" onClick={() => applyFilters({ ...EMPTY_FILTERS })}>Limpiar filtros</Button>
              <Button type="submit" variant="contained" startIcon={<SearchOutlined />}>Buscar</Button>
            </Stack>
          </Stack>
        </form>
      </Paper>

      {success && <Alert severity="success" onClose={() => setSuccess(null)}>{success}</Alert>}

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Typography variant="h2">Archivos registrados</Typography>
        {!loading && data && <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5, mb: 2 }}>{data.total.toLocaleString("es-MX")} documentos encontrados</Typography>}
        {actionError && <Alert severity="error" sx={{ my: 2 }} onClose={() => setActionError(null)}>{actionError}</Alert>}
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 5 }}><CircularProgress size={30} /></Box>
        ) : error ? (
          <Alert severity="error" sx={{ mt: 2 }} action={<Button color="inherit" size="small" onClick={() => setReloadKey((value) => value + 1)}>Reintentar</Button>}>{error}</Alert>
        ) : data && data.items.length > 0 ? (
          <TableContainer>
            <Table sx={{ minWidth: 1000 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Archivo</TableCell>
                  <TableCell>Tipo</TableCell>
                  <TableCell>Origen</TableCell>
                  <TableCell>Subido por</TableCell>
                  <TableCell>Fecha de subida</TableCell>
                  <TableCell>Estado</TableCell>
                  <TableCell align="right">Acciones</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.items.map((item) => (
                  <TableRow key={item.id} hover>
                    <TableCell sx={{ maxWidth: 260 }}>
                      <Typography sx={{ fontWeight: 500, overflowWrap: "anywhere" }}>{item.filename}</Typography>
                      <Typography variant="body2" color="text.secondary">{formatSize(item.size)}</Typography>
                    </TableCell>
                    <TableCell>{TYPE_LABELS[item.document_type] ?? item.document_type}</TableCell>
                    <TableCell sx={{ maxWidth: 230 }}>
                      <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{origin(item)}</Typography>
                      {item.invoice_id && <Typography variant="body2" color="text.secondary" title={item.invoice_id}>Folio: {item.invoice_folio ?? item.invoice_id.slice(0, 8)}</Typography>}
                      {item.expense_id && <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }} title={item.expense_id}>{item.expense_description ?? `Gasto ${item.expense_id.slice(0, 8)}`}</Typography>}
                      {item.order_id && <Button size="small" sx={{ px: 0 }} onClick={() => navigate(`/orders/${item.order_id}`)} title={item.order_id}>Orden {item.order_id.slice(0, 8)}</Button>}
                      {!item.order_id && item.expense_id && <Button size="small" sx={{ px: 0 }} onClick={() => setExpenseTarget(item)}>Ver gasto: archivos</Button>}
                    </TableCell>
                    <TableCell>
                      <Button size="small" sx={{ px: 0, textAlign: "left", textTransform: "none" }} title={`Filtrar por ${item.uploaded_by}`} onClick={() => applyFilters({ ...filters, uploaded_by: item.uploaded_by })}>
                        {names[item.uploaded_by] ?? "Usuario no disponible"}
                      </Button>
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDateTime(item.uploaded_at)}</TableCell>
                    <TableCell><Chip size="small" variant="outlined" label={item.status === "ARCHIVED" ? "Archivado" : "Activo"} color={item.status === "ARCHIVED" ? "default" : "success"} /></TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                        {PREVIEW_TYPES.includes(item.mime_type.toLowerCase()) && <Button size="small" startIcon={<OpenInNewOutlined />} disabled={Boolean(actionId)} onClick={() => void handleView(item)}>Ver</Button>}
                        <Button size="small" startIcon={<DownloadOutlined />} disabled={Boolean(actionId)} onClick={() => void handleDownload(item)}>Descargar</Button>
                        {canEdit && item.status === "ACTIVE" && (
                          <Button
                            size="small"
                            color="inherit"
                            startIcon={<ArchiveOutlined />}
                            disabled={Boolean(actionId)}
                            onClick={() => { setSuccess(null); setArchiveTarget(item); }}
                          >
                            Archivar
                          </Button>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <Typography color="text.secondary" sx={{ py: 3 }}>No hay documentos que coincidan con los filtros.</Typography>
        )}
        {!loading && !error && data && (
          <TablePagination
            component="div"
            count={data.total}
            page={Math.min(page, Math.max(0, data.total_pages - 1))}
            rowsPerPage={pageSize}
            rowsPerPageOptions={[10, 25, 50]}
            onPageChange={(_, nextPage) => setPage(nextPage)}
            onRowsPerPageChange={(event) => { setPageSize(Number(event.target.value)); setPage(0); }}
            labelRowsPerPage="Registros por página"
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
            getItemAriaLabel={(type) => ({ first: "Primera página", last: "Última página", next: "Página siguiente", previous: "Página anterior" })[type]}
          />
        )}
      </Paper>
      {canEdit && uploadOpen && (
        <UploadOrderDocumentDialog
          onClose={() => setUploadOpen(false)}
          onUploaded={() => {
            setUploadOpen(false);
            setPage(0);
            setSuccess("Documento de orden subido correctamente. Si no aparece, revisa los filtros.");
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
      <ExpenseDocumentsDialog
        key={expenseTarget?.id ?? "no-expense"}
        open={Boolean(expenseTarget)}
        expenseId={expenseTarget?.expense_id ?? null}
        expenseDescription={expenseTarget?.expense_description ?? "Gasto general"}
        canUpload={false}
        onClose={() => setExpenseTarget(null)}
      />
    </Stack>
  );
}
