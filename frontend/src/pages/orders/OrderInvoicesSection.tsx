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
  LinearProgress,
  Paper,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";

import AddOutlined from "@mui/icons-material/AddOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import AttachFileOutlined from "@mui/icons-material/AttachFileOutlined";

import {
  cancelOrderInvoice,
  getOrderInvoices,
  registerOrderInvoice,
  type OrderInvoice,
  type RegisterInvoiceRequest,
} from "./invoicesApi";
import { uploadInvoiceDocument } from "./documentsApi";
import RegisterInvoiceDialog from "./RegisterInvoiceDialog";
import InvoiceDocumentsDialog from "./InvoiceDocumentsDialog";
import CorrectInvoiceDialog from "./CorrectInvoiceDialog";
import InvoiceCorrectionsDialog from "./InvoiceCorrectionsDialog";

interface Props {
  orderId: string;
  currency: string;
  orderTotal: string | number;
  billingStatus: string;
  canEdit: boolean;
  onChanged?: () => void | Promise<void>;
}

interface UploadWarning {
  invoice: OrderInvoice;
  failedFiles: string[];
}

function formatMoney(amount: number, currency: string): string {
  return `${currency} ${amount.toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateOnly(value: string): string {
  const datePart = value.slice(0, 10);
  const parts = datePart.split("-");
  if (parts.length !== 3) return value;
  const [year, month, day] = parts;
  return `${day}/${month}/${year}`;
}

export default function OrderInvoicesSection({
  orderId,
  currency,
  orderTotal,
  billingStatus,
  canEdit,
  onChanged,
}: Props) {
  const [invoices, setInvoices] = useState<OrderInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [invoiceForDocuments, setInvoiceForDocuments] = useState<OrderInvoice | null>(null);
  const [invoiceToCancel, setInvoiceToCancel] = useState<OrderInvoice | null>(null);
  const [correctionTarget, setCorrectionTarget] = useState<OrderInvoice | null>(null);
  const [historyTarget, setHistoryTarget] = useState<OrderInvoice | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [warning, setWarning] = useState<UploadWarning | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadInvoices(): Promise<void> {
      setLoading(true);
      setError(null);

      try {
        const data = await getOrderInvoices(orderId);
        if (!active) return;
        setInvoices(
          [...data].sort((a, b) =>
            b.invoice_date.localeCompare(a.invoice_date),
          ),
        );
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "No se pudieron consultar las facturas.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadInvoices();

    return () => {
      active = false;
    };
  }, [orderId, reloadKey]);

  async function notifyOrderChanged(): Promise<void> {
    try {
      await onChanged?.();
    } catch {
      setActionError(
        "La operación se guardó, pero no se pudo actualizar el estado de la orden. Recarga la página.",
      );
    }
  }

  const activeInvoices = invoices.filter(
    (invoice) => invoice.status !== "CANCELLED",
  );
  const matchingInvoices = activeInvoices.filter(
    (invoice) => invoice.currency === currency,
  );
  const billedTotal = matchingInvoices.reduce(
    (sum, invoice) => sum + Number(invoice.total),
    0,
  );
  const total = Number(orderTotal);
  const remaining = Math.max(0, total - billedTotal);
  const percentBilled = total > 0 ? Math.min(100, (billedTotal / total) * 100) : 0;
  const otherCurrencies = activeInvoices.some(
    (invoice) => invoice.currency !== currency,
  );

  async function handleRegister(
    data: RegisterInvoiceRequest,
    files: File[],
  ): Promise<void> {
    const registered = await registerOrderInvoice(orderId, data);
    const createdInvoice: OrderInvoice = {
      id: registered.id,
      order_id: orderId,
      folio: data.folio,
      invoice_date: data.invoice_date,
      total: data.total,
      currency: data.currency,
      status: "REGISTERED",
    };

    setReloadKey((value) => value + 1);
    setWarning(null);
    await notifyOrderChanged();

    const failedFiles: string[] = [];

    for (const file of files) {
      try {
        await uploadInvoiceDocument(orderId, registered.id, file);
      } catch {
        failedFiles.push(file.name);
      }
    }

    if (failedFiles.length > 0) {
      setSuccessMessage(null);
      setWarning({ invoice: createdInvoice, failedFiles });
      return;
    }

    setSuccessMessage(
      files.length > 0
        ? "Factura registrada y documentos adjuntados correctamente."
        : "Factura registrada correctamente.",
    );
  }

  async function handleCancel(): Promise<void> {
    if (!invoiceToCancel || cancelling) return;

    setCancelling(true);
    setActionError(null);

    try {
      await cancelOrderInvoice(invoiceToCancel.id);
      setInvoiceToCancel(null);
      setReloadKey((value) => value + 1);
      setSuccessMessage("Factura cancelada correctamente.");
      await notifyOrderChanged();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "No se pudo cancelar la factura.",
      );
    } finally {
      setCancelling(false);
    }
  }

  return (
    <Paper variant="outlined" sx={{ p: 3, mt: 3, width: "100%" }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Box>
          <Typography variant="h2">Facturación de la orden</Typography>
          <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
            {activeInvoices.length} facturas vigentes de {invoices.length} registradas
          </Typography>
        </Box>
        {canEdit && (
          <Button
            startIcon={<AddOutlined />}
            variant="contained"
            onClick={() => setCreateOpen(true)}
          >
            Registrar factura
          </Button>
        )}
      </Box>

      <Divider sx={{ my: 2 }} />

      {actionError && (
        <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setActionError(null)}>
          {actionError}
        </Alert>
      )}

      {warning && (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          onClose={() => setWarning(null)}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                setInvoiceForDocuments(warning.invoice);
                setWarning(null);
              }}
            >
              Ver archivos
            </Button>
          }
        >
          La factura «{warning.invoice.folio}» se registró correctamente, pero no se pudo confirmar
          la subida de: {warning.failedFiles.join(", ")}. No vuelvas a registrar la factura.
          Revisa sus documentos antes de intentar adjuntarlos nuevamente.
        </Alert>
      )}

      {otherCurrencies && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Hay facturas en otras monedas. Los importes del resumen solamente incluyen {currency},
          sin aplicar conversión cambiaria.
        </Alert>
      )}

      {billedTotal > total && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          El importe facturado supera el total actual de la orden. Revisa las facturas y las
          revisiones de la orden.
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
          <CircularProgress size={28} />
        </Box>
      ) : error ? (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => setReloadKey((value) => value + 1)}
            >
              Reintentar
            </Button>
          }
        >
          {error}
        </Alert>
      ) : (
        <>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" },
              gap: 2,
              mb: 2.5,
            }}
          >
            <Box>
              <Typography color="text.secondary" variant="body2">Total de la orden</Typography>
              <Typography sx={{ fontWeight: 600, fontSize: 18 }}>
                {formatMoney(total, currency)}
              </Typography>
            </Box>
            <Box>
              <Typography color="text.secondary" variant="body2">Total facturado vigente</Typography>
              <Typography sx={{ fontWeight: 600, fontSize: 18 }}>
                {formatMoney(billedTotal, currency)}
              </Typography>
            </Box>
            <Box>
              <Typography color="text.secondary" variant="body2">Por facturar</Typography>
              <Typography sx={{ fontWeight: 600, fontSize: 18 }}>
                {formatMoney(remaining, currency)}
              </Typography>
            </Box>
          </Box>

          <LinearProgress variant="determinate" value={percentBilled} sx={{ height: 8, borderRadius: 5, mb: 1 }} />
          <Typography color="text.secondary" variant="caption">
            {percentBilled.toLocaleString("es-MX", { maximumFractionDigits: 1 })}% del total facturado
          </Typography>

          <Divider sx={{ my: 2 }} />

          {invoices.length === 0 ? (
            <Typography color="text.secondary" sx={{ py: 2 }}>
              Esta orden todavía no tiene facturas registradas.
            </Typography>
          ) : (
            <TableContainer sx={{ overflowX: "auto" }}>
              <Table sx={{ minWidth: 760 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Folio</TableCell>
                    <TableCell>Fecha</TableCell>
                    <TableCell>Estado</TableCell>
                    <TableCell align="right">Importe</TableCell>
                    <TableCell align="center">Documentos</TableCell>
                    <TableCell align="center">Historial</TableCell>
                    {canEdit && <TableCell align="center">Acciones</TableCell>}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {invoices.map((invoice) => (
                    <TableRow key={invoice.id} hover>
                      <TableCell>
                        <Typography
                          sx={{
                            fontWeight: invoice.status === "CANCELLED" ? 400 : 600,
                            textDecoration: invoice.status === "CANCELLED" ? "line-through" : "none",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {invoice.folio}
                        </Typography>
                      </TableCell>
                      <TableCell>{formatDateOnly(invoice.invoice_date)}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          variant="outlined"
                          label={invoice.status === "CANCELLED" ? "Cancelada" : "Vigente"}
                          color={invoice.status === "CANCELLED" ? "default" : "success"}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        {formatMoney(Number(invoice.total), invoice.currency)}
                      </TableCell>
                      <TableCell align="center">
                        <Button
                          startIcon={<AttachFileOutlined />}
                          size="small"
                          onClick={() => setInvoiceForDocuments(invoice)}
                        >
                          Ver archivos
                        </Button>
                      </TableCell>
                      <TableCell align="center">
                        <Button
                          size="small"
                          startIcon={<HistoryOutlined />}
                          onClick={() => setHistoryTarget(invoice)}
                        >
                          Historial
                        </Button>
                      </TableCell>
                      {canEdit && (
                        <TableCell align="center">
                          {invoice.status !== "CANCELLED" && (
                            <Stack direction="row" spacing={1} sx={{ justifyContent: "center" }}>
                              <Button
                                size="small"
                                startIcon={<EditOutlined />}
                                onClick={() => setCorrectionTarget(invoice)}
                              >
                                Corregir
                              </Button>
                              <Button
                                size="small"
                                color="error"
                                onClick={() => {
                                  setActionError(null);
                                  setInvoiceToCancel(invoice);
                                }}
                              >
                                Cancelar
                              </Button>
                            </Stack>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </>
      )}

      <RegisterInvoiceDialog
        open={createOpen}
        currency={currency}
        onClose={() => setCreateOpen(false)}
        onConfirm={handleRegister}
      />

      <CorrectInvoiceDialog
        open={Boolean(correctionTarget)}
        invoice={correctionTarget}
        isOrderPaid={billingStatus === "PAID"}
        onClose={() => setCorrectionTarget(null)}
        onSaved={async () => {
          setReloadKey((value) => value + 1);
          setSuccessMessage("Corrección registrada correctamente.");
          await notifyOrderChanged();
        }}
      />

      <InvoiceCorrectionsDialog
        open={Boolean(historyTarget)}
        invoiceId={historyTarget?.id ?? null}
        invoiceFolio={historyTarget?.folio ?? ""}
        onClose={() => setHistoryTarget(null)}
      />

      <InvoiceDocumentsDialog
        open={Boolean(invoiceForDocuments)}
        orderId={orderId}
        invoiceId={invoiceForDocuments?.id ?? null}
        invoiceFolio={invoiceForDocuments?.folio ?? ""}
        canUpload={canEdit}
        onClose={() => setInvoiceForDocuments(null)}
      />

      <Dialog
        open={Boolean(invoiceToCancel)}
        onClose={() => { if (!cancelling) setInvoiceToCancel(null); }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Cancelar factura</DialogTitle>
        <DialogContent>
          <DialogContentText>
            ¿Quieres cancelar la factura «{invoiceToCancel?.folio}»? Permanecerá visible
            en el historial, pero dejará de sumarse al total facturado.
          </DialogContentText>
          {actionError && <Alert severity="error" sx={{ mt: 2 }}>{actionError}</Alert>}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button color="inherit" disabled={cancelling} onClick={() => setInvoiceToCancel(null)}>
            Volver
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={cancelling}
            onClick={() => void handleCancel()}
          >
            {cancelling ? "Cancelando..." : "Confirmar cancelación"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(successMessage)}
        autoHideDuration={3500}
        onClose={() => setSuccessMessage(null)}
        message={successMessage}
      />
    </Paper>
  );
}
