import { useEffect, useState } from "react";

import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import AttachFileOutlined from "@mui/icons-material/AttachFileOutlined";
import {
  EXPENSE_DOCUMENT_ACCEPT,
  validateExpenseDocumentFile,
} from "../orders/documentsApi";

import type { Supplier } from "../suppliers/types";
import {
  EXPENSE_CATEGORY_LABELS,
  type ExpenseCategory,
  type RegisterExpenseRequest,
} from "../orders/expensesApi";

interface Props {
  open: boolean;
  suppliers: Supplier[];
  onClose: () => void;
  onConfirm: (data: RegisterExpenseRequest, file: File | null) => Promise<void>;
}

function localToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((x) => x.type === "year")?.value;
  const month = parts.find((x) => x.type === "month")?.value;
  const day = parts.find((x) => x.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

export default function RegisterGeneralExpenseDialog({
  open,
  suppliers,
  onClose,
  onConfirm,
}: Props) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("MXN");
  const [category, setCategory] = useState<ExpenseCategory>("OTHER");
  const [expenseDate, setExpenseDate] = useState(localToday);
  const [supplierId, setSupplierId] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDescription("");
    setAmount("");
    setCurrency("MXN");
    setCategory("OTHER");
    setExpenseDate(localToday());
    setSupplierId("");
    setNotes("");
    setFile(null);
    setError(null);
  }, [open]);

  const activeSuppliers = suppliers
    .filter((supplier) => !("status" in supplier) || supplier.status === "ACTIVE")
    .sort((a, b) => a.name.localeCompare(b.name, "es-MX"));

  async function handleSubmit(): Promise<void> {
    const cleanAmount = amount.trim();

    if (!description.trim()) {
      setError("Ingresa la descripción del gasto.");
      return;
    }

    if (!/^\d+(\.\d{1,2})?$/.test(cleanAmount) || Number(cleanAmount) <= 0) {
      setError("Ingresa un importe positivo con máximo dos decimales.");
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate)) {
      setError("Selecciona una fecha válida.");
      return;
    }

    if (file) {
      const validationError = validateExpenseDocumentFile(file);
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    if (saving) return;

    setSaving(true);
    setError(null);

    try {
      await onConfirm({
        description: description.trim(),
        amount: cleanAmount,
        currency,
        category,
        expense_date: expenseDate,
        supplier_id: supplierId || null,
        notes: notes.trim() || null,
      }, file);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo registrar el gasto.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} fullWidth maxWidth="sm">
      <form onSubmit={(event) => { event.preventDefault(); void handleSubmit(); }}>
        <DialogTitle>Registrar gasto general</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <DialogContentText>
              Registra gastos de operación que no pertenecen a una orden específica.
            </DialogContentText>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Descripción"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Ej. Electricidad del taller"
              fullWidth required disabled={saving}
            />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                label="Importe"
                type="number"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                slotProps={{ htmlInput: { min: 0.01, step: 0.01 } }}
                fullWidth required disabled={saving}
              />
              <TextField select label="Moneda" value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                sx={{ minWidth: 110 }} disabled={saving}>
                <MenuItem value="MXN">MXN</MenuItem>
                <MenuItem value="USD">USD</MenuItem>
              </TextField>
            </Stack>
            <TextField
              label="Fecha del gasto"
              type="date"
              value={expenseDate}
              onChange={(event) => setExpenseDate(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              required fullWidth disabled={saving}
            />
            <TextField
              select label="Categoría" value={category}
              onChange={(event) => setCategory(event.target.value as ExpenseCategory)}
              fullWidth required disabled={saving}
            >
              {Object.entries(EXPENSE_CATEGORY_LABELS).map(([value, label]) => (
                <MenuItem key={value} value={value}>{label}</MenuItem>
              ))}
            </TextField>
            <TextField
              select label="Proveedor (opcional)" value={supplierId}
              onChange={(event) => setSupplierId(event.target.value)}
              fullWidth disabled={saving}
            >
              <MenuItem value="">Sin proveedor</MenuItem>
              {activeSuppliers.map((supplier) => (
                <MenuItem value={supplier.id} key={supplier.id}>{supplier.name}</MenuItem>
              ))}
            </TextField>
            <TextField
              label="Notas (opcional)" value={notes}
              onChange={(event) => setNotes(event.target.value)}
              multiline minRows={2} fullWidth disabled={saving}
            />
            <Box sx={{ border: 1, borderColor: "divider", borderRadius: 1, p: 2 }}>
              <Stack spacing={1}>
                <Typography sx={{ fontWeight: 600 }}>Comprobante (opcional)</Typography>
                <Button
                  component="label"
                  variant="outlined"
                  startIcon={<AttachFileOutlined />}
                  disabled={saving}
                >
                  {file ? "Cambiar comprobante" : "Seleccionar comprobante"}
                  <input
                    type="file"
                    accept={EXPENSE_DOCUMENT_ACCEPT}
                    hidden
                    disabled={saving}
                    onChange={(event) => {
                      const selected = event.target.files?.[0];
                      event.target.value = "";
                      if (!selected) return;
                      const validationError = validateExpenseDocumentFile(selected);
                      setFile(selected);
                      setError(validationError);
                    }}
                  />
                </Button>
                {file && (
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <Typography variant="body2" sx={{ flex: 1, overflowWrap: "anywhere" }}>
                      {file.name}
                    </Typography>
                    <Button size="small" disabled={saving} onClick={() => { setFile(null); setError(null); }}>
                      Quitar
                    </Button>
                  </Stack>
                )}
                <Typography variant="caption" color="text.secondary">
                  PDF, JPG, PNG o WEBP, máximo 20 MB. También puedes adjuntar archivos después.
                </Typography>
              </Stack>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 1 }}>
          <Button color="inherit" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? "Registrando..." : "Registrar gasto"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
