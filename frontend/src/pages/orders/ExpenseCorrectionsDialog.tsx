import { useEffect, useState } from "react";

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";

import { getUserDisplay } from "../../api/usersApi";
import { formatDateTime } from "../../utils/formatDateTime";
import { getSupplier } from "../suppliers/suppliersApi";
import { EXPENSE_CATEGORY_LABELS } from "./expensesApi";
import {
  getExpenseCorrections,
  type ExpenseCorrection,
} from "./expenseCorrectionsApi";

interface Props {
  open: boolean;
  expenseId: string | null;
  expenseDescription: string;
  onClose: () => void;
}

function formatDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split("-");
  return year && month && day ? `${day}/${month}/${year}` : value;
}

function formatMoney(value: string | number, currency: string): string {
  return `${currency} ${Number(value).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatNotes(value: string | null): string {
  return value?.trim() || "Sin notas";
}

export default function ExpenseCorrectionsDialog({
  open,
  expenseId,
  expenseDescription,
  onClose,
}: Props) {
  const [corrections, setCorrections] = useState<ExpenseCorrection[]>([]);
  const [userNames, setUserNames] = useState<Record<string, string>>({});
  const [supplierNames, setSupplierNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!open || !expenseId) return;
    let active = true;

    async function load(): Promise<void> {
      setLoading(true);
      setError(null);
      setCorrections([]);
      try {
        const data = await getExpenseCorrections(expenseId!);
        if (!active) return;
        setCorrections([...data].sort((a, b) =>
          (b.corrected_at ?? "").localeCompare(a.corrected_at ?? ""),
        ));

        const ids = [...new Set(data.map((item) => item.corrected_by))];
        const supplierIds = [...new Set(data.flatMap((item) => [
          item.old_supplier_id,
          item.new_supplier_id,
        ]).filter((id): id is string => id !== null))];

        const [people, providers] = await Promise.all([
          Promise.all(ids.map(async (id) => {
            try {
              const user = await getUserDisplay(id);
              return [id, user.name] as const;
            } catch {
              return [id, "Usuario no disponible"] as const;
            }
          })),
          Promise.all(supplierIds.map(async (id) => {
            try {
              const supplier = await getSupplier(id);
              return [id, supplier.name] as const;
            } catch {
              return [id, `Proveedor no disponible (${id.slice(0, 8)})`] as const;
            }
          })),
        ]);

        if (!active) return;
        setUserNames(Object.fromEntries(people));
        setSupplierNames(Object.fromEntries(providers));
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "No se pudo consultar el historial.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => { active = false; };
  }, [open, expenseId, reloadKey]);

  function supplierName(id: string | null): string {
    return id ? supplierNames[id] ?? "Consultando proveedor..." : "Sin proveedor";
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>Historial de correcciones · {expenseDescription}</DialogTitle>
      <DialogContent dividers>
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress size={28}/>
          </Box>
        ) : error ? (
          <Alert severity="error" action={
            <Button size="small" color="inherit" onClick={() => setReloadKey((value) => value + 1)}>
              Reintentar
            </Button>
          }>{error}</Alert>
        ) : corrections.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 2 }}>
            Este gasto todavía no tiene correcciones registradas.
          </Typography>
        ) : (
          <Stack spacing={2}>
            {corrections.map((item) => (
              <Paper key={item.id} variant="outlined" sx={{ p: 2.5 }}>
                <Stack spacing={1.5}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, flexWrap: "wrap" }}>
                    <Typography sx={{ fontWeight: 700 }}>
                      {userNames[item.corrected_by] ?? "Usuario no disponible"}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {item.corrected_at ? formatDateTime(item.corrected_at) : "Fecha no disponible"}
                    </Typography>
                  </Box>
                  <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                    Motivo: {item.reason}
                  </Typography>
                  <Divider />
                  {item.old_description !== item.new_description && (
                    <Box>
                      <Typography variant="caption" color="text.secondary">Descripción</Typography>
                      <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                        {item.old_description} → {item.new_description}
                      </Typography>
                    </Box>
                  )}
                  {Number(item.old_amount) !== Number(item.new_amount) && (
                    <Box>
                      <Typography variant="caption" color="text.secondary">Importe</Typography>
                      <Typography variant="body2">
                        {formatMoney(item.old_amount, item.currency)} → {formatMoney(item.new_amount, item.currency)}
                      </Typography>
                    </Box>
                  )}
                  {item.old_category !== item.new_category && (
                    <Box>
                      <Typography variant="caption" color="text.secondary">Categoría</Typography>
                      <Typography variant="body2">
                        {EXPENSE_CATEGORY_LABELS[item.old_category] ?? item.old_category} → {EXPENSE_CATEGORY_LABELS[item.new_category] ?? item.new_category}
                      </Typography>
                    </Box>
                  )}
                  {item.old_expense_date !== item.new_expense_date && (
                    <Box>
                      <Typography variant="caption" color="text.secondary">Fecha del gasto</Typography>
                      <Typography variant="body2">
                        {formatDate(item.old_expense_date)} → {formatDate(item.new_expense_date)}
                      </Typography>
                    </Box>
                  )}
                  {item.old_supplier_id !== item.new_supplier_id && (
                    <Box>
                      <Typography variant="caption" color="text.secondary">Proveedor</Typography>
                      <Typography variant="body2">
                        {supplierName(item.old_supplier_id)} → {supplierName(item.new_supplier_id)}
                      </Typography>
                    </Box>
                  )}
                  {formatNotes(item.old_notes) !== formatNotes(item.new_notes) && (
                    <Box>
                      <Typography variant="caption" color="text.secondary">Notas</Typography>
                      <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                        {formatNotes(item.old_notes)} → {formatNotes(item.new_notes)}
                      </Typography>
                    </Box>
                  )}
                </Stack>
              </Paper>
            ))}
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button color="inherit" onClick={onClose}>Cerrar</Button>
      </DialogActions>
    </Dialog>
  );
}
