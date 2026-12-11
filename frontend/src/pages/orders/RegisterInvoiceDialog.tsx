import { useEffect, useState } from "react";

import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import AttachFileOutlined from "@mui/icons-material/AttachFileOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";

import type { OrderDetail } from "./ordersApi";
import type { OrderInvoice, RegisterInvoiceRequest } from "./invoicesApi";

interface OrderSelection {
  orders: OrderDetail[];
  invoices: OrderInvoice[];
  customerNames: Record<string, string>;
  selectedOrderId: string;
  onSelectOrder: (orderId: string) => void;
}

interface Props {
  open: boolean;
  currency: string;
  onClose: () => void;
  onConfirm: (data: RegisterInvoiceRequest, files: File[]) => Promise<void>;
  orderSelection?: OrderSelection;
}

const MAX_FILE_SIZE = 20 * 1024 * 1024;

const ORDER_STATUS_LABELS: Record<string, string> = {
  CREATED: "Creada",
  IN_PROGRESS: "En proceso",
  DELIVERED: "Entregada",
  CANCELLED: "Cancelada",
};

const BILLING_STATUS_LABELS: Record<string, string> = {
  NOT_INVOICED: "Sin facturar",
  PARTIALLY_INVOICED: "Parcialmente facturada",
  FULLY_INVOICED: "Facturación completa",
  PAID: "Pagada",
};

