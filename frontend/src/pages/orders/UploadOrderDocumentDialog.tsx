import { useEffect, useState } from "react";

import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";

import { getCustomer } from "../customers/customersApi";
import { getOrders } from "./ordersApi";

import {
  GENERAL_DOCUMENT_ACCEPT,
  GENERAL_DOCUMENT_TYPES,
  uploadGeneralOrderDocument,
  validateGeneralDocumentFile,
  type GeneralDocumentType,
} from "./generalOrderDocumentsApi";

interface OrderOption {
  id: string;
  label: string;
}

interface Props {
  orderId?: string;
  onClose: () => void;
  onUploaded: (orderId: string) => void;
}

const STATUS_LABELS: Record<string, string> = {
  CREATED: "Creada",
  IN_PROGRESS: "En proceso",
  DELIVERED: "Entregada",
  CANCELLED: "Cancelada",
};

export default function UploadOrderDocumentDialog({
  orderId,
  onClose,
  onUploaded,
}: Props) {
  const [orders, setOrders] = useState<OrderOption[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderOption | null>(null);
  const [loadingOrders, setLoadingOrders] = useState(!orderId);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [documentType, setDocumentType] = useState<GeneralDocumentType>("ORDER_ATTACHMENT");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (orderId) return;

    let active = true;
    setLoadingOrders(true);
    setOrderError(null);

    async function loadOrders(): Promise<void> {
      try {
        const data = await getOrders();

        if (!active) return;

        const customerIds = [...new Set(data.map((order) => order.customer_id))];

        const customers = await Promise.all(
          customerIds.map(async (id) => {
            try {
              const customer = await getCustomer(id);
              return [id, customer.business_name] as const;
            } catch {
              return [id, `Cliente ${id.slice(0, 8)}`] as const;
            }
          }),
        );

        if (!active) return;

        const names = Object.fromEntries(customers);

        const sorted = [...data].sort((a, b) => {
          const first = a.created_at ? new Date(a.created_at).getTime() : 0;
          const second = b.created_at ? new Date(b.created_at).getTime() : 0;
          return second - first;
        });

        setOrders(sorted.map((order) => ({
          id: order.id,
          label: `${names[order.customer_id] ?? "Cliente"} · Orden ${order.id.slice(0, 8)} · ${STATUS_LABELS[order.status] ?? order.status}`,
        })));
      } catch (err) {
        if (active) {
          setOrderError(err instanceof Error ? err.message : "No se pudieron consultar las órdenes.");
        }
      } finally {
        if (active) setLoadingOrders(false);
      }
    }

    void loadOrders();

    return () => { active = false; };
  }, [orderId, reloadKey]);

  function selectFile(selected: File | null): void {
    setError(null);

    if (!selected) return;

    const validation = validateGeneralDocumentFile(selected);

    if (validation) {
      setFile(null);
      setError(validation);
      return;
    }

    setFile(selected);
  }

  async function handleSubmit(): Promise<void> {
    if (saving) return;

    setError(null);

    const targetOrderId = orderId ?? selectedOrder?.id;

    if (!targetOrderId) {
      setError("Selecciona la orden a la que pertenece el documento.");
      return;
    }

    if (!file) {
      setError("Selecciona un archivo.");
      return;
    }

    setSaving(true);

    try {
      await uploadGeneralOrderDocument(
        targetOrderId,
        documentType,
        file,
      );

      onUploaded(targetOrderId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir el documento.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      onClose={() => { if (!saving) onClose(); }}
    >
      <Box component="form" onSubmit={(event) => { event.preventDefault(); void handleSubmit(); }}>
        <DialogTitle>Subir documento de orden</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.5}>
            {error && <Alert severity="error">{error}</Alert>}
            {orderId ? (
              <Typography variant="body2" color="text.secondary">
                Orden {orderId.slice(0, 8)}
              </Typography>
            ) : (
              <>
                {orderError && (
                  <Alert
                    severity="error"
                    action={<Button size="small" color="inherit" onClick={() => setReloadKey((value) => value + 1)}>Reintentar</Button>}
                  >
                    {orderError}
                  </Alert>
                )}
                <Autocomplete
                  options={orders}
                  value={selectedOrder}
                  onChange={(_, value) => setSelectedOrder(value)}
                  getOptionLabel={(option) => option.label}
                  isOptionEqualToValue={(option, value) => option.id === value.id}
                  loading={loadingOrders}
                  loadingText="Cargando órdenes..."
                  noOptionsText="No se encontraron órdenes"
                  disabled={saving || loadingOrders}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Orden de trabajo"
                      placeholder="Buscar cliente u orden"
                      required
                    />
                  )}
                />
              </>
            )}

            <TextField
              select
              fullWidth
              label="Tipo de documento"
              value={documentType}
              onChange={(event) => setDocumentType(event.target.value as GeneralDocumentType)}
              disabled={saving}
            >
              {Object.entries(GENERAL_DOCUMENT_TYPES).map(([value, label]) => (
                <MenuItem key={value} value={value}>{label}</MenuItem>
              ))}
            </TextField>

            <Box sx={{ p: 2, border: "1px dashed", borderColor: "divider", borderRadius: 1.5 }}>
              <Stack spacing={1.5}>
                <Button
                  component="label"
                  variant="outlined"
                  startIcon={<UploadFileOutlined />}
                  disabled={saving}
                >
                  {file ? "Cambiar archivo" : "Seleccionar archivo"}
                  <input
                    hidden
                    type="file"
                    accept={GENERAL_DOCUMENT_ACCEPT}
                    disabled={saving}
                    onChange={(event) => {
                      selectFile(event.target.files?.[0] ?? null);
                      event.target.value = "";
                    }}
                  />
                </Button>

                {file && (
                  <Box>
                    <Typography sx={{ fontWeight: 500, overflowWrap: "anywhere" }}>{file.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {(file.size / 1024).toLocaleString("es-MX", { maximumFractionDigits: 1 })} KB
                    </Typography>
                    <Button size="small" color="inherit" disabled={saving} onClick={() => { setFile(null); setError(null); }}>
                      Quitar archivo
                    </Button>
                  </Box>
                )}

                <Typography variant="body2" color="text.secondary">
                  PDF, JPG, PNG o WEBP. Máximo 20 MB.
                </Typography>
              </Stack>
            </Box>

            <Typography variant="body2" color="text.secondary">
              Para comprobantes y facturas, adjunta el archivo desde el gasto o la factura correspondiente.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button color="inherit" disabled={saving} onClick={onClose}>Cancelar</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={saving || loadingOrders || !file || (!orderId && !selectedOrder)}
          >
            {saving ? <CircularProgress size={20} color="inherit" /> : "Subir documento"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
