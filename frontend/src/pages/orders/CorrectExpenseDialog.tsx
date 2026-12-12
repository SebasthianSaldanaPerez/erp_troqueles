import { useEffect, useState } from "react";

import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import type { Supplier } from "../suppliers/types";
import { EXPENSE_CATEGORY_LABELS, type ExpenseCategory } from "./expensesApi";
import {
  correctExpense,
  type ExpenseForCorrection,
} from "./expenseCorrectionsApi";

interface Props {
  open: boolean;
  expense: ExpenseForCorrection | null;
  suppliers: Supplier[];
  onClose: () => void;
  onSaved: () => void;
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function formatMoney(value: string | number, currency: string): string {
  return `${currency} ${Number(value).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function CorrectExpenseDialog({
  open,
  expense,
  suppliers,
  onClose,
  onSaved,
}: Props) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("MATERIAL");
  const [expenseDate, setExpenseDate] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !expense) return;
    setDescription(expense.description);
    setAmount(String(expense.amount));
    setCategory(expense.category);
    setExpenseDate(expense.expense_date.slice(0, 10));
    setSupplierId(expense.supplier_id ?? "");
    setNotes(expense.notes ?? "");
    setReason("");
    setError(null);
  }, [open, expense]);

  const cleanDescription = description.trim();
  const cleanNotes = notes.trim() || null;
  const originalNotes = expense?.notes?.trim() || null;

  const hasChanges = expense !== null && (
    cleanDescription !== expense.description ||
    Number(amount) !== Number(expense.amount) ||
    category !== expense.category ||
    expenseDate !== expense.expense_date.slice(0, 10) ||
    (supplierId || null) !== expense.supplier_id ||
    cleanNotes !== originalNotes
  );

  const sortedSuppliers = [...suppliers].sort((a, b) =>
    a.name.localeCompare(b.name, "es-MX"),
  );
  const selectedMissing = Boolean(
    supplierId && !sortedSuppliers.some((supplier) => supplier.id === supplierId),
  );

  async function handleSubmit(): Promise<void> {
    if (!expense || saving || expense.status !== "REGISTERED") return;

    if (!cleanDescription || cleanDescription.length > 500) {
      setError("La descripción debe tener entre 1 y 500 caracteres.");
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(amount.trim()) || Number(amount) <= 0) {
      setError("Ingresa un importe positivo con máximo dos decimales.");
      return;
    }
    if (!validDate(expenseDate)) {
      setError("Selecciona una fecha válida.");
      return;
    }
    if (!hasChanges) {
      setError("Modifica al menos un dato del gasto.");
      return;
    }
    const cleanReason = reason.trim();
    if (!cleanReason || cleanReason.length > 1000) {
      setError("Escribe un motivo obligatorio de hasta 1000 caracteres.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await correctExpense(expense.id, {
        description: cleanDescription,
        amount: amount.trim(),
        category,
        expense_date: expenseDate,
        supplier_id: supplierId || null,
        notes: cleanNotes,
        reason: cleanReason,
      });
      onClose();
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo corregir el gasto.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => { if (!saving) onClose(); }}
      fullWidth
      maxWidth="sm"
    >
      <Box
        component="form"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        <DialogTitle>Corregir gasto</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Corrige errores de captura. La moneda y la orden original no cambian;
              se conservará un historial de los valores anteriores.
            </Typography>
            {error && <Alert severity="error">{error}</Alert>}
            {expense && (
              <Alert severity="info">
                Importe actual: {formatMoney(expense.amount, expense.currency)}
              </Alert>
            )}
            <TextField
              label="Descripción"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 500 } }}
              required
              fullWidth
              disabled={saving}
            />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                label={`Importe (${expense?.currency ?? ""})`}
                type="number"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                slotProps={{ htmlInput: { min: 0.01, step: 0.01 } }}
                required
                fullWidth
                disabled={saving}
              />
              <TextField
                label="Fecha del gasto"
                type="date"
                value={expenseDate}
                onChange={(event) => setExpenseDate(event.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                required
                fullWidth
                disabled={saving}
              />
            </Stack>
            <TextField
              select
              label="Categoría"
              value={category}
              onChange={(event) => setCategory(event.target.value as ExpenseCategory)}
              required
              fullWidth
              disabled={saving}
            >
              {Object.entries(EXPENSE_CATEGORY_LABELS).map(([value, label]) => (
                <MenuItem value={value} key={value}>{label}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Proveedor (opcional)"
              value={supplierId}
              onChange={(event) => setSupplierId(event.target.value)}
              fullWidth
              disabled={saving}
            >
              <MenuItem value="">Sin proveedor</MenuItem>
              {selectedMissing && (
                <MenuItem value={supplierId}>Proveedor anterior no disponible</MenuItem>
              )}
              {sortedSuppliers.map((supplier) => (
                <MenuItem key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Notas (opcional)"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              multiline
              minRows={2}
              fullWidth
              disabled={saving}
            />
            <TextField
              label="Motivo de corrección"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 1000 } }}
              multiline
              minRows={3}
              helperText={`${reason.trim().length}/1000 caracteres`}
              required
              fullWidth
              disabled={saving}
              placeholder="Ej. Se capturó mal el importe; se verificó contra el comprobante."
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 1 }}>
          <Button color="inherit" onClick={onClose} disabled={saving}>Volver</Button>
          <Button type="submit" variant="contained" disabled={saving || !expense || !hasChanges}>
            {saving ? "Guardando..." : "Guardar corrección"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