function formatMoney(value: number, currency: string): string {
  return `${currency} ${value.toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function localToday(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fileIsValid(file: File, extension: "pdf" | "xml"): boolean {
  if (file.size === 0 || file.size > MAX_FILE_SIZE) return false;
  if (!file.name.toLowerCase().endsWith(`.${extension}`)) return false;
  const allowedTypes = extension === "pdf"
    ? ["", "application/pdf", "application/octet-stream"]
    : ["", "application/xml", "text/xml", "application/octet-stream"];
  return allowedTypes.includes(file.type.toLowerCase());
}

export default function RegisterInvoiceDialog({
  open,
  currency,
  onClose,
  onConfirm,
  orderSelection,
}: Props) {
  const [folio, setFolio] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(localToday);
  const [total, setTotal] = useState("");
  const [pdf, setPdf] = useState<File | null>(null);
  const [xml, setXml] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedOrderId = orderSelection?.selectedOrderId;
  const selectedOrder = orderSelection?.orders.find(
    (order) => order.id === selectedOrderId,
  ) ?? null;
  const effectiveCurrency = selectedOrder?.currency ?? currency;
  const orderValue = selectedOrder ? Number(selectedOrder.total) : 0;
  const matchingInvoices = orderSelection?.invoices.filter(
    (invoice) =>
      invoice.order_id === selectedOrderId &&
      invoice.status === "REGISTERED" &&
      invoice.currency === effectiveCurrency,
  ) ?? [];
  const invoiced = matchingInvoices.reduce(
    (sum, invoice) => sum + Number(invoice.total),
    0,
  );
  const remaining = Math.max(0, orderValue - invoiced);
  const progress = orderValue > 0
    ? Math.min(100, (invoiced / orderValue) * 100)
    : 0;
  const hasOtherCurrencyInvoices = orderSelection?.invoices.some(
    (invoice) =>
      invoice.order_id === selectedOrderId &&
      invoice.status === "REGISTERED" &&
      invoice.currency !== effectiveCurrency,
  ) ?? false;
  const isOrderUnavailable = Boolean(
    orderSelection && (
      !selectedOrder ||
      selectedOrder.status === "CANCELLED" ||
      selectedOrder.billing_status === "PAID" ||
      remaining < 0.01
    ),
  );

  useEffect(() => {
    if (!open) return;
    setFolio("");
    setInvoiceDate(localToday());
    setTotal("");
    setPdf(null);
    setXml(null);
    setError(null);
  }, [open]);

  useEffect(() => {
    if (!orderSelection) return;
    setTotal("");
    setError(null);
  }, [selectedOrderId]);

  async function handleSubmit(): Promise<void> {
    if (saving) return;

    const cleanFolio = folio.trim();
    const cleanTotal = total.trim();

    if (orderSelection && !selectedOrder) {
      setError("Selecciona la orden a la que pertenece la factura.");
      return;
    }

    if (isOrderUnavailable) {
      setError("La orden seleccionada no tiene saldo disponible para facturar.");
      return;
    }

    if (!cleanFolio) {
      setError("Ingresa el folio de la factura.");
      return;
    }

    if (!/^\d+(\.\d{1,2})?$/.test(cleanTotal) || Number(cleanTotal) <= 0) {
      setError("Ingresa un importe positivo con máximo dos decimales.");
      return;
    }

    if (orderSelection && !hasOtherCurrencyInvoices && Number(cleanTotal) > remaining + 0.001) {
      setError("El importe supera el monto pendiente por facturar de esta orden.");
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(invoiceDate)) {
      setError("Selecciona la fecha de la factura.");
      return;
    }

    if (pdf && !fileIsValid(pdf, "pdf")) {
      setError("El PDF debe ser válido, tener contenido y pesar máximo 20 MB.");
      return;
    }

    if (xml && !fileIsValid(xml, "xml")) {
      setError("El XML debe ser válido, tener contenido y pesar máximo 20 MB.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await onConfirm(
        {
          folio: cleanFolio,
          invoice_date: invoiceDate,
          total: cleanTotal,
          currency: effectiveCurrency,
        },
        [pdf, xml].filter((file): file is File => file !== null),
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo registrar la factura.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => { if (!saving) onClose(); }}
      fullWidth
      maxWidth={orderSelection ? "md" : "sm"}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        <DialogTitle>Registrar factura</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <DialogContentText>
              {orderSelection
                ? "Busca la orden, revisa su saldo y registra la factura con sus archivos."
                : "Registra una factura emitida al cliente y adjunta sus archivos, si los tienes."}
            </DialogContentText>

            {error && <Alert severity="error">{error}</Alert>}

            {orderSelection && (
              <Stack spacing={2}>
                <Autocomplete
                  options={orderSelection.orders}
                  value={selectedOrder}
                  onChange={(_, order) => {
                    orderSelection.onSelectOrder(order?.id ?? "");
                  }}
                  getOptionLabel={(order) =>
                    `${orderSelection.customerNames[order.customer_id] ?? `Cliente ${order.customer_id.slice(0, 8)}`} · Orden ${order.id.slice(0, 8)}`
                  }
                  isOptionEqualToValue={(option, value) => option.id === value.id}
                  filterOptions={(options, state) => {
                    const term = state.inputValue.trim().toLocaleLowerCase("es-MX");
                    if (!term) return options;
                    return options.filter((order) => {
                      const name = orderSelection.customerNames[order.customer_id] ?? "";
                      const searchable = `${name} ${order.id} ${order.currency}`;
                      return searchable.toLocaleLowerCase("es-MX").includes(term);
                    });
                  }}
                  noOptionsText="No se encontraron órdenes"
                  disabled={saving}
                  fullWidth
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Buscar orden por cliente o identificador"
                      placeholder="Escribe el nombre del cliente o la orden"
                      required
                    />
                  )}
                />

                {selectedOrder ? (
                  <Paper variant="outlined" sx={{ p: 2.5, bgcolor: "action.hover" }}>
                    <Stack spacing={2}>
                      <Stack
                        direction={{ xs: "column", sm: "row" }}
                        spacing={1}
                        sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}
                      >
                        <Box>
                          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                            {orderSelection.customerNames[selectedOrder.customer_id] ?? "Cliente no disponible"}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            Orden {selectedOrder.id.slice(0, 8)} · {ORDER_STATUS_LABELS[selectedOrder.status] ?? selectedOrder.status}
                          </Typography>
                        </Box>
                        <Typography variant="body2" color="text.secondary">
                          {BILLING_STATUS_LABELS[selectedOrder.billing_status] ?? selectedOrder.billing_status}
                        </Typography>
                      </Stack>

                      <Divider />

                      {selectedOrder.items.length > 0 && (
                        <Box>
                          <Typography variant="subtitle2" sx={{ fontWeight: 650, mb: 0.5 }}>
                            Conceptos de la orden
                          </Typography>
                          {selectedOrder.items.slice(0, 3).map((item) => (
                            <Typography
                              key={item.id}
                              variant="body2"
                              color="text.secondary"
                              sx={{ overflowWrap: "anywhere" }}
                            >
                              {item.description} · Cantidad: {item.quantity}
                            </Typography>
                          ))}
                          {selectedOrder.items.length > 3 && (
                            <Typography variant="caption" color="text.secondary">
                              Y {selectedOrder.items.length - 3} conceptos más.
                            </Typography>
                          )}
                        </Box>
                      )}

                      <Divider />

                      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" }, gap: 2 }}>
                        <Box>
                          <Typography variant="caption" color="text.secondary">Total de la orden</Typography>
                          <Typography sx={{ fontWeight: 650 }}>{formatMoney(orderValue, effectiveCurrency)}</Typography>
                        </Box>
                        <Box>
                          <Typography variant="caption" color="text.secondary">Ya facturado</Typography>
                          <Typography sx={{ fontWeight: 650 }}>{formatMoney(invoiced, effectiveCurrency)}</Typography>
                        </Box>
                        <Box>
                          <Typography variant="caption" color="text.secondary">Pendiente por facturar</Typography>
                          <Typography sx={{ fontWeight: 700 }}>{formatMoney(remaining, effectiveCurrency)}</Typography>
                        </Box>
                      </Box>

                      <Box>
                        <LinearProgress variant="determinate" value={progress} sx={{ height: 7, borderRadius: 2 }} />
                        <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: "block" }}>
                          {progress.toFixed(0)}% facturado · Se excluyen facturas canceladas
                        </Typography>
                      </Box>

                      {hasOtherCurrencyInvoices && (
                        <Alert severity="warning">
                          Esta orden tiene facturas en otra moneda. El saldo mostrado no incluye conversiones cambiarias; verifica los importes antes de continuar.
                        </Alert>
                      )}
                      {isOrderUnavailable && (
                        <Alert severity="warning">
                          Esta orden está cancelada, pagada o no tiene saldo pendiente. No se puede registrar otra factura desde este formulario.
                        </Alert>
                      )}
                    </Stack>
                  </Paper>
                ) : (
                  <Alert severity="info">
                    Selecciona una orden para ver el cliente, su total y lo que falta por facturar.
                  </Alert>
                )}
              </Stack>
            )}

            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Datos de la factura
            </Typography>

            <TextField
              label="Folio"
              value={folio}
              onChange={(event) => setFolio(event.target.value)}
              placeholder="Ej. FAC-001"
              required
              fullWidth
              disabled={saving || isOrderUnavailable}
            />

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                label={`Total facturado (${effectiveCurrency})`}
                type="number"
                value={total}
                onChange={(event) => setTotal(event.target.value)}
                required
                fullWidth
                disabled={saving || isOrderUnavailable}
                slotProps={{ htmlInput: { min: 0.01, step: 0.01 } }}
                helperText={orderSelection && selectedOrder ? `Disponible: ${formatMoney(remaining, effectiveCurrency)}` : undefined}
              />

              <TextField
                label="Fecha de factura"
                type="date"
                value={invoiceDate}
                onChange={(event) => setInvoiceDate(event.target.value)}
                required
                fullWidth
                disabled={saving || isOrderUnavailable}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Stack>

            <Divider />

            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Documentos de la factura (opcionales)
            </Typography>

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Button
                  component="label"
                  variant="outlined"
                  startIcon={<AttachFileOutlined />}
                  disabled={saving || isOrderUnavailable}
                  fullWidth
                >
                  Seleccionar PDF
                  <input
                    hidden
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={(event) => setPdf(event.target.files?.[0] ?? null)}
                  />
                </Button>
                {pdf && (
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", mt: 1 }}>
                    <Typography variant="body2" sx={{ overflowWrap: "anywhere", flex: 1 }}>
                      {pdf.name}
                    </Typography>
                    <Button size="small" color="inherit" disabled={saving} onClick={() => setPdf(null)}>
                      <CloseOutlined fontSize="small" />
                    </Button>
                  </Stack>
                )}
              </Box>

              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Button
                  component="label"
                  variant="outlined"
                  startIcon={<AttachFileOutlined />}
                  disabled={saving || isOrderUnavailable}
                  fullWidth
                >
                  Seleccionar XML
                  <input
                    hidden
                    type="file"
                    accept=".xml,application/xml,text/xml"
                    onChange={(event) => setXml(event.target.files?.[0] ?? null)}
                  />
                </Button>
                {xml && (
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", mt: 1 }}>
                    <Typography variant="body2" sx={{ overflowWrap: "anywhere", flex: 1 }}>
                      {xml.name}
                    </Typography>
                    <Button size="small" color="inherit" disabled={saving} onClick={() => setXml(null)}>
                      <CloseOutlined fontSize="small" />
                    </Button>
                  </Stack>
                )}
              </Box>
            </Stack>

            <Typography variant="caption" color="text.secondary">
              Puedes registrar la factura sin archivos y adjuntarlos después. Máximo 20 MB por archivo.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 1 }}>
          <Button onClick={onClose} color="inherit" disabled={saving}>
            Volver
          </Button>
          <Button type="submit" variant="contained" disabled={saving || isOrderUnavailable}>
            {saving ? "Registrando..." : "Registrar factura"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
