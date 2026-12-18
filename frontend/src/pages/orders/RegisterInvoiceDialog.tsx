import { useEffect, useMemo, useState } from "react";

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
import { getInvoiceOrderBalances, isOrderBillable } from "./invoiceOrderEligibility";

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
  const selectionOrders = orderSelection?.orders;
  const selectionInvoices = orderSelection?.invoices;
  const balances = useMemo(
    () => getInvoiceOrderBalances(selectionOrders ?? [], selectionInvoices ?? []),
    [selectionOrders, selectionInvoices],
  );
  const billableOrders = useMemo(
    () => (selectionOrders ?? []).filter((order) => isOrderBillable(order, balances.get(order.id))),
    [selectionOrders, balances],
  );
  const selectedOrder = billableOrders.find(
    (order) => order.id === selectedOrderId,
  ) ?? null;
  const selectedBalance = selectedOrder ? balances.get(selectedOrder.id) : undefined;
  const effectiveCurrency = selectedOrder?.currency ?? currency;
  const orderValue = selectedBalance?.total ?? 0;
  const invoiced = selectedBalance?.invoiced ?? 0;
  const remainingCents = selectedBalance?.remainingCents ?? 0;
  const remaining = remainingCents / 100;
  const progress = orderValue > 0
    ? Math.min(100, (invoiced / orderValue) * 100)
    : 0;
  const isOrderUnavailable = Boolean(orderSelection && !selectedOrder);

  function getOrderOptionLabel(order: OrderDetail): string {
    const customer = orderSelection?.customerNames[order.customer_id]
      ?? `Cliente ${order.customer_id.slice(0, 8)}`;
    const status = ORDER_STATUS_LABELS[order.status] ?? order.status;
    const billing = BILLING_STATUS_LABELS[order.billing_status] ?? order.billing_status;
    const balance = (balances.get(order.id)?.remainingCents ?? 0) / 100;
    return `${customer} · Orden ${order.id.slice(0, 8)} · ${status} · ${billing} · Pendiente: ${formatMoney(balance, order.currency)}`;
  }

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
    setFolio("");
    setTotal("");
    setPdf(null);
    setXml(null);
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

    if (!cleanFolio) {
      setError("Ingresa el folio de la factura.");
      return;
    }

    if (!/^\d+(\.\d{1,2})?$/.test(cleanTotal) || Number(cleanTotal) <= 0 || !Number.isSafeInteger(Math.round(Number(cleanTotal) * 100))) {
      setError("Ingresa un importe positivo con máximo dos decimales.");
      return;
    }

    if (orderSelection && Math.round(Number(cleanTotal) * 100) > remainingCents) {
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
                ? "Selecciona una orden sin facturar o parcialmente facturada con saldo disponible."
                : "Registra una factura emitida al cliente y adjunta sus archivos, si los tienes."}
            </DialogContentText>

            {error && <Alert severity="error">{error}</Alert>}

            {orderSelection && (
              <Stack spacing={2}>
                <Autocomplete
                  options={billableOrders}
                  value={selectedOrder}
                  onChange={(_, order) => {
                    orderSelection.onSelectOrder(order?.id ?? "");
                  }}
                  getOptionLabel={getOrderOptionLabel}
                  renderOption={(props, order) => {
                    const { key, ...optionProps } = props;
                    return (
                      <li key={key} {...optionProps}>
                        <Box sx={{ width: "100%", py: 0.5, minWidth: 0 }}>
                          <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                            {orderSelection.customerNames[order.customer_id] ?? `Cliente ${order.customer_id.slice(0, 8)}`}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            Orden {order.id.slice(0, 8)} · {ORDER_STATUS_LABELS[order.status] ?? order.status}
                          </Typography>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {BILLING_STATUS_LABELS[order.billing_status] ?? order.billing_status}
                            {" · "}Pendiente: {formatMoney((balances.get(order.id)?.remainingCents ?? 0) / 100, order.currency)}
                          </Typography>
                        </Box>
                      </li>
                    );
                  }}
                  isOptionEqualToValue={(option, value) => option.id === value.id}
                  filterOptions={(options, state) => {
                    const term = state.inputValue.trim().toLocaleLowerCase("es-MX");
                    if (!term) return options;
                    return options.filter((order) => {
                      const searchable = `${getOrderOptionLabel(order)} ${order.id}`;
                      return searchable.toLocaleLowerCase("es-MX").includes(term);
                    });
                  }}
                  noOptionsText="No se encontraron órdenes pendientes de facturar"
                  disabled={saving}
                  fullWidth
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Orden pendiente de facturar"
                      placeholder="Buscar cliente, orden o estado"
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

                    </Stack>
                  </Paper>
                ) : (
                  <Alert severity="info">
                    {billableOrders.length === 0
                      ? "No hay órdenes disponibles para facturar."
                      : "Selecciona una orden para consultar su saldo y registrar la factura."}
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
                    key={selectedOrderId ?? "pdf"}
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
                    key={selectedOrderId ?? "xml"}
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
