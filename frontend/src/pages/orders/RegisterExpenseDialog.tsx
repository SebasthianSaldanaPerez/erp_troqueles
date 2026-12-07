import { useEffect, useState } from "react";

import {
  Alert,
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
import CloseOutlined from "@mui/icons-material/CloseOutlined";

import type { Supplier } from "../suppliers/types";

import {
  EXPENSE_CATEGORY_LABELS,
  type ExpenseCategory,
  type RegisterExpenseRequest,
} from "./expensesApi";

interface Props {
  open: boolean;
  currency: string;
  suppliers: Supplier[];
  suppliersLoading: boolean;
  suppliersError: string | null;
  onRetrySuppliers: () => void;
  onClose: () => void;
  onConfirm: (data: RegisterExpenseRequest, file: File | null) => Promise<void>;
}

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const ALLOWED_FILE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
];

function localToday(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function RegisterExpenseDialog({
  open,
  currency,
  suppliers,
  suppliersLoading,
  suppliersError,
  onRetrySuppliers,
  onClose,
  onConfirm,
}: Props) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("MATERIAL");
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
    setCategory("MATERIAL");
    setExpenseDate(localToday());
    setSupplierId("");
    setNotes("");
    setFile(null);
    setError(null);
  }, [open]);

  const selectableSuppliers = suppliers
    .filter(
      (supplier) =>
        !("status" in supplier) || supplier.status === "ACTIVE",
    )
    .sort((a, b) => a.name.localeCompare(b.name, "es-MX"));

  async function handleSubmit(): Promise<void> {
    const cleanDescription = description.trim();
    const cleanAmount = amount.trim();

    if (!cleanDescription) {
      setError("Escribe la descripción del gasto.");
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
      if (file.size === 0 || file.size > MAX_FILE_SIZE) {
        setError("El comprobante debe tener contenido y pesar como máximo 20 MB.");
        return;
      }

      if (!ALLOWED_FILE_TYPES.includes(file.type.toLowerCase())) {
        setError("El comprobante debe ser PDF, JPG, PNG o WEBP.");
        return;
      }
    }

    if (saving) return;

    setSaving(true);
    setError(null);

    try {
      await onConfirm({
        description: cleanDescription,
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
        err instanceof Error
          ? err.message
          : "No se pudo registrar el gasto.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!saving) onClose();
      }}
      fullWidth
      maxWidth="sm"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        <DialogTitle>Registrar gasto</DialogTitle>

        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <DialogContentText>
              Registra los costos asociados a esta orden de trabajo.
            </DialogContentText>

            {error && <Alert severity="error">{error}</Alert>}

            <TextField
              label="Descripción"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              required
              fullWidth
              disabled={saving}
              placeholder="Ej. Acero para fabricación del troquel"
            />

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                label={`Importe (${currency})`}
                type="number"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                required
                fullWidth
                disabled={saving}
                slotProps={{ htmlInput: { min: 0.01, step: 0.01 } }}
              />

              <TextField
                label="Fecha del gasto"
                type="date"
                value={expenseDate}
                onChange={(event) => setExpenseDate(event.target.value)}
                required
                fullWidth
                disabled={saving}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Stack>

            <TextField
              select
              label="Categoría"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as ExpenseCategory)
              }
              required
              fullWidth
              disabled={saving}
            >
              {Object.entries(EXPENSE_CATEGORY_LABELS).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>

            {suppliersError && (
              <Alert
                severity="warning"
                action={
                  <Button
                    color="inherit"
                    size="small"
                    onClick={onRetrySuppliers}
                    disabled={suppliersLoading}
                  >
                    Reintentar
                  </Button>
                }
              >
                No se pudieron cargar los proveedores. Puedes registrar el gasto sin proveedor.
              </Alert>
            )}

            <TextField
              select
              label="Proveedor (opcional)"
              value={supplierId}
              onChange={(event) => setSupplierId(event.target.value)}
              fullWidth
              disabled={saving || suppliersLoading}
              helperText={
                suppliersLoading
                  ? "Cargando proveedores..."
                  : !suppliersError && selectableSuppliers.length === 0
                    ? "No hay proveedores activos. Puedes registrar el gasto sin proveedor."
                    : "Selecciona el proveedor del comprobante, si corresponde."
              }
            >
              <MenuItem value="">Sin proveedor</MenuItem>
              {selectableSuppliers.map((supplier) => (
                <MenuItem key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </MenuItem>
              ))}
            </TextField>

            <Stack spacing={1}>
              <Typography variant="subtitle2">
                Comprobante (opcional)
              </Typography>

              <Button
                component="label"
                variant="outlined"
                startIcon={<AttachFileOutlined />}
                disabled={saving}
                sx={{ alignSelf: "flex-start" }}
              >
                Seleccionar comprobante
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  hidden
                  onChange={(event) => {
                    setFile(event.target.files?.[0] ?? null);
                    event.target.value = "";
                    setError(null);
                  }}
                />
              </Button>

              {file && (
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <Typography
                    variant="body2"
                    sx={{ overflowWrap: "anywhere", flex: 1, minWidth: 0 }}
                  >
                    {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                  </Typography>
                  <Button
                    size="small"
                    color="inherit"
                    startIcon={<CloseOutlined />}
                    disabled={saving}
                    onClick={() => setFile(null)}
                  >
                    Quitar
                  </Button>
                </Stack>
              )}

              <Typography variant="caption" color="text.secondary">
                PDF, JPG, PNG o WEBP. Máximo 20 MB. También podrás adjuntar más archivos después de registrar el gasto.
              </Typography>
            </Stack>

            <TextField
              label="Notas (opcional)"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              multiline
              minRows={3}
              fullWidth
              disabled={saving}
            />
          </Stack>
        </DialogContent>

        <DialogActions sx={{ p: 3, pt: 1 }}>
          <Button color="inherit" disabled={saving} onClick={onClose}>
            Volver
          </Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? (file ? "Registrando y adjuntando..." : "Registrando...") : "Registrar gasto"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
