import { useEffect, useState } from "react";

import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import {
  correctInvoice,
  type OrderInvoice,
} from "./invoicesApi";

interface Props {
  open: boolean;
  invoice: OrderInvoice | null;
  isOrderPaid: boolean;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

function formatMoney(value: string | number, currency: string): string {
  return `${currency} ${Number(value).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function CorrectInvoiceDialog({
  open,
  invoice,
  isOrderPaid,
  onClose,
  onSaved,
}: Props) {
  const [folio, setFolio] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [total, setTotal] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !invoice) return;
    setFolio(invoice.folio);
    setInvoiceDate(invoice.invoice_date.slice(0, 10));
    setTotal(String(invoice.total));
    setReason("");
    setError(null);
  }, [open, invoice]);

  const amountChanged = invoice !== null &&
    Number(total) !== Number(invoice.total);
  const hasChanges = invoice !== null && (
    folio.trim() !== invoice.folio ||
    invoiceDate !== invoice.invoice_date.slice(0, 10) ||
    amountChanged
  );

  async function handleSubmit(): Promise<void> {
    if (!invoice || saving) return;

    const newFolio = folio.trim();
    const newReason = reason.trim();
    const newTotal = total.trim();

    if (!newFolio) {
      setError("Escribe el folio de la factura.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(invoiceDate) ||
        Number.isNaN(new Date(`${invoiceDate}T12:00:00Z`).getTime())) {
      setError("Selecciona una fecha válida.");
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(newTotal) || Number(newTotal) <= 0) {
      setError("Ingresa un importe positivo con máximo dos decimales.");
      return;
    }
    if (isOrderPaid && amountChanged) {
      setError("La orden está pagada. Solamente puedes corregir folio o fecha.");
      return;
    }
    if (!hasChanges) {
      setError("Modifica al menos un dato de la factura.");
      return;
    }
    if (!newReason || newReason.length > 1000) {
      setError("Escribe un motivo de corrección de hasta 1000 caracteres.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await correctInvoice(invoice.id, {
        folio: newFolio,
        invoice_date: invoiceDate,
        total: newTotal,
        reason: newReason,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo corregir la factura.");
      setSaving(false);
      return;
    }

    try {
      await onSaved();
    } catch {
      setError("La corrección se guardó, pero la pantalla no pudo actualizarse. Recarga la página.");
      setSaving(false);
      onClose();
      return;
    }

    setSaving(false);
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={() => { if (!saving) onClose(); }}
      fullWidth
      maxWidth="sm"
    >
      <Box component="form" onSubmit={(event) => { event.preventDefault(); void handleSubmit(); }}>
        <DialogTitle>Corregir captura de factura</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Corrige los datos registrados en el ERP. La factura y sus documentos
              conservan el mismo identificador.
            </Typography>
            {error && <Alert severity="error">{error}</Alert>}
            <Alert severity="info">
              Los PDF/XML adjuntos no se modifican automáticamente. Verifica que
              los datos corregidos coincidan con los comprobantes originales.
            </Alert>
            {isOrderPaid && (
              <Alert severity="warning">
                Esta orden ya está pagada. El importe no puede modificarse;
                solamente puedes corregir folio o fecha.
              </Alert>
            )}
            <TextField
              label="Folio"
              value={folio}
              onChange={(event) => setFolio(event.target.value)}
              disabled={saving}
              required
              fullWidth
            />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                label={`Importe (${invoice?.currency ?? ""})`}
                type="number"
                value={total}
                onChange={(event) => setTotal(event.target.value)}
                disabled={saving || isOrderPaid}
                slotProps={{ htmlInput: { min: 0.01, step: 0.01 } }}
                helperText={invoice ? `Importe anterior: ${formatMoney(invoice.total, invoice.currency)}` : ""}
                required
                fullWidth
              />
              <TextField
                label="Fecha de la factura"
                type="date"
                value={invoiceDate}
                onChange={(event) => setInvoiceDate(event.target.value)}
                disabled={saving}
                slotProps={{ inputLabel: { shrink: true } }}
                required
                fullWidth
              />
            </Stack>
            <TextField
              label="Motivo de corrección"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              multiline
              minRows={3}
              slotProps={{ htmlInput: { maxLength: 1000 } }}
              helperText={`${reason.trim().length}/1000 caracteres`}
              required
              fullWidth
              disabled={saving}
              placeholder="Ej. El importe se capturó incorrectamente; se verificó contra el PDF."
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 1 }}>
          <Button color="inherit" disabled={saving} onClick={onClose}>Volver</Button>
          <Button type="submit" variant="contained" disabled={saving || !invoice || !hasChanges}>
            {saving ? "Guardando..." : "Guardar corrección"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
